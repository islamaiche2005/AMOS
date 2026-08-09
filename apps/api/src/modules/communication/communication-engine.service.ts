import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { TemplateEngineService } from '../notifications/services/template-engine.service';
import { Order, Customer, OrderItem, Product, ProductVariant } from '@prisma/client';

@Injectable()
export class CommunicationEngineService {
  private readonly logger = new Logger(CommunicationEngineService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly templateEngine: TemplateEngineService,
  ) {}

  async generateMessage(tenantId: string, orderId: string, templateCode: string): Promise<{ text: string, whatsappUrl: string, phone: string }> {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, tenantId },
      include: {
        customer: true,
        items: {
          include: {
            product: true,
            productVariant: true,
          }
        },
        storeShippingProvider: {
          include: {
            shippingProvider: true
          }
        },
        store: true,
      }
    });

    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    const template = await this.prisma.notificationTemplate.findFirst({
      where: { 
        tenantId, 
        code: templateCode,
        deletedAt: null,
        isActive: true
      }
    });

    if (!template) {
      throw new Error(`Template ${templateCode} not found`);
    }

    // Build product list string
    const productList = order.items.map((item: any) => {
      let name = item.product?.name || item.name || 'Product';
      if (item.productVariant) {
        const attributes = [];
        const variantData = item.productVariant as any;
        if (variantData.size) attributes.push(`Size: ${variantData.size}`);
        if (variantData.color) attributes.push(`Color: ${variantData.color}`);
        if (attributes.length > 0) {
          name += ` (${attributes.join(', ')})`;
        }
      }
      return `- ${item.quantity}x ${name}`;
    }).join('\n');

    const expectedDeliveryDate = new Date();
    expectedDeliveryDate.setDate(expectedDeliveryDate.getDate() + 2); // MVP estimation

    const days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const expectedDeliveryDay = days[expectedDeliveryDate.getDay()];

    const context = {
      CustomerName: order.customer?.firstName ? `${order.customer.firstName} ${order.customer.lastName || ''}`.trim() : 'Customer',
      CustomerPhone: order.customer?.phonePrimary || '',
      OrderNumber: order.orderNumber,
      StoreName: order.store?.name || '',
      ProductList: productList,
      TotalPrice: order.total.toString(),
      ShippingCompany: order.storeShippingProvider?.shippingProvider?.name || order.storeShippingProvider?.displayName || 'Shipping Company',
      ExpectedDeliveryDate: expectedDeliveryDate.toLocaleDateString(),
      ExpectedDeliveryDay: expectedDeliveryDay,
      CurrentStatus: order.status,
      CurrentDate: new Date().toLocaleDateString(),
      EmployeeName: 'فريق العمل'
    };

    const text = this.templateEngine.render(template.body || template.html || '', context);
    
    // Normalize phone (Algerian specific MVP)
    let phone = order.customer?.phonePrimary || '';
    phone = phone.replace(/\D/g, '');
    if (phone.startsWith('0')) {
      phone = '213' + phone.substring(1);
    } else if (!phone.startsWith('213') && phone.length === 9) {
      phone = '213' + phone;
    }

    const encodedText = encodeURIComponent(text);
    const whatsappUrl = `https://wa.me/${phone}?text=${encodedText}`;

    return { text, whatsappUrl, phone };
  }
}
