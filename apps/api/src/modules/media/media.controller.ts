import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Query,
  HttpCode,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  ParseFilePipe,
  MaxFileSizeValidator,
  FileTypeValidator,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
  BadRequestException,
  NotFoundException
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody, ApiBearerAuth, ApiResponse, ApiQuery, ApiParam } from '@nestjs/swagger';
import { MediaService } from './media.service';
import { FindAllMediaDto } from './dto/find-all-media.dto';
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

  @Get()
  @ApiOperation({ summary: 'List media files with pagination and filtering' })
  @ApiResponse({ status: 200, description: 'Paginated media list returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden (Tenant isolation)' })
  async findAll(
    @CurrentTenant() tenantId: string,
    @Query() query: FindAllMediaDto,
  ) {
    return this.mediaService.findAll({
      tenantId,
      ...query,
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get complete media details by ID' })
  @ApiParam({ name: 'id', description: 'Media ID' })
  @ApiResponse({ status: 200, description: 'Media details returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden (Tenant isolation)' })
  @ApiResponse({ status: 404, description: 'Media not found' })
  async findOne(
    @CurrentTenant() tenantId: string, // Implicit check if we want, but service doesn't take tenantId yet, wait getById doesn't take tenantId?
    @Param('id') id: string,
  ) {
    const media = await this.mediaService.getById(id);
    if (media.tenantId !== tenantId) {
      throw new NotFoundException('Media not found');
    }
    return media;
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a media file completely' })
  @ApiParam({ name: 'id', description: 'Media ID' })
  @ApiResponse({ status: 204, description: 'Media successfully deleted' })
  @ApiResponse({ status: 400, description: 'Cannot delete media referenced by a product' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden (Tenant isolation)' })
  @ApiResponse({ status: 404, description: 'Media not found' })
  async remove(
    @CurrentTenant() tenantId: string,
    @Param('id') id: string,
  ) {
    // Check ownership
    const media = await this.mediaService.getById(id);
    if (media.tenantId !== tenantId) {
      throw new NotFoundException('Media not found'); // Hide the fact it belongs to someone else
    }
    
    await this.mediaService.delete(id);
  }
}
