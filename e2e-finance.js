const axios = require('axios');
const crypto = require('crypto');

async function runE2E() {
  console.log('--- Starting Finance MVP E2E Test ---');

  const client = axios.create({
    baseURL: 'http://localhost:4000/api/v1',
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
    }
  });

  try {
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
    console.log('   Login successful');

    console.log('2. Setting Finance Costs...');
    await client.patch('/finance/settings', {
      packagingCost: 150,
      confirmationCost: 200,
    });
    console.log('   Finance settings updated.');

    console.log('3. Creating Product...');
    const productSku = 'FIN-PROD-' + crypto.randomBytes(4).toString('hex');
    const productRes = await client.post('/products', {
      name: 'Finance Test Product',
      slug: 'finance-test-product-' + Date.now(),
      description: 'Test product for finance module',
      status: 'ACTIVE',
      price: 2000,
      sku: productSku,
      barcode: 'FIN-' + Date.now()
    });
    const productId = productRes.data.data ? productRes.data.data.id : productRes.data.id;
    
    const varRes = await client.get(`/products/${productId}/variants`);
    const variantId = varRes.data.data ? varRes.data.data[0].id : varRes.data[0].id;
    
    console.log(`   Created Product ID: ${productId}, adjusting inventory...`);
    const invListRes = await client.get(`/inventory?productVariantId=${variantId}`);
    const inventoryId = invListRes.data.data?.items?.[0]?.id || invListRes.data.data?.[0]?.id || invListRes.data[0]?.id;
    await client.post(`/inventory/${inventoryId}/adjust`, {
      quantityChange: 10,
      reason: 'FOUND',
    });

    console.log('4. Creating Order...');
    const storeRes = await client.get('/stores');
    const storeData = storeRes.data.data || storeRes.data;
    const storeId = storeData.items && storeData.items.length > 0 ? storeData.items[0].id : undefined;

    const orderRes = await client.post('/orders', {
      storeId,
      customerName: 'Finance Tester',
      customerPhone: '06' + Math.floor(10000000 + Math.random() * 90000000),
      address: '123 Finance St',
      wilayaId: 'eb182ec3-cd81-456c-b983-b2d7acd1679e', // Alger
      items: [
        { productId, productVariantId: variantId, quantity: 1 }
      ]
    });
    const order = orderRes.data.data || orderRes.data;
    const orderId = order.id;
    console.log(`   Created Order ID: ${orderId} with status ${order.status}`);

    console.log('5. Delivering Order (to generate finance transaction)...');
    // First we must dispatch the shipment or just update order status?
    // Wait, the finance record triggers on `shipment.delivered` in the listener. 
    // We need to create a shipment and deliver it!
    let shipmentId;
    try {
      const shipmentRes = await client.post(`/shipments/order/${orderId}`, {
        providerId: 'MOCK'
      });
      shipmentId = shipmentRes.data.data ? shipmentRes.data.data.id : shipmentRes.data.id;
    } catch (e) {
      if (e.response && e.response.data.message === 'Order already has an active shipment') {
        const list = await client.get(`/shipments`);
        const item = list.data.data ? list.data.data.items.find(i => i.orderId === orderId) : list.data.items.find(i => i.orderId === orderId);
        shipmentId = item.id;
      } else {
        throw e;
      }
    }

    await client.patch(`/shipments/${shipmentId}/status`, { status: 'DELIVERED' });
    console.log(`   Shipment ${shipmentId} delivered. Wait for event listener...`);
    
    // Wait for the async EventEmitter to process
    await new Promise(r => setTimeout(r, 2000));

    console.log('6. Verifying Finance Transaction Created...');
    const summaryRes = await client.get('/finance/summary');
    const summary = summaryRes.data;
    
    const txRes = await client.get('/finance/transactions');
    const txData = txRes.data.data || txRes.data;
    const transactions = txData.items;
    
    const ourTx = transactions.find(t => t.orderId === orderId);
    if (!ourTx) {
      throw new Error('Finance transaction not found for delivered order!');
    }
    console.log('   Finance Transaction found!');

    console.log('7. Verifying Revenue & Net Profit...');
    console.log(`   Transaction Revenue: ${ourTx.revenue}`);
    console.log(`   Transaction Product Cost: ${ourTx.productCost}, Expected: 0`);
    console.log(`   Transaction Shipping: ${ourTx.shippingCost}`);
    console.log(`   Transaction Packaging: ${ourTx.packagingCost}, Expected: 150`);
    console.log(`   Transaction Confirmation: ${ourTx.confirmationCost}, Expected: 200`);
    
    const expectedNetProfit = ourTx.revenue - ourTx.productCost - ourTx.shippingCost - ourTx.packagingCost - ourTx.confirmationCost;
    console.log(`   Transaction Net Profit: ${ourTx.amount}, Expected: ${expectedNetProfit}`);

    if (ourTx.amount !== expectedNetProfit) {
      throw new Error(`Net profit calculation incorrect. Got ${ourTx.amount}, expected ${expectedNetProfit}`);
    }

    console.log('8. Returning Order...');
    await client.patch(`/shipments/${shipmentId}/status`, { status: 'RETURNED' });
    console.log(`   Shipment ${shipmentId} returned. Wait for event listener...`);
    
    await new Promise(r => setTimeout(r, 2000));

    console.log('9. Verifying Finance Transaction Reversed...');
    const returnedTxRes = await client.get('/finance/transactions');
    const returnedTxData = returnedTxRes.data.data || returnedTxRes.data;
    const returnedTx = returnedTxData.items.find(t => t.orderId === orderId);
    
    if (!returnedTx) {
      throw new Error('Finance transaction disappeared!');
    }
    
    console.log(`   Returned Transaction Revenue: ${returnedTx.revenue}, Expected: 0`);
    console.log(`   Returned Transaction Product Cost: ${returnedTx.productCost}, Expected: 0`);
    
    // Now net profit should be negative (loss of shipping, packaging, confirmation)
    const expectedLoss = 0 - 0 - returnedTx.shippingCost - returnedTx.packagingCost - returnedTx.confirmationCost;
    console.log(`   Returned Transaction Net Profit: ${returnedTx.amount}, Expected: ${expectedLoss}`);

    if (returnedTx.amount !== expectedLoss) {
      throw new Error(`Reversed net profit calculation incorrect. Got ${returnedTx.amount}, expected ${expectedLoss}`);
    }

    console.log('\n✅ SUCCESS! Finance workflow completed successfully.');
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
