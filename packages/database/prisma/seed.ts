import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // 1. Core Plans (Skipped due to Phase 21 schema changes)

  // 2. Default Wilayas
  const wilayasData = [
    { code: 1, nameAr: 'أدرار', nameFr: 'Adrar', nameEn: 'Adrar' },
    { code: 2, nameAr: 'الشلف', nameFr: 'Chlef', nameEn: 'Chlef' },
    { code: 3, nameAr: 'الأغواط', nameFr: 'Laghouat', nameEn: 'Laghouat' },
    { code: 4, nameAr: 'أم البواقي', nameFr: 'Oum El Bouaghi', nameEn: 'Oum El Bouaghi' },
    { code: 5, nameAr: 'باتنة', nameFr: 'Batna', nameEn: 'Batna' },
    { code: 6, nameAr: 'بجاية', nameFr: 'Béjaïa', nameEn: 'Béjaïa' },
    { code: 16, nameAr: 'الجزائر', nameFr: 'Alger', nameEn: 'Algiers' },
    { code: 31, nameAr: 'وهران', nameFr: 'Oran', nameEn: 'Oran' },
  ];

  for (const w of wilayasData) {
    await prisma.wilaya.upsert({
      where: { code: w.code },
      update: {},
      create: w,
    });
  }

  // 3. System Permissions
  const permissionsData = [
    { id: 'products.read', name: 'View Products', module: 'Products' },
    { id: 'products.create', name: 'Create Products', module: 'Products' },
    { id: 'products.update', name: 'Update Products', module: 'Products' },
    { id: 'products.delete', name: 'Delete Products', module: 'Products' },
    
    { id: 'categories.read', name: 'View Categories', module: 'Categories' },
    { id: 'categories.create', name: 'Create Categories', module: 'Categories' },
    { id: 'categories.update', name: 'Update Categories', module: 'Categories' },
    { id: 'categories.delete', name: 'Delete Categories', module: 'Categories' },
    
    { id: 'inventory.read', name: 'View Inventory', module: 'Inventory' },
    { id: 'inventory.manage', name: 'Manage Inventory', module: 'Inventory' },
    
    { id: 'orders.read', name: 'View Orders', module: 'Orders' },
    { id: 'orders.create', name: 'Create Orders', module: 'Orders' },
    { id: 'orders.update', name: 'Update Orders', module: 'Orders' },
    { id: 'orders.cancel', name: 'Cancel Orders', module: 'Orders' },
    
    { id: 'customers.read', name: 'View Customers', module: 'Customers' },
    { id: 'customers.manage', name: 'Manage Customers', module: 'Customers' },
    
    { id: 'shipping.read', name: 'View Shipping', module: 'Shipping' },
    { id: 'shipping.manage', name: 'Manage Shipping', module: 'Shipping' },
    
    { id: 'analytics.read', name: 'View Analytics', module: 'Analytics' },
    
    { id: 'team.read', name: 'View Team', module: 'Team' },
    { id: 'team.manage', name: 'Manage Team', module: 'Team' },
    
    { id: 'roles.read', name: 'View Roles', module: 'Roles' },
    { id: 'roles.manage', name: 'Manage Roles', module: 'Roles' },
    
    { id: 'settings.read', name: 'View Settings', module: 'Settings' },
    { id: 'settings.manage', name: 'Manage Settings', module: 'Settings' },
  ];

  // 4. System Roles
  const rolesData = [
    { name: 'Owner', isSystem: true, description: 'Full access to all tenant resources and settings' },
    { name: 'Admin', isSystem: true, description: 'Administrative access to manage everything except billing and roles' },
    { name: 'Manager', isSystem: true, description: 'Management access for daily operations' },
    { name: 'Employee', isSystem: true, description: 'Basic access for fulfilling operations' },
  ];

  for (const r of rolesData) {
    // Unique identifier for system roles can just be their name since they have tenantId=null
    // Wait, name might not be unique globally if custom roles use the same name.
    // However, for system roles, tenantId is null.
    let role = await prisma.role.findFirst({
      where: { name: r.name, isSystem: true, tenantId: null },
    });
    
    if (!role) {
      role = await prisma.role.create({
        data: {
          name: r.name,
          isSystem: r.isSystem,
          description: r.description,
        },
      });
    } else {
      role = await prisma.role.update({
        where: { id: role.id },
        data: { description: r.description },
      });
    }

    // Role Permissions Mapping
    const allPerms = permissionsData.map(p => p.id);
    let assignedPerms: string[] = [];

    switch (r.name) {
      case 'Owner':
        assignedPerms = [...allPerms];
        break;
      case 'Admin':
        assignedPerms = allPerms.filter(p => !['roles.manage'].includes(p));
        break;
      case 'Manager':
        assignedPerms = allPerms.filter(p => !['roles.manage', 'settings.manage', 'team.manage', 'products.delete', 'categories.delete'].includes(p));
        break;
      case 'Employee':
        assignedPerms = ['products.read', 'categories.read', 'inventory.read', 'orders.read', 'orders.create', 'orders.update', 'customers.read'];
        break;
    }

    // Upsert permissions for this role
    for (const permId of assignedPerms) {
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
        update: {},
        create: {
          roleId: role.id,
          permissionId: permId,
        },
      });
    }
  }

  // 5. First Super Admin & Tenant
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@amos.dz';
  const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMe123!';

  const existingSuperAdmin = await prisma.user.findUnique({
    where: { email: adminEmail },
    include: { memberships: true },
  });

  const ownerRole = await prisma.role.findFirst({
    where: { name: 'Owner', isSystem: true, tenantId: null },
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
        memberships: {
          create: {
            userId: superAdmin.id,
            roles: {
              create: {
                roleId: ownerRole!.id,
              }
            }
          },
        },
        stores: {
          create: {
            name: 'Default Store',
            slug: 'default-store',
            isActive: true,
          }
        }
      },
      include: { memberships: true, stores: true }
    });

    // Grant access to the store
    if (defaultTenant.memberships[0] && defaultTenant.stores[0]) {
      await prisma.userStoreAccess.create({
        data: {
          membershipId: defaultTenant.memberships[0].id,
          storeId: defaultTenant.stores[0].id,
        }
      });
    }

    console.log(`✅ Super admin created: ${adminEmail}`);
    console.log(`✅ Default tenant created: ${defaultTenant.slug}`);
  } else {
    // Ensure Super Admin has Owner role on their tenant if they already exist
    const membership = existingSuperAdmin.memberships[0];
    if (membership && ownerRole) {
      await prisma.membershipRole.upsert({
        where: { membershipId_roleId: { membershipId: membership.id, roleId: ownerRole.id } },
        update: {},
        create: {
          membershipId: membership.id,
          roleId: ownerRole.id,
        },
      });
    }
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
