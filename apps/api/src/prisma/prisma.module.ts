import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { ConfigModule } from '@nestjs/config';
import { EncryptionService } from '../common/crypto/encryption.service';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [PrismaService, EncryptionService],
  exports: [PrismaService, EncryptionService],
})
export class PrismaModule {}
