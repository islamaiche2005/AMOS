import { z } from 'zod';

export const createProductSchema = z.object({
  name: z.string().min(1, 'الاسم مطلوب'),
  slug: z.string().min(1, 'الرابط مطلوب'),
  description: z.string().optional(),
  type: z.enum(['PHYSICAL', 'DIGITAL', 'SERVICE']).default('PHYSICAL'),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).default('DRAFT'),
  basePrice: z.coerce.number().min(0, 'السعر يجب أن يكون أكبر من أو يساوي الصفر'),
  currency: z.string().default('DZD'),
  compareAtPrice: z.coerce.number().optional(),
  isTaxable: z.boolean().default(true),
  trackInventory: z.boolean().default(false),
});

export type CreateProductFormValues = z.infer<typeof createProductSchema>;
