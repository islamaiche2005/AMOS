import { ShippingAddress } from './address.model';

export interface Recipient {
  readonly firstName: string;
  readonly lastName: string;
  readonly phone1: string;
  readonly phone2?: string;
  readonly email?: string;
  readonly address: ShippingAddress;
}

export interface Sender {
  readonly storeName: string;
  readonly contactName: string;
  readonly phone: string;
  readonly address: ShippingAddress;
}
