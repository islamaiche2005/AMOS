import { BadRequestException, Injectable } from '@nestjs/common';
import { CurrencyCode, DeliveryType } from '@prisma/client';
import {
  ALGERIA_COMMUNES,
  ALGERIA_DEFAULT_CURRENCY,
  ALGERIA_WILAYAS,
} from './algeria-commerce-pack.constants';
import {
  AlgeriaCommune,
  AlgeriaDeliveryMode,
  AlgeriaWilaya,
  NormalizedAlgerianPhone,
} from './algeria-commerce-pack.types';

@Injectable()
export class AlgeriaCommercePackService {
  listWilayas(): readonly AlgeriaWilaya[] {
    return ALGERIA_WILAYAS;
  }

  resolveWilaya(identifier: string | number): AlgeriaWilaya {
    const normalized = String(identifier).trim().toLowerCase();
    const numericCode = /^\d{1,2}$/.test(normalized)
      ? Number.parseInt(normalized, 10)
      : null;
    const wilaya = ALGERIA_WILAYAS.find((candidate) =>
      candidate.id === normalized ||
      candidate.codeString === normalized.padStart(2, '0') ||
      (numericCode !== null && candidate.code === numericCode),
    );
    if (!wilaya) {
      throw new BadRequestException('Unknown Algerian Wilaya');
    }
    return wilaya;
  }

  listCommunes(wilayaIdentifier: string | number): readonly AlgeriaCommune[] {
    const wilaya = this.resolveWilaya(wilayaIdentifier);
    return ALGERIA_COMMUNES.filter((commune) => commune.wilayaId === wilaya.id);
  }

  validateWilayaCommune(
    wilayaIdentifier: string | number,
    communeId: string,
  ): boolean {
    const wilaya = this.resolveWilaya(wilayaIdentifier);
    if (!communeId?.trim()) return false;
    return ALGERIA_COMMUNES.some((commune) =>
      commune.id === communeId.trim().toLowerCase() &&
      commune.wilayaId === wilaya.id,
    );
  }

  assertWilayaCommune(
    wilayaIdentifier: string | number,
    communeId: string,
  ): void {
    if (!this.validateWilayaCommune(wilayaIdentifier, communeId)) {
      throw new BadRequestException('Commune is not valid for the selected Wilaya');
    }
  }

  hasCommuneDataset(): boolean {
    return ALGERIA_COMMUNES.length > 0;
  }

  normalizePhone(input: string): NormalizedAlgerianPhone {
    if (typeof input !== 'string' || !input.trim()) {
      throw new BadRequestException('Algerian mobile number is required');
    }

    const compact = input.trim().replace(/[\s().-]/g, '');
    if (!/^\+?\d+$/.test(compact)) {
      throw new BadRequestException('Invalid Algerian mobile number');
    }

    let national: string;
    if (/^0[567]\d{8}$/.test(compact)) {
      national = compact;
    } else if (/^\+213[567]\d{8}$/.test(compact)) {
      national = `0${compact.slice(4)}`;
    } else if (/^00213[567]\d{8}$/.test(compact)) {
      national = `0${compact.slice(5)}`;
    } else if (/^213[567]\d{8}$/.test(compact)) {
      national = `0${compact.slice(3)}`;
    } else {
      throw new BadRequestException('Invalid Algerian mobile number');
    }

    return {
      national,
      e164: `+213${national.slice(1)}`,
    };
  }

  isValidPhone(input: string): boolean {
    try {
      this.normalizePhone(input);
      return true;
    } catch {
      return false;
    }
  }

  resolveDeliveryMode(input: string): AlgeriaDeliveryMode {
    const normalized = input?.trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (normalized === AlgeriaDeliveryMode.HOME) {
      return AlgeriaDeliveryMode.HOME;
    }
    if (normalized === AlgeriaDeliveryMode.STOP_DESK) {
      return AlgeriaDeliveryMode.STOP_DESK;
    }
    throw new BadRequestException('Unknown Algeria delivery mode');
  }

  toLegacyDeliveryType(mode: AlgeriaDeliveryMode): DeliveryType {
    const resolved = this.resolveDeliveryMode(mode);
    return resolved === AlgeriaDeliveryMode.HOME
      ? DeliveryType.HOME
      : DeliveryType.OFFICE;
  }

  getCurrencyDefault(): CurrencyCode {
    return ALGERIA_DEFAULT_CURRENCY;
  }
}
