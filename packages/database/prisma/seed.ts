import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { TenantRole } from '@amos/shared';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // 1. Core Plans
  await prisma.plan.upsert({
    where: { slug: 'starter' },
    update: {},
    create: {
      name: 'Starter Plan',
      slug: 'starter',
      price: 0,
      hasAnalytics: true,
    },
  });

  const proPlan = await prisma.plan.upsert({
    where: { slug: 'pro' },
    update: {},
    create: {
      name: 'Pro Plan',
      slug: 'pro',
      price: 5000,
      hasAnalytics: true,
      hasCustomDomain: true,
    },
  });

  // 2. Default Wilayas (Algerian Provinces)
  const wilayasData = [
    { code: 1, nameAr: 'أدرار', nameFr: 'Adrar', nameEn: 'Adrar' },
    { code: 2, nameAr: 'الشلف', nameFr: 'Chlef', nameEn: 'Chlef' },
    { code: 3, nameAr: 'الأغواط', nameFr: 'Laghouat', nameEn: 'Laghouat' },
    { code: 4, nameAr: 'أم البواقي', nameFr: 'Oum El Bouaghi', nameEn: 'Oum El Bouaghi' },
    { code: 5, nameAr: 'باتنة', nameFr: 'Batna', nameEn: 'Batna' },
    { code: 6, nameAr: 'بجاية', nameFr: 'Béjaïa', nameEn: 'Béjaïa' },
    { code: 16, nameAr: 'الجزائر', nameFr: 'Alger', nameEn: 'Algiers' },
    { code: 31, nameAr: 'وهران', nameFr: 'Oran', nameEn: 'Oran' },
    // Abridged for seed, real app will have all 58
  ];

  for (const w of wilayasData) {
    await prisma.wilaya.upsert({
      where: { code: w.code },
      update: {},
      create: w,
    });
  }

  // 3. First Super Admin & Tenant (If env vars are set)
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@amos.dz';
  const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMe123!';

  const existingSuperAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
  });

  if (!existingSuperAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const superAdmin = await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash,
        firstName: 'System',
        lastName: 'Admin',
        isSuperAdmin: true,
      },
    });

    const defaultTenant = await prisma.tenant.create({
      data: {
        name: 'AMOS Default Business',
        slug: 'amos-default',
        planId: proPlan.id,
        memberships: {
          create: {
            userId: superAdmin.id,
            role: TenantRole.OWNER,
          },
        },
      },
    });

    console.log(`✅ Super admin created: ${adminEmail}`);
    console.log(`✅ Default tenant created: ${defaultTenant.slug}`);
  } else {
    console.log(`⏭️ Super admin already exists, skipping.`);
  }

  console.log('🌱 Seeding complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
