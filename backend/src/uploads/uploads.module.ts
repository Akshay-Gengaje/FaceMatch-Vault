import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { UploadsService } from './uploads.service';
import { UploadsController } from './uploads.controller';
import { StorageService } from './storage.service';
import { EventsModule } from '../events/events.module';
import { QUEUE_NAMES } from '../queue/queue.constants';

@Module({
  imports: [
    EventsModule,
    BullModule.registerQueue({ name: QUEUE_NAMES.IMAGE_PROCESSING }),
  ],
  providers: [UploadsService, StorageService],
  controllers: [UploadsController],
  exports: [StorageService],
})
export class UploadsModule {}
