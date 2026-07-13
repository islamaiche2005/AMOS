import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class StoresService {
  private readonly logger = new Logger(StoresService.name);
}
