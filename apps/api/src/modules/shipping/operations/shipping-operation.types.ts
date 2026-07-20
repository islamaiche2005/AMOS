import { ShippingCapability } from '../engines/shipping-engine.types';

export enum ShippingOperation {
  CreateShipment = 'CreateShipment',
  CancelShipment = 'CancelShipment',
  TrackShipment = 'TrackShipment',
  PrintLabel = 'PrintLabel',
  PickupRequest = 'PickupRequest',
  EstimatePrice = 'EstimatePrice',
  GetCities = 'GetCities',
  GetOffices = 'GetOffices',
}

export interface ShippingOperationContext<TPayload = any> {
  tenantId: string;
  courierId: string;
  operation: ShippingOperation;
  payload?: TPayload;
}

export interface ShippingExecutionResult<TData = any> {
  success: boolean;
  operation: ShippingOperation;
  data?: TData;
  error?: string;
  timestamp: string;
}

// Architectural map tying operations directly to required engine capabilities
export const OperationToCapabilityMap: Record<ShippingOperation, ShippingCapability> = {
  [ShippingOperation.CreateShipment]: ShippingCapability.CreateShipment,
  [ShippingOperation.CancelShipment]: ShippingCapability.CancelShipment,
  [ShippingOperation.TrackShipment]: ShippingCapability.TrackShipment,
  [ShippingOperation.PrintLabel]: ShippingCapability.PrintLabel,
  [ShippingOperation.PickupRequest]: ShippingCapability.PickupRequest,
  [ShippingOperation.EstimatePrice]: ShippingCapability.EstimatePrice,
  [ShippingOperation.GetCities]: ShippingCapability.GetCities,
  [ShippingOperation.GetOffices]: ShippingCapability.GetOffices,
};
