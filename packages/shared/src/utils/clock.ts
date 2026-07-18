export class Clock {
  /**
   * Returns the current date and time.
   * By default, it returns a new Date() object, but this can be mocked in tests.
   */
  static now(): Date {
    return new Date();
  }

  /**
   * Returns the current timestamp in milliseconds since the Unix epoch.
   */
  static timestamp(): number {
    return Date.now();
  }

  /**
   * Returns the current date as an ISO string.
   */
  static isoString(): string {
    return new Date().toISOString();
  }
}
