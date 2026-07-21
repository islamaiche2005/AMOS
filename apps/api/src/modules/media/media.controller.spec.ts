import { Test, TestingModule } from '@nestjs/testing';
import { MediaController } from './media.controller';
import { MediaService } from './media.service';
import { AuthGuard } from '../../common/guards/auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';

describe('MediaController', () => {
  let controller: MediaController;
  let service: MediaService;

  const mockMediaRecord = {
    id: 'm-1',
    tenantId: 't-1',
    path: 't-1/m-1/original.webp',
    variants: [
      { variant: 'original', path: 't-1/m-1/original.webp' }
    ],
    width: 800,
    height: 600,
    mimeType: 'image/webp',
    size: 10240,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MediaController],
      providers: [
        {
          provide: MediaService,
          useValue: {
            create: jest.fn().mockResolvedValue(mockMediaRecord),
          },
        },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(TenantGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<MediaController>(MediaController);
    service = module.get<MediaService>(MediaService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('uploadFile', () => {
    it('should call mediaService.create and return mapped output', async () => {
      const mockFile = {
        buffer: Buffer.from('test'),
        originalname: 'test.jpg',
        mimetype: 'image/jpeg',
        size: 4,
      } as any;

      const result = await controller.uploadFile('t-1', mockFile);

      expect(service.create).toHaveBeenCalledWith({
        tenantId: 't-1',
        buffer: mockFile.buffer,
        originalName: mockFile.originalname,
      });

      expect(result).toEqual({
        id: mockMediaRecord.id,
        path: mockMediaRecord.path,
        variants: mockMediaRecord.variants,
        width: mockMediaRecord.width,
        height: mockMediaRecord.height,
        mimeType: mockMediaRecord.mimeType,
        size: mockMediaRecord.size,
      });
    });
  });
});
