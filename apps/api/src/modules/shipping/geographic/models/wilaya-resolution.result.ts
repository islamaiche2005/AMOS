export interface WilayaResolutionResult {
  readonly providerId: string;
  readonly isResolved: boolean;
  readonly wilayaCode?: string | number;
  readonly wilayaName?: string;
  readonly error?: string;
}
