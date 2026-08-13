export interface AlgeriaWilaya {
  readonly id: string;
  readonly code: number;
  readonly codeString: string;
  readonly nameAr: string;
  readonly nameFr: string;
  readonly nameLatin: string;
}

export interface AlgeriaCommune {
  readonly id: string;
  readonly wilayaId: string;
  readonly nameAr: string;
  readonly nameFr: string;
}

export enum AlgeriaDeliveryMode {
  HOME = 'HOME',
  STOP_DESK = 'STOP_DESK',
}

export interface NormalizedAlgerianPhone {
  readonly e164: string;
  readonly national: string;
}
