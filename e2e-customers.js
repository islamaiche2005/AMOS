const axios = require('axios');

const API_URL = 'http://localhost:4000/api/v1';

const client = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

async function run() {
  console.log('--- Customers MVP E2E Test ---');

  try {
    // 1. Login
    console.log('1. Logging in...');
    await client.get('/auth/csrf');
    const loginRes = await client.post('/auth/login', {
      email: 'admin@amos.dz',
      password: 'ChangeMe123!',
    });
    client.defaults.headers.Cookie = loginRes.headers['set-cookie'].join('; ');
    
    const csrfRes = await client.get('/auth/csrf');
    const csrfToken = csrfRes.data.data ? csrfRes.data.data.csrfToken : csrfRes.data.csrfToken;
    if (csrfRes.headers['set-cookie']) {
      client.defaults.headers.Cookie += '; ' + csrfRes.headers['set-cookie'].join('; ');
    }
    client.defaults.headers['x-csrf-token'] = csrfToken;
    console.log('   Login successful\n');

    // 2. Setup Data: Create Category, Product, Variant, Inventory, Order
    console.log('2. Preparing product and inventory...');
    const catRes = await client.post('/categories', {
      name: 'E2E Category for Customers',
      description: 'E2E test',
    });
    const categoryId = catRes.data.data?.id || catRes.data.id;

    const prodRes = await client.post('/products', {
      name: 'Customer Test Product ' + Date.now(),
      description: 'Customer test',
      status: 'ACTIVE',
      price: 500,
      sku: 'CUST-SKU-' + Date.now(),
      barcode: '999' + Date.now()
    });
    const productId = prodRes.data.data?.id || prodRes.data.id;

    const varRes = await client.get(`/products/${productId}/variants`);
    const variantId = varRes.data.data?.[0]?.id || varRes.data[0]?.id;

    // Adjust inventory
    const invListRes = await client.get(`/inventory?productVariantId=${variantId}`);
    const inventoryId = invListRes.data.data?.items?.[0]?.id || invListRes.data.data?.[0]?.id || invListRes.data[0]?.id;

    await client.post(`/inventory/${inventoryId}/adjust`, {
      quantityChange: 10,
      reason: 'FOUND',
    });

    console.log('3. Fetching Store and Creating an order...');
    
    // Get default store
    const storeRes = await client.get('/stores');
    const storeData = storeRes.data.data || storeRes.data;
    const storeId = storeData.items && storeData.items.length > 0 ? storeData.items[0].id : undefined;
    if (!storeId) throw new Error('No store found');

    const randomPhone = `0555${Math.floor(100000 + Math.random() * 900000)}`;
    
    // Fetch Wilaya ID directly from DB since delivery module is a stub
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    const wilaya = await prisma.wilaya.findFirst();
    const wilayaId = wilaya ? wilaya.id : '16';
    await prisma.$disconnect();
    console.log('Available wilayas from DB, Selected:', wilayaId);

    const orderData = {
      storeId: storeId,
      customerName: 'E2E Test Customer',
      customerPhone: randomPhone,
      address: '123 E2E Street',
      wilayaId: wilayaId,
      items: [
        {
          productId,
          productVariantId: variantId,
          quantity: 1,
        }
      ]
    };

    const orderRes = await client.post('/orders', orderData);
    const createdOrder = orderRes.data.data || orderRes.data;
    const orderId = createdOrder.id;
    console.log(`   Order Created: ${createdOrder.orderNumber}`);

    console.log('\n4. Confirm and Deliver Order...');
    // Confirm order (reserves inventory)
    await client.patch(`/orders/${orderId}/status`, { status: 'CONFIRMED' });
    // Deliver order (counts as successful order)
    await client.patch(`/orders/${orderId}/status`, { status: 'DELIVERED' });
    console.log('   Order Delivered');

    console.log('\n5. Verifying Customer was created and linked...');
    const orderDetailsRes = await client.get(`/orders/${orderId}`);
    const orderDetails = orderDetailsRes.data.data || orderDetailsRes.data;
    const customerId = orderDetails.customerId;
    
    if (!customerId) {
      throw new Error('Order does not have a customerId linked!');
    }
    console.log(`   Customer automatically linked: ${customerId}`);

    console.log('\n6. Fetching Customer Details...');
    const customerRes = await client.get(`/customers/${customerId}`);
    const customer = customerRes.data.data || customerRes.data;
    
    console.log(`   Customer Name: ${customer.firstName}`);
    console.log(`   Customer Phone: ${customer.phonePrimary}`);
    console.log(`   Total Orders: ${customer.orderCount}`);
    console.log(`   Total Spent: ${customer.totalSpent}`);
    console.log(`   Delivered Orders: ${customer.successfulOrders}`);
    
    // Verification asserts
    if (customer.orderCount !== 1) throw new Error(`Expected orderCount 1, got ${customer.orderCount}`);
    if (customer.successfulOrders !== 1) throw new Error(`Expected successfulOrders 1, got ${customer.successfulOrders}`);
    if (customer.totalSpent < 500) throw new Error(`Expected totalSpent to be >= 500, got ${customer.totalSpent}`);
    
    if (customer.orders && customer.orders.length > 0) {
      console.log(`   Recent Order fetched: ${customer.orders[0].orderNumber}`);
    } else {
      throw new Error('Customer details did not include recent orders array!');
    }

    console.log('\n✅ ALL E2E CUSTOMER TESTS PASSED SUCCESSFULLY');

  } catch (error) {
    if (error.response) {
      console.error('\n❌ E2E TEST FAILED:', error.response.status, error.response.data);
    } else {
      console.error('\n❌ E2E TEST FAILED:', error);
    }
    process.exit(1);
  }
}

run();
