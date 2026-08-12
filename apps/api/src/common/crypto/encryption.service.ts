import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import { ConfigService } from '@nestjs/config';
import { isValidEncryptionKeyMaterial } from './encryption-key.util';

@Injectable()
export class EncryptionService {
  private readonly logger = new Logger(EncryptionService.name);
  private readonly algorithm = 'aes-256-gcm';
  private readonly defaultKey: Buffer;
  
  // Format: v1:iv:authTag:ciphertext
  private readonly PREFIX_V1 = 'v1:';

  constructor(private configService: ConfigService) {
    const rawKey = this.configService.get<string>('ENCRYPTION_KEY');
    if (!rawKey) {
      // Throw immediately so the app won't boot without encryption configured
      throw new Error('ENCRYPTION_KEY environment variable is not defined');
    }
    
    // Support hex or base64 keys, fallback to raw buffer if length is 32 bytes
    if (!isValidEncryptionKeyMaterial(rawKey)) {
      throw new Error('ENCRYPTION_KEY must be exactly 32 bytes (64 chars hex or 44 chars base64)');
    }
    if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
      this.defaultKey = Buffer.from(rawKey, 'hex');
    } else if (/^[A-Za-z0-9+/]{43}=$/.test(rawKey)) {
      this.defaultKey = Buffer.from(rawKey, 'base64');
    } else {
      this.defaultKey = Buffer.from(rawKey, 'utf8');
    }
  }

  /**
   * Encrypts a plaintext string using AES-256-GCM
   */
  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(this.algorithm, this.defaultKey, iv);
    
    let encrypted = cipher.update(plaintext, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    const authTag = cipher.getAuthTag().toString('base64');

    return `${this.PREFIX_V1}${iv.toString('base64')}:${authTag}:${encrypted}`;
  }

  /**
   * Decrypts an AES-256-GCM encrypted string
   */
  decrypt(encryptedData: string): string {
    if (!encryptedData.startsWith(this.PREFIX_V1)) {
      // If it doesn't match our versioned format, assume it's legacy unencrypted plaintext.
      // This is crucial for seamless migration if there is existing data.
      return encryptedData;
    }

    try {
      const parts = encryptedData.slice(this.PREFIX_V1.length).split(':');
      if (parts.length !== 3) {
        throw new Error('Invalid encryption format');
      }

      const [ivBase64, authTagBase64, ciphertext] = parts;
      const iv = Buffer.from(ivBase64, 'base64');
      const authTag = Buffer.from(authTagBase64, 'base64');

      const decipher = crypto.createDecipheriv(this.algorithm, this.defaultKey, iv);
      decipher.setAuthTag(authTag);
      
      let decrypted = decipher.update(ciphertext, 'base64', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      this.logger.error('Failed to decrypt data', error);
      throw new Error('Decryption failed');
    }
  }
}
