import * as crypto from 'crypto';

export class IdGenerator {
  /**
   * Generates a UUID v4.
   * By default uses crypto.randomUUID(), but can be replaced if future requirements change.
   */
  static generate(): string {
    return crypto.randomUUID();
  }

  /**
   * Generates a short, collision-resistant string identifier.
   */
  static generateShortId(): string {
    return crypto.randomBytes(8).toString('hex');
  }
}
