export class WilayaResolutionException extends Error {
  constructor(
    message: string,
    public readonly provider: string,
    public readonly address: any,
  ) {
    super(`[WilayaResolution] ${provider}: ${message}`);
    this.name = 'WilayaResolutionException';
  }
}
