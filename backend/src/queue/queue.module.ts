import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ImageProcessingProcessor } from './processors/image-processing.processor';
import { QUEUE_NAMES } from './queue.constants';

@Module({
  imports: [
    BullModule.registerQueue({
      name: QUEUE_NAMES.IMAGE_PROCESSING,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 50,
        removeOnFail: 100,
      },
    }),
  ],
  providers: [ImageProcessingProcessor],
  exports: [BullModule],
})
export class QueueModule {}
