import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  Query,
} from '@nestjs/common';
import { EventsService } from './events.service';
import { JwtAuthGuard, RolesGuard, Roles } from '../auth/guards/auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateEventDto } from './dto/create-event.dto';

@Controller('events')
export class EventsController {
  constructor(private eventsService: EventsService) {}

  // Public: get event by share token
  @Get('share/:shareToken')
  findByShareToken(@Param('shareToken') shareToken: string) {
    return this.eventsService.findByShareToken(shareToken);
  }

  // Public: get event images for guest face scan
  @Get('share/:shareToken/images')
  getEventImages(
    @Param('shareToken') shareToken: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.eventsService.getEventImages(shareToken, +page, +limit);
  }

  // Protected routes
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('photographer', 'company')
  create(@CurrentUser() user: any, @Body() dto: CreateEventDto) {
    return this.eventsService.create(user.id, dto);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  findAll(@CurrentUser() user: any) {
    return this.eventsService.findAll(user.id, user.role);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  findOne(@Param('id') id: string) {
    return this.eventsService.findById(id);
  }
}
