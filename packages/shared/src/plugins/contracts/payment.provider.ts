export interface IPaymentProvider {
  processPayment(amount: number, currency: string, paymentDetails: any): Promise<any>;
  refundPayment(transactionId: string, amount?: number): Promise<boolean>;
  getPaymentStatus(transactionId: string): Promise<string>;
}
