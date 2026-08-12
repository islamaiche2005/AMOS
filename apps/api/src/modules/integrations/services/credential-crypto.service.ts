import { BadRequestException, Injectable } from '@nestjs/common';
import { EncryptionService } from '../../../common/crypto/encryption.service';

export enum CredentialValueClassification {
  PLAINTEXT = 'PLAINTEXT',
  ENCRYPTED = 'ENCRYPTED',
  MALFORMED_ENCRYPTED = 'MALFORMED_ENCRYPTED',
}

@Injectable()
export class CredentialCryptoService {
  constructor(private readonly encryption: EncryptionService) {}

  classify(value: string): CredentialValueClassification {
    if (!value.startsWith('v1:')) return CredentialValueClassification.PLAINTEXT;
    if (!this.hasValidEnvelope(value)) return CredentialValueClassification.MALFORMED_ENCRYPTED;
    try {
      this.encryption.decrypt(value);
      return CredentialValueClassification.ENCRYPTED;
    } catch {
      return CredentialValueClassification.MALFORMED_ENCRYPTED;
    }
  }

  protect(value: string): string {
    const classification = this.classify(value);
    if (classification === CredentialValueClassification.ENCRYPTED) return value;
    if (classification === CredentialValueClassification.MALFORMED_ENCRYPTED) {
      throw new BadRequestException('Malformed encrypted credential value');
    }
    return this.encryption.encrypt(value);
  }

  revealForConnectorUse(value: string): string {
    const classification = this.classify(value);
    if (classification === CredentialValueClassification.MALFORMED_ENCRYPTED) {
      throw new BadRequestException('Malformed encrypted credential value');
    }
    return classification === CredentialValueClassification.ENCRYPTED
      ? this.encryption.decrypt(value)
      : value;
  }

  private hasValidEnvelope(value: string): boolean {
    const parts = value.slice(3).split(':');
    if (parts.length !== 3 || parts.some((part) => !part)) return false;
    if (parts.some((part) => part.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(part))) {
      return false;
    }
    try {
      const [iv, authTag, ciphertext] = parts.map((part) => Buffer.from(part, 'base64'));
      return iv.length === 12 && authTag.length === 16 && ciphertext.length > 0;
    } catch {
      return false;
    }
  }
}
