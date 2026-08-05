const axios = require('axios');

async function run() {
  try {
    const api = axios.create({
      baseURL: 'http://127.0.0.1:4000/api/v1',
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json'
      }
    });

    console.log('1. Logging in...');
    let res = await api.post('/auth/login', {
      email: 'admin@amos.dz',
      password: 'ChangeMe123!'
    });
    api.defaults.headers.Cookie = res.headers['set-cookie'].join('; ');
    console.log('Login successful');

    const csrfRes = await api.get('/auth/csrf');
    const csrfToken = csrfRes.data.data ? csrfRes.data.data.csrfToken : csrfRes.data.csrfToken;
    if (csrfRes.headers['set-cookie']) {
      api.defaults.headers.Cookie += '; ' + csrfRes.headers['set-cookie'].join('; ');
    }
    api.defaults.headers['x-csrf-token'] = csrfToken;

    console.log('2. Fetching Inventory List...');
    res = await api.get('/inventory');
    const inventoryList = res.data.data.items || res.data.data.data || res.data.data;
    
    if (inventoryList.length === 0) {
      console.log('No inventory found. Creating a product to generate inventory...');
      res = await api.post('/products', {
        name: 'E2E Inventory Test Product',
        description: 'Test',
        sku: 'E2E-INV-123',
        price: 100
      });
      res = await api.get('/inventory');
    }

    const items = res.data.data.items || res.data.data.data || res.data.data;
    const item = items[0];
    console.log(`Using Inventory ID: ${item.id} (On Hand: ${item.onHand})`);

    console.log('3. Adjusting stock (+10)...');
    await api.post(`/inventory/${item.id}/adjust`, {
      quantityChange: 10,
      reason: 'FOUND'
    });

    console.log('4. Verifying +10 adjustment...');
    res = await api.get('/inventory');
    let updatedItem = (res.data.data.items || res.data.data.data || res.data.data).find(i => i.id === item.id);
    console.log(`New On Hand: ${updatedItem.onHand}`);
    if (updatedItem.onHand !== item.onHand + 10) {
      throw new Error('Stock +10 adjustment failed verification');
    }

    console.log('5. Adjusting stock (-3)...');
    await api.post(`/inventory/${item.id}/adjust`, {
      quantityChange: -3,
      reason: 'SHRINKAGE'
    });

    console.log('6. Verifying -3 adjustment...');
    res = await api.get('/inventory');
    updatedItem = (res.data.data.items || res.data.data.data || res.data.data).find(i => i.id === item.id);
    console.log(`New On Hand: ${updatedItem.onHand}`);
    if (updatedItem.onHand !== item.onHand + 7) {
      throw new Error('Stock -3 adjustment failed verification');
    }

    console.log('7. Fetching movement history...');
    res = await api.get(`/inventory/${item.id}/movements`);
    const movements = res.data.data.items || res.data.data.data || res.data.data;
    console.log(`Found ${movements.length} movements.`);
    const hasPlus10 = movements.find(m => m.quantity === 10);
    const hasMinus3 = movements.find(m => m.quantity === -3);

    if (!hasPlus10 || !hasMinus3) {
      throw new Error('Movement history is missing adjustments');
    }

    console.log('E2E TEST PASSED ✅');
  } catch (error) {
    console.error('Error in E2E test:', error.response?.data || error.message);
    process.exit(1);
  }
}

run();
