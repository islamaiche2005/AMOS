export const QueueRegistry = {
  SYSTEM: {
    DEFAULT: 'amos:system:default:queue',
    METRICS: 'amos:system:metrics:queue',
  },
  TEAM: {
    INVITATIONS: 'amos:team:invitations:queue',
    SYNC: 'amos:team:sync:queue',
  },
  MARKETING: {
    META: 'amos:marketing:meta:queue',
    TIKTOK: 'amos:marketing:tiktok:queue',
    GOOGLE: 'amos:marketing:google:queue',
  },
  NOTIFICATIONS: {
    EMAIL: 'amos:notifications:email:queue',
    SMS: 'amos:notifications:sms:queue',
  },
  AI: {
    TRANSLATION: 'amos:ai:translation:queue',
    ANALYSIS: 'amos:ai:analysis:queue',
  },
  IMPORTS: {
    PRODUCTS: 'amos:imports:products:queue',
    ORDERS: 'amos:imports:orders:queue',
  },
  EXPORTS: {
    ANALYTICS: 'amos:exports:analytics:queue',
    ORDERS: 'amos:exports:orders:queue',
  },
} as const;
