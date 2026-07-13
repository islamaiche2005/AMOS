import { Controller, Get, Version } from '@nestjs/common';
import { DeliveryService } from './delivery.service';

@Controller('delivery')
export class DeliveryController {
  constructor(private readonly deliveryService: DeliveryService) {}

  @Version('1') @Get('companies') async findAllCompanies() { return { message: 'Delivery companies — Phase 3' }; }
  @Version('1') @Get('pricing') async getPricing() { return { message: 'Delivery pricing — Phase 3' }; }
  @Version('1') @Get('wilayas') async getWilayas() { return { message: 'Wilayas list — Phase 3' }; }
}
