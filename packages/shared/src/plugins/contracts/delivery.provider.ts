export interface IDeliveryProvider {
  calculateRates(origin: any, destination: any, packageDetails: any): Promise<any>;
  createShipment(shipmentDetails: any): Promise<any>;
  trackShipment(trackingNumber: string): Promise<any>;
  cancelShipment(trackingNumber: string): Promise<boolean>;
}
