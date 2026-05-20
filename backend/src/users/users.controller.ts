import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard, RolesGuard, Roles } from '../auth/guards/auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreatePhotographerDto } from './dto/create-photographer.dto';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get('me')
  getMe(@CurrentUser('id') userId: string) {
    return this.usersService.getMe(userId);
  }

  @Get()
  @Roles('company')
  findAll(@Query('role') role?: string) {
    return this.usersService.findAll(role);
  }

  @Get(':id')
  @Roles('company')
  findOne(@Param('id') id: string) {
    return this.usersService.findById(id);
  }

  @Post('photographers')
  @Roles('company')
  createPhotographer(@Body() dto: CreatePhotographerDto) {
    return this.usersService.createPhotographer(dto);
  }

  @Patch(':id/toggle-active')
  @Roles('company')
  toggleActive(@Param('id') id: string) {
    return this.usersService.toggleActive(id);
  }

  @Delete(':id')
  @Roles('company')
  deletePhotographer(@Param('id') id: string) {
    return this.usersService.deletePhotographer(id);
  }

  @Patch(':id/reset-password')
  @Roles('company')
  resetPassword(@Param('id') id: string, @Body('password') password: string) {
    return this.usersService.resetPassword(id, password);
  }
}
