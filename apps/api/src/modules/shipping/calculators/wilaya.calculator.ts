import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { ShippingCalculator, ShippingCalculationPayload } from './shipping-calculator.interface';
import { DeliveryType } from '@prisma/client';

@Injectable()
export class WilayaCalculator implements ShippingCalculator {
  name = 'WilayaCalculator';

  constructor(private readonly prisma: PrismaService) {}

  async calculate(payload: ShippingCalculationPayload): Promise<number> {
    if (!payload.wilayaId) {
      throw new BadRequestException('wilayaId is required for Wilaya-based shipping');
    }

    // Default to a system-wide or store-wide default provider for the rate check.
    // In a fully dynamic system, providerId would be passed in payload.
    // Here we'll look up the active StoreShippingProvider that has rates for this Wilaya.
    const rate = await this.prisma.shippingRate.findFirst({
      where: {
        tenantId: payload.tenantId,
        storeId: payload.storeId,
        wilayaId: payload.wilayaId,
        storeShippingProvider: {
          isActive: true,
        },
      },
    });

    if (!rate) {
      // Fallback or error if no rate defined
      throw new BadRequestException(`No shipping rate defined for wilaya ${payload.wilayaId}`);
    }

    const deliveryType = payload.deliveryType || DeliveryType.HOME;

    if (deliveryType === DeliveryType.HOME) {
      if (!rate.homeDeliveryEnabled) {
        throw new BadRequestException('Home delivery is not available for this region');
      }
      return Number(rate.homeDeliveryPrice);
    } else {
      if (!rate.officeDeliveryEnabled) {
        throw new BadRequestException('Office delivery is not available for this region');
      }
      return Number(rate.officeDeliveryPrice);
    }
  }
}
