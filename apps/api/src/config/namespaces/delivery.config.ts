import { registerAs } from '@nestjs/config';

export const deliveryConfig = registerAs('delivery', () => ({
  defaultProvider: process.env.DELIVERY_DEFAULT_PROVIDER || 'YALIDINE',
  yalidine: {
    apiKey: process.env.YALIDINE_API_KEY,
    apiToken: process.env.YALIDINE_API_TOKEN,
  },
  zrExpress: {
    apiKey: process.env.ZR_EXPRESS_API_KEY,
  },
}));
