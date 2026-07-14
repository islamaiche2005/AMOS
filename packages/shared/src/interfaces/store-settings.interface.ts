export interface StoreSettings {
  general?: {
    currency?: string;
    locale?: string;
    timezone?: string;
    country?: string;
    phone?: string;
    email?: string;
  };
  orders?: {
    requirePhone2?: boolean;
    requireAddress?: boolean;
  };
  checkout?: {
    allowGuestCheckout?: boolean;
  };
  notifications?: {
    emailOnNewOrder?: boolean;
  };
}
