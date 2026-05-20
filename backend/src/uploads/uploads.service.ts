import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from './storage.service';
import { EventsService } from '../events/events.service';
import { QUEUE_NAMES, JOB_TYPES } from '../queue/queue.constants';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20MB

@Injectable()
export class UploadsService {
  constructor(
    private prisma: PrismaService,
    private storage: StorageService,
    private eventsService: EventsService,
    @InjectQueue(QUEUE_NAMES.IMAGE_PROCESSING) private processingQueue: Queue,
  ) {}

  async uploadImages(
    eventId: string,
    userId: string,
    userRole: string,
    files: Express.Multer.File[],
  ) {
    // Verify access
    await this.eventsService.verifyOwnership(eventId, userId, userRole);

    if (!files?.length) throw new BadRequestException('No files provided');

    const uploadedImages = [];

    for (const file of files) {
      if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        throw new BadRequestException(`Invalid file type: ${file.mimetype}`);
      }
      if (file.size > MAX_FILE_SIZE) {
        throw new BadRequestException(`File ${file.originalname} exceeds 20MB limit`);
      }

      const key = this.storage.generateKey(eventId, file.originalname);

      const { url } = await this.storage.upload(
        file.buffer,
        file.mimetype,
        `events/${eventId}`,
        file.originalname,
      );

      const image = await this.prisma.image.create({
        data: {
          eventId,
          r2Key: key,
          r2Url: url,
          fileName: file.originalname,
          fileSize: file.size,
          mimeType: file.mimetype,
        },
      });

      uploadedImages.push(image);
    }

    // Update event total images
    await this.prisma.event.update({
      where: { id: eventId },
      data: {
        totalImages: { increment: uploadedImages.length },
        status: 'processing',
      },
    });

    // Create processing job
    const job = await this.prisma.job.create({
      data: {
        eventId,
        total: uploadedImages.length,
        status: 'queued',
      },
    });

    // Queue job
    const bullJob = await this.processingQueue.add(
      JOB_TYPES.PROCESS_IMAGES,
      {
        jobId: job.id,
        eventId,
        imageIds: uploadedImages.map((i) => i.id),
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    );

    await this.prisma.job.update({
      where: { id: job.id },
      data: { bullJobId: String(bullJob.id) },
    });

    return {
      uploaded: uploadedImages.length,
      jobId: job.id,
      images: uploadedImages.map((i) => ({
        id: i.id,
        fileName: i.fileName,
        url: i.r2Url,
      })),
    };
  }

  async getPresignedUrl(eventId: string, fileName: string, mimeType: string) {
    if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
      throw new BadRequestException('Invalid file type');
    }
    const key = this.storage.generateKey(eventId, fileName);
    const uploadUrl = await this.storage.getSignedUploadUrl(key, mimeType);
    return {
      uploadUrl,
      key,
      publicUrl: this.storage.getPublicUrl(key),
    };
  }
}
