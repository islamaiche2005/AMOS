import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EncryptionService } from './encryption.service';
import * as crypto from 'crypto';

describe('EncryptionService', () => {
  let service: EncryptionService;
  // A standard 32-byte (256-bit) key in hex
  const validKeyHex = crypto.randomBytes(32).toString('hex');

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EncryptionService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              if (key === 'ENCRYPTION_KEY') return validKeyHex;
              return null;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<EncryptionService>(EncryptionService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Initialization', () => {
    it('should throw an error if ENCRYPTION_KEY is not defined', () => {
      expect(() => {
        new EncryptionService({ get: () => null } as any);
      }).toThrow('ENCRYPTION_KEY environment variable is not defined');
    });

    it('should throw an error if ENCRYPTION_KEY is invalid length', () => {
      expect(() => {
        new EncryptionService({ get: () => 'too-short' } as any);
      }).toThrow('ENCRYPTION_KEY must be exactly 32 bytes (64 chars hex or 44 chars base64)');
    });
  });

  describe('encryption and decryption', () => {
    it('should encrypt and decrypt a payload correctly', () => {
      const plaintext = JSON.stringify({ apiKey: '12345', apiSecret: 'secret' });
      const encrypted = service.encrypt(plaintext);
      
      expect(encrypted).not.toBe(plaintext);
      expect(encrypted).toMatch(/^v1:/);
      
      const decrypted = service.decrypt(encrypted);
      expect(decrypted).toBe(plaintext);
    });

    it('should handle non-encrypted legacy plaintexts (seamless migration)', () => {
      const plaintext = '{"apiKey":"legacy"}';
      const decrypted = service.decrypt(plaintext);
      expect(decrypted).toBe(plaintext); // Returns it exactly as is
    });

    it('should throw error on corrupted payload', () => {
      const plaintext = 'sensitive data';
      const encrypted = service.encrypt(plaintext);
      
      // Corrupt the ciphertext part (the last segment)
      const parts = encrypted.split(':');
      parts[3] = parts[3].substring(0, parts[3].length - 1) + 'a';
      const corrupted = parts.join(':');

      expect(() => service.decrypt(corrupted)).toThrow('Decryption failed');
    });

    it('should throw error when decrypted with invalid key', () => {
      const plaintext = 'sensitive data';
      const encrypted = service.encrypt(plaintext);
      
      const wrongKeyHex = crypto.randomBytes(32).toString('hex');
      const wrongService = new EncryptionService({ get: () => wrongKeyHex } as any);
      
      expect(() => wrongService.decrypt(encrypted)).toThrow('Decryption failed');
    });
  });
});
