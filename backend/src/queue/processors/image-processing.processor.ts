import { Process, Processor, OnQueueFailed, OnQueueCompleted } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { PrismaService } from '../../prisma/prisma.service';
import { QUEUE_NAMES, JOB_TYPES } from '../queue.constants';

interface ProcessImagesPayload {
  jobId: string;
  eventId: string;
  imageIds: string[];
}

@Processor(QUEUE_NAMES.IMAGE_PROCESSING)
export class ImageProcessingProcessor {
  private readonly logger = new Logger(ImageProcessingProcessor.name);

  constructor(private prisma: PrismaService) {}

  @Process(JOB_TYPES.PROCESS_IMAGES)
  async handleProcessImages(job: Job<ProcessImagesPayload>) {
    const { jobId, eventId, imageIds } = job.data;
    this.logger.log(`Processing job ${jobId} for event ${eventId} — ${imageIds.length} images`);

    // Mark job as processing
    await this.prisma.job.update({
      where: { id: jobId },
      data: { status: 'processing', startedAt: new Date() },
    });

    await this.prisma.event.update({
      where: { id: eventId },
      data: { status: 'processing' },
    });

    let processed = 0;

    for (const imageId of imageIds) {
      try {
        // ── Simulate face detection processing ──────────────────
        // In production: call Python face-recognition service or
        // AWS Rekognition / Azure Face API here
        await this.simulateFaceProcessing(imageId);

        processed++;
        const progress = Math.round((processed / imageIds.length) * 100);

        // Update job progress
        await job.progress(progress);
        await this.prisma.job.update({
          where: { id: jobId },
          data: { progress, processed },
        });

        // Update event processed image count
        await this.prisma.event.update({
          where: { id: eventId },
          data: { processedImages: { increment: 1 } },
        });

        this.logger.debug(`Processed image ${imageId} (${progress}%)`);
      } catch (err) {
        this.logger.error(`Failed to process image ${imageId}: ${err.message}`);
      }
    }

    return { processed, total: imageIds.length };
  }

  @OnQueueCompleted()
  async onCompleted(job: Job<ProcessImagesPayload>) {
    const { jobId, eventId } = job.data;
    this.logger.log(`Job ${jobId} completed`);

    await this.prisma.job.update({
      where: { id: jobId },
      data: { status: 'completed', progress: 100, completedAt: new Date() },
    });

    await this.prisma.event.update({
      where: { id: eventId },
      data: { status: 'completed' },
    });
  }

  @OnQueueFailed()
  async onFailed(job: Job<ProcessImagesPayload>, error: Error) {
    const { jobId, eventId } = job.data;
    this.logger.error(`Job ${jobId} failed: ${error.message}`);

    await this.prisma.job.update({
      where: { id: jobId },
      data: {
        status: 'failed',
        error: error.message,
        completedAt: new Date(),
      },
    });

    // Only mark event failed on last retry
    if (job.attemptsMade >= (job.opts.attempts || 1)) {
      await this.prisma.event.update({
        where: { id: eventId },
        data: { status: 'failed' },
      });
    }
  }

  // ─── Simulated face detection (replace with real AI service) ──
  private async simulateFaceProcessing(imageId: string): Promise<void> {
    // Simulate variable processing time: 200ms–800ms per image
    const delay = 200 + Math.random() * 600;
    await new Promise((r) => setTimeout(r, delay));

    const faceCount = Math.floor(Math.random() * 5);

    await this.prisma.image.update({
      where: { id: imageId },
      data: { isProcessed: true, faceCount },
    });

    // Simulate face encodings
    if (faceCount > 0) {
      const encodings = Array.from({ length: faceCount }, (_, i) => ({
        imageId,
        encoding: Buffer.from(
          Array.from({ length: 128 }, () =>
            Math.floor(Math.random() * 256),
          ),
        ),
        boundingBox: {
          x: Math.random() * 0.8,
          y: Math.random() * 0.8,
          width: 0.1 + Math.random() * 0.2,
          height: 0.1 + Math.random() * 0.2,
        },
        confidence: 0.7 + Math.random() * 0.3,
      }));

      await this.prisma.faceEncoding.createMany({ data: encodings });
    }
  }
}
