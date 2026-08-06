const axios = require('axios');

const API_URL = 'http://localhost:4000/api/v1';

const client = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

async function runE2E() {
  console.log('--- Starting Shipping MVP E2E Test ---');

  // 1. Login
  console.log('1. Logging in...');
  await client.get('/auth/csrf');
  const loginRes = await client.post('/auth/login', {
    email: 'admin@amos.dz',
    password: 'ChangeMe123!',
  }).catch(e => {
    console.error('Login failed:', e.message);
    process.exit(1);
  });
  
  client.defaults.headers.Cookie = loginRes.headers['set-cookie'].join('; ');
  
  const csrfRes = await client.get('/auth/csrf');
  const csrfToken = csrfRes.data.data ? csrfRes.data.data.csrfToken : csrfRes.data.csrfToken;
  if (csrfRes.headers['set-cookie']) {
    client.defaults.headers.Cookie += '; ' + csrfRes.headers['set-cookie'].join('; ');
  }
  client.defaults.headers['x-csrf-token'] = csrfToken;
  console.log('   Login successful\n');

  // Fetch wilaya globally
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient();
  const wilaya = await prisma.wilaya.findFirst();
  const wilayaId = wilaya ? wilaya.id : '16';
  await prisma.$disconnect();

  // 2. Create Shipping Company
  console.log('2. Creating Shipping Company...');
  const companyCode = `TEST_CARRIER_${Date.now()}`;
  let company;
  try {
    const compRes = await client.post('/shipping-companies', {
      code: companyCode,
      displayName: 'Test Carrier MVP',
      isActive: true
    });
    company = compRes.data.data || compRes.data;
    console.log(`   Created Company ID: ${company.id}`);
  } catch (err) {
    console.error(err.response?.data || err.message);
    throw new Error('Failed to create company');
  }

  // 3. Configure Wilaya Prices
  console.log(`3. Configuring Price for wilaya ${wilayaId}...`);
  try {
    await client.post(`/shipping-companies/${company.id}/rates`, {
      wilayaId,
      homeDeliveryPrice: 400,
      officeDeliveryPrice: 200
    });
    console.log('   Wilaya price configured successfully.');
  } catch (err) {
    console.error(err.response?.data || err.message);
    throw new Error('Failed to configure wilaya rate');
  }

  // 4. Create Product
  console.log('4. Creating Product...');
  let productId;
  let variantId;
  try {
    const pRes = await client.post('/products', {
      name: 'Shipping Test Product ' + Date.now(),
      slug: `shipping-test-${Date.now()}`,
      description: 'Test',
      status: 'ACTIVE',
      price: 1000,
      sku: 'SHIP-SKU-' + Date.now(),
      barcode: '888' + Date.now()
    });
    const product = pRes.data.data || pRes.data;
    productId = product.id;
    console.log(`   Created Product ID: ${productId}`);

    const varRes = await client.get(`/products/${productId}/variants`);
    variantId = varRes.data.data?.[0]?.id || varRes.data[0]?.id;
    
    const invListRes = await client.get(`/inventory?productVariantId=${variantId}`);
    const inventoryId = invListRes.data.data?.items?.[0]?.id || invListRes.data.data?.[0]?.id || invListRes.data[0]?.id;
    await client.post(`/inventory/${inventoryId}/adjust`, {
      quantityChange: 10,
      reason: 'FOUND',
    });
  } catch (err) {
    console.error(err.response?.data || err.message);
    throw new Error('Failed to create product or adjust inventory');
  }

  // 5. Create Order
  console.log('5. Creating Order...');
  let orderId;
  let initialOrderStatus;
  try {
    const storeRes = await client.get('/stores');
    const storeData = storeRes.data.data || storeRes.data;
    const storeId = storeData.items && storeData.items.length > 0 ? storeData.items[0].id : undefined;

    const oRes = await client.post('/orders', {
      storeId,
      customerName: 'Test Shipping',
      customerPhone: '0555555555',
      address: 'Test 123',
      wilayaId: wilayaId,
      items: [
        { productId, productVariantId: variantId, quantity: 1 }
      ]
    });
    const order = oRes.data.data || oRes.data;
    orderId = order.id;
    initialOrderStatus = order.status;
    console.log(`   Created Order ID: ${orderId} with status ${initialOrderStatus}`);
  } catch (err) {
    console.error(err.response?.data || err.message);
    throw new Error('Failed to create order');
  }

  // 6. Create Shipment
  console.log('6. Creating Shipment for Order...');
  let shipmentId;
  try {
    const sRes = await client.post(`/shipments/order/${orderId}`, {
      providerId: companyCode
    });
    const shipment = sRes.data.data || sRes.data;
    shipmentId = shipment.id;
    console.log(`   Created Shipment ID: ${shipmentId} with status ${shipment.status}`);
  } catch (err) {
    console.error(err.response?.data || err.message);
    throw new Error('Failed to create shipment');
  }

  // 7. Update Shipment Status
  console.log('7. Updating Shipment Status to DELIVERED...');
  try {
    await client.patch(`/shipments/${shipmentId}/status`, {
      status: 'DELIVERED'
    });
    console.log('   Shipment status updated to DELIVERED.');
  } catch (err) {
    console.error(err.response?.data || err.message);
    throw new Error('Failed to update shipment status');
  }

  // 8. Verify Shipment attached to Order & Status Independence
  console.log('8. Verifying Independence...');
  try {
    const oGet = await client.get(`/orders/${orderId}`);
    const fetchedOrder = oGet.data.data || oGet.data;
    
    const sGet = await client.get(`/shipments/order/${orderId}`);
    const fetchedShipment = sGet.data.data || sGet.data;

    console.log(`   Current Order Status: ${fetchedOrder.status}`);
    console.log(`   Current Shipment Status: ${fetchedShipment.status}`);

    if (fetchedShipment.status !== 'DELIVERED') {
      throw new Error('Shipment status did not change correctly');
    }
    
    if (fetchedOrder.status !== initialOrderStatus) {
      throw new Error(`Order status changed unexpectedly from ${initialOrderStatus} to ${fetchedOrder.status}`);
    }

    console.log('\n✅ SUCCESS! Shipment status changed independently of Order status.');
  } catch (err) {
    if (err.response) {
      console.error('\n❌ E2E TEST FAILED:', err.response.status, err.response.data);
    } else {
      console.error('\n❌ E2E TEST FAILED:', err);
    }
    process.exit(1);
  }

  console.log('--- E2E Test Completed Successfully ---');
}

runE2E().catch(e => {
  if (e.response) {
    console.error('Fatal Error:', e.response.status, e.response.data);
  } else {
    console.error('Fatal Error:', e.message);
  }
  process.exit(1);
});
