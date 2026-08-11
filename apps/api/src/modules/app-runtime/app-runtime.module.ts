import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { AppRuntimeService } from './app-runtime.service';

@Module({
  imports: [PrismaModule],
  providers: [AppRuntimeService],
  exports: [AppRuntimeService],
})
export class AppRuntimeModule {}
