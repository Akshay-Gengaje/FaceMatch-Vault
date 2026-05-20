import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { JobsService } from './jobs.service';
import { JobsController } from './jobs.controller';
import { QUEUE_NAMES } from '../queue/queue.constants';

@Module({
  imports: [BullModule.registerQueue({ name: QUEUE_NAMES.IMAGE_PROCESSING })],
  providers: [JobsService],
  controllers: [JobsController],
})
export class JobsModule {}
