import { Controller, Get, Param, UseGuards, Query } from '@nestjs/common';
import { JobsService } from './jobs.service';
import { JwtAuthGuard, RolesGuard, Roles } from '../auth/guards/auth.guard';

@Controller('jobs')
@UseGuards(JwtAuthGuard)
export class JobsController {
  constructor(private jobsService: JobsService) {}

  @Get('queue/stats')
  @UseGuards(RolesGuard)
  @Roles('company')
  getQueueStats() {
    return this.jobsService.getQueueStats();
  }

  @Get('event/:eventId')
  findByEvent(@Param('eventId') eventId: string) {
    return this.jobsService.findByEvent(eventId);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.jobsService.findById(id);
  }
}
