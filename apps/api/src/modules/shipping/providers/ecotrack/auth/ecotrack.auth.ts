/**
 * TODO: Verify against official Ecotrack API.
 * Based on CourierDZ reference, it uses a Bearer token in the Authorization header.
 */
export class EcotrackAuthStrategy {
  constructor(private readonly token: string) {}

  public getHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.token}`,
    };
  }
}
