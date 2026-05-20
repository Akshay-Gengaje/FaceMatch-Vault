import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  UseInterceptors,
  UploadedFiles,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { UploadsService } from './uploads.service';
import { JwtAuthGuard, RolesGuard, Roles } from '../auth/guards/auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('uploads')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('photographer', 'company')
export class UploadsController {
  constructor(private uploadsService: UploadsService) {}

  @Post('events/:eventId/images')
  @UseInterceptors(
    FilesInterceptor('images', 100, {
      storage: memoryStorage(),
      limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
      fileFilter: (req, file, cb) => {
        const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        if (allowed.includes(file.mimetype)) {
          cb(null, true);
        } else {
          cb(new Error(`Invalid file type: ${file.mimetype}`), false);
        }
      },
    }),
  )
  uploadImages(
    @Param('eventId') eventId: string,
    @CurrentUser() user: any,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    return this.uploadsService.uploadImages(eventId, user.id, user.role, files);
  }

  @Post('events/:eventId/presigned-url')
  getPresignedUrl(
    @Param('eventId') eventId: string,
    @Body() body: { fileName: string; mimeType: string },
  ) {
    return this.uploadsService.getPresignedUrl(eventId, body.fileName, body.mimeType);
  }
}
