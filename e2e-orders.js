const axios = require('axios');

async function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  try {
    const api = axios.create({
      baseURL: 'http://127.0.0.1:4000/api/v1',
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('--- Orders API E2E Test ---');

    // 1. Register/Login
    console.log('1. Logging in...');
    let res = await api.post('/auth/login', {
      email: 'admin@amos.dz',
      password: 'ChangeMe123!'
    });
    api.defaults.headers.Cookie = res.headers['set-cookie'].join('; ');
    console.log('   Login successful');

    const csrfRes = await api.get('/auth/csrf');
    const csrfToken = csrfRes.data.data ? csrfRes.data.data.csrfToken : csrfRes.data.csrfToken;
    if (csrfRes.headers['set-cookie']) {
      api.defaults.headers.Cookie += '; ' + csrfRes.headers['set-cookie'].join('; ');
    }
    api.defaults.headers['x-csrf-token'] = csrfToken;

    // 2. Create Category
    console.log('\n2. Creating Category...');
    const catRes = await api.post(`/categories`, {
      name: 'Electronics ' + Date.now(),
      slug: 'electronics-' + Date.now(),
      description: 'Test Category'
    });
    let categoryId = catRes.data.data ? catRes.data.data.id : catRes.data.id;
    console.log('   Category Created:', categoryId);

    // 3. Create Product
    console.log('\n3. Creating Product...');
    const prodRes = await api.post(`/products`, {
      name: 'Test Smartphone ' + Date.now(),
      slug: 'smartphone-' + Date.now(),
      description: 'A test smartphone',
      price: 50000,
      status: 'ACTIVE',
      sku: 'PHONE-BLK-' + Date.now(),
      barcode: '1234567890123' + Date.now()
    });
    const prodData = prodRes.data.data || prodRes.data;
    const productId = prodData.id;
    
    // Fetch variants to get the default variant ID
    const varsRes = await api.get(`/products/${productId}/variants`);
    const variantsList = varsRes.data.data || varsRes.data;
    const variantId = variantsList[0].id;
    console.log('   Product Created:', productId);
    console.log('   Variant Created:', variantId);

    // 4. Add Inventory
    console.log('\n4. Adjusting Inventory to 10...');
    const invSearchRes = await api.get(`/inventory?productVariantId=${variantId}`);
    const invSearchData = invSearchRes.data.data || invSearchRes.data;
    const inventoryId = invSearchData.items ? invSearchData.items[0].id : invSearchData[0].id;

    const invAdjustRes = await api.post(`/inventory/${inventoryId}/adjust`, {
      quantityChange: 10,
      reason: 'FOUND'
    });
    console.log('   Inventory Adjusted.');

    // 5. Check Inventory before order
    const invCheck1 = await api.get(`/inventory/${inventoryId}`);
    const invData1 = invCheck1.data.data || invCheck1.data;
    console.log(`   Inventory Before Order - Available: ${invData1.available}, Reserved: ${invData1.reserved}`);

    // 6. Create Order
    console.log('\n6. Creating Order (PENDING)...');
    let storeId = '';
    try {
      const storeRes = await api.get(`/stores`);
      const storeData = storeRes.data.data || storeRes.data;
      if (storeData.items && storeData.items.length > 0) {
        storeId = storeData.items[0].id;
      } else {
        const createStore = await api.post(`/stores`, { name: 'Default Store', slug: 'default-' + Date.now(), status: 'ACTIVE' });
        const cStoreData = createStore.data.data || createStore.data;
        storeId = cStoreData.id;
      }
    } catch(err) {
      console.log('Stores failed, bypassing store check if optional');
    }

    const orderRes = await api.post(`/orders`, {
      storeId,
      customerName: 'John Doe',
      customerPhone: '+213555555555',
      shippingCost: 500,
      items: [
        {
          productId,
          productVariantId: variantId,
          quantity: 2
        }
      ]
    });
    
    const orderData = orderRes.data.data || orderRes.data;
    const orderId = orderData.id;
    const orderNumber = orderData.orderNumber;
    console.log('   Order Created:', orderNumber, 'Status:', orderData.status);

    // 7. Check Inventory after order creation (PENDING)
    const invCheck2 = await api.get(`/inventory/${inventoryId}`);
    const invData2 = invCheck2.data.data || invCheck2.data;
    console.log(`   Inventory (PENDING) - Available: ${invData2.available}, Reserved: ${invData2.reserved}`);
    if (invData2.available !== 10) throw new Error('Available stock should still be 10 for PENDING order!');

    // 8. Confirm Order
    console.log('\n8. Confirming Order...');
    const confirmRes = await api.patch(`/orders/${orderId}/status`, { status: 'CONFIRMED' });
    console.log('   Order Confirmed.');

    // 9. Check Inventory after confirmation
    const invCheck3 = await api.get(`/inventory/${inventoryId}`);
    const invData3 = invCheck3.data.data || invCheck3.data;
    console.log(`   Inventory (CONFIRMED) - Available: ${invData3.available}, Reserved: ${invData3.reserved}`);
    if (invData3.available !== 8 || invData3.reserved !== 2) throw new Error('Stock should be reserved now! Got available ' + invData3.available + ' reserved ' + invData3.reserved);

    // 10. Fetch Order details
    console.log('\n10. Fetching Order Details...');
    const orderDetailsRes = await api.get(`/orders/${orderId}`);
    const orderDetails = orderDetailsRes.data.data || orderDetailsRes.data;
    console.log('    Order Status:', orderDetails.status);
    console.log('    Customer Name from Address:', orderDetails.address?.customerName || orderDetails.customer?.name);

    // 11. Cancel Order
    console.log('\n11. Cancelling Order...');
    const cancelRes = await api.patch(`/orders/${orderId}/status`, { status: 'CANCELLED' });
    console.log('    Order Cancelled.');

    // 12. Check Inventory after cancellation
    const invCheck4 = await api.get(`/inventory/${inventoryId}`);
    const invData4 = invCheck4.data.data || invCheck4.data;
    console.log(`   Inventory (CANCELLED) - Available: ${invData4.available}, Reserved: ${invData4.reserved}`);
    if (invData4.available !== 10 || invData4.reserved !== 0) throw new Error('Stock should be released!');

    console.log('\n✅ ALL E2E TESTS PASSED SUCCESSFULLY');

  } catch (error) {
    if (error.response) {
      console.error('\n❌ E2E TEST FAILED:', error.response.status, error.response.data);
    } else {
      console.error('\n❌ E2E TEST FAILED:', error);
    }
  }
}

run();
