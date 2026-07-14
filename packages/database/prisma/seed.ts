import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { TenantRole } from '@amos/shared';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // 1. Core Plans
  const starterPlan = await prisma.plan.upsert({
    where: { slug: 'starter' },
    update: {},
    create: {
      name: 'Starter Plan',
      slug: 'starter',
      price: 0,
      features: ['Up to 100 products', 'Basic analytics'],
    },
  });

  const proPlan = await prisma.plan.upsert({
    where: { slug: 'pro' },
    update: {},
    create: {
      name: 'Pro Plan',
      slug: 'pro',
      price: 5000,
      features: ['Unlimited products', 'Advanced analytics', 'Custom domains'],
    },
  });

  // 2. Default Wilayas (Algerian Provinces)
  const wilayasData = [
    { code: '01', name: 'Adrar' },
    { code: '02', name: 'Chlef' },
    { code: '03', name: 'Laghouat' },
    { code: '04', name: 'Oum El Bouaghi' },
    { code: '05', name: 'Batna' },
    { code: '06', name: 'Béjaïa' },
    { code: '16', name: 'Alger' },
    { code: '31', name: 'Oran' },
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
