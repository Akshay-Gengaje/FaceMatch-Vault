import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '../prisma/prisma.service';
import { QUEUE_NAMES } from '../queue/queue.constants';

@Injectable()
export class JobsService {
  constructor(
    private prisma: PrismaService,
    @InjectQueue(QUEUE_NAMES.IMAGE_PROCESSING) private processingQueue: Queue,
  ) {}

  async findById(id: string) {
    const job = await this.prisma.job.findUnique({
      where: { id },
      include: {
        event: {
          select: { id: true, name: true, status: true },
        },
      },
    });

    if (!job) throw new NotFoundException('Job not found');

    // Merge live Bull queue state if job is queued/processing
    let liveProgress = job.progress;
    if (job.bullJobId && ['queued', 'processing'].includes(job.status)) {
      try {
        const bullJob = await this.processingQueue.getJob(job.bullJobId);
        if (bullJob) {
          liveProgress = await bullJob.progress();
        }
      } catch {
        // Bull job may be removed already
      }
    }

    return { ...job, progress: liveProgress };
  }

  async findByEvent(eventId: string) {
    return this.prisma.job.findMany({
      where: { eventId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getQueueStats() {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.processingQueue.getWaitingCount(),
      this.processingQueue.getActiveCount(),
      this.processingQueue.getCompletedCount(),
      this.processingQueue.getFailedCount(),
      this.processingQueue.getDelayedCount(),
    ]);

    return { waiting, active, completed, failed, delayed };
  }
}
