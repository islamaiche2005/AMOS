import { Test, TestingModule } from '@nestjs/testing';
import { ShippingRatesController } from './shipping-rates.controller';

describe('ShippingRatesController', () => {
  let controller: ShippingRatesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ShippingRatesController],
    }).compile();

    controller = module.get<ShippingRatesController>(ShippingRatesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
