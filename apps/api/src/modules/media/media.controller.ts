import {
  Controller,
  Post,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
  BadRequestException
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { MediaService } from './media.service';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { CurrentTenant } from '../../common/decorators/tenant.decorator';
import { Express } from 'express';
import 'multer';

@ApiTags('Media')
@ApiBearerAuth()
@UseGuards(AuthGuard, TenantGuard)
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Post('upload')
  @ApiOperation({ summary: 'Upload a media file (Image only)' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'File successfully uploaded and processed' })
  @ApiResponse({ status: 400, description: 'Bad Request (Empty file)' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden (Tenant isolation)' })
  @ApiResponse({ status: 413, description: 'Payload Too Large' })
  @ApiResponse({ status: 415, description: 'Unsupported Media Type' })
  @UseInterceptors(FileInterceptor('file'))
  async uploadFile(
    @CurrentTenant() tenantId: string,
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: 10 * 1024 * 1024 }), // 10MB
        ],
        fileIsRequired: true,
        errorHttpStatusCode: 400,
        exceptionFactory(error) {
          if (error.includes('expected size')) {
            return new PayloadTooLargeException('File exceeds the 10MB size limit');
          }
          return new BadRequestException(error);
        },
      })
    )
    file: Express.Multer.File,
  ) {
    if (!file.mimetype.match(/image\/(jpeg|png|webp|avif|gif)/)) {
      throw new UnsupportedMediaTypeException('Unsupported file type. Only jpeg, png, webp, avif, and gif are allowed.');
    }

    const media = await this.mediaService.create({
      tenantId,
      buffer: file.buffer,
      originalName: file.originalname,
    });

    // Return exact requested format
    return {
      id: media.id,
      path: media.path,
      variants: media.variants,
      width: media.width,
      height: media.height,
      mimeType: media.mimeType,
      size: media.size,
    };
  }
}
