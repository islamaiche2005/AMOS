import { PrismaService } from '../../src/prisma/prisma.service';

export async function clearDatabase(prisma: PrismaService) {
  // 1. Orders, Payments, Shipments
  await prisma.shipmentStatusHistory.deleteMany();
  await prisma.shipmentNote.deleteMany();
  await prisma.shipment.deleteMany();

  await prisma.paymentTransaction.deleteMany();
  await prisma.payment.deleteMany();

  await prisma.orderStatusHistory.deleteMany();
  await prisma.orderNote.deleteMany();
  await prisma.orderAddress.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();

  // 2. Customers
  await prisma.customerAddress.deleteMany();
  await prisma.customer.deleteMany();

  // 3. Inventory
  await prisma.stockMovement.deleteMany();
  await prisma.inventoryAdjustment.deleteMany();
  await prisma.inventoryReservation.deleteMany();
  await prisma.inventory.deleteMany();

  // 4. Products & Media
  await prisma.productCollection.deleteMany();
  await prisma.productTag.deleteMany();
  await prisma.variantAttributeValue.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.productVariant.deleteMany();
  await prisma.product.deleteMany();
  
  await prisma.mediaVariant.deleteMany();
  await prisma.media.deleteMany();
  await prisma.mediaFolder.deleteMany();

  // 5. Taxonomies & Collections
  await prisma.attributeValue.deleteMany();
  await prisma.attribute.deleteMany();
  await prisma.category.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.collection.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.coupon.deleteMany();
  await prisma.promotion.deleteMany();

  // 6. Settings & Logistics
  await prisma.carrierSelectionRule.deleteMany();
  await prisma.shippingPricingRule.deleteMany();
  await prisma.shippingRate.deleteMany();
  await prisma.storeShippingProvider.deleteMany();
  await prisma.warehouse.deleteMany();
  await prisma.courierAccount.deleteMany();

  // 7. Stores
  await prisma.userStoreAccess.deleteMany();
  await prisma.store.deleteMany();

  // 8. Teams, IAM & Access
  await prisma.teamMembership.deleteMany();
  await prisma.team.deleteMany();
  await prisma.department.deleteMany();
  await prisma.membershipRole.deleteMany();
  await prisma.tenantMembership.deleteMany();
  await prisma.tenantInvitation.deleteMany();
  await prisma.rolePermission.deleteMany();
  await prisma.role.deleteMany();

  // 9. Auth & Sessions
  await prisma.authIdentity.deleteMany();
  await prisma.refreshSession.deleteMany();
  
  // 10. Base Tenants, Users & System
  await prisma.auditLog.deleteMany();
  await prisma.user.deleteMany();
  await prisma.tenant.deleteMany();
  await prisma.plan.deleteMany();
  await prisma.wilaya.deleteMany();
  await prisma.shippingProvider.deleteMany({ where: { code: { not: 'MANUAL' } } });
}
