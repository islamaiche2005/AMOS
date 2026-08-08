const axios = require('axios');
const assert = require('assert');

const API_URL = 'http://localhost:4000/api/v1';

async function runSettingsE2E() {
  console.log('--- Starting Settings E2E Tests ---');
  
  const client = axios.create({
    baseURL: API_URL,
    withCredentials: true,
    headers: {
      'Content-Type': 'application/json',
    },
    validateStatus: () => true, // Don't throw on error status codes
  });

  // 1. Login to get CSRF token and Cookie
  let csrfToken = '';
  try {
    const csrfRes = await client.get('/auth/csrf');
    assert(csrfRes.status === 200, 'Failed to fetch CSRF token');
    csrfToken = csrfRes.data.csrfToken || csrfRes.data.data?.csrfToken;
    const cookieHeader = csrfRes.headers['set-cookie'];
    if (cookieHeader) {
      client.defaults.headers.Cookie = cookieHeader.join('; ');
    }
  } catch (err) {
    console.error('Failed to get CSRF', err.message);
    process.exit(1);
  }

  client.defaults.headers['x-csrf-token'] = csrfToken;

  try {
    // Login
    const loginRes = await client.post('/auth/login', {
      email: 'admin@amos.dz',
      password: 'ChangeMe123!',
    });
    
    assert(loginRes.status === 201 || loginRes.status === 200, 'Login failed');
    console.log('✅ Login successful');

    const authCookies = loginRes.headers['set-cookie'];
    if (authCookies) {
       client.defaults.headers.Cookie = (client.defaults.headers.Cookie ? client.defaults.headers.Cookie + '; ' : '') + authCookies.join('; ');
    }
    
    // Extract tenantId
    const tenantId = loginRes.data.data?.tenant?.id || loginRes.data.data?.user?.memberships?.[0]?.tenantId || loginRes.data.data?.user?.tenantId || '';
    if (!tenantId) {
      console.log('User data:', JSON.stringify(loginRes.data, null, 2));
      throw new Error('Could not find tenantId in login response');
    }
    client.defaults.headers['X-Tenant-Id'] = tenantId;
    
    // We need to fetch the CSRF token AGAIN because login changes the session and generates a new CSRF token
    const newCsrfRes = await client.get('/auth/csrf');
    assert(newCsrfRes.status === 200, 'Failed to fetch new CSRF token after login');
    client.defaults.headers['x-csrf-token'] = newCsrfRes.data.csrfToken || newCsrfRes.data.data?.csrfToken;

    // Fetch stores
    const storesRes = await client.get('/stores');
    console.log('Stores API response:', JSON.stringify(storesRes.data, null, 2));
    assert(storesRes.status === 200, 'Failed to fetch stores');
    const stores = storesRes.data.data?.items || storesRes.data?.items || [];
    assert(stores.length > 0, 'No stores found');
    const storeId = stores[0].id;

    // 2. GET /settings
    console.log('\nTesting GET /settings...');
    let settingsRes = await client.get(`/settings?storeId=${storeId}`);
    assert(settingsRes.status === 200, `Expected 200 GET settings, got ${settingsRes.status}`);
    
    let settings = settingsRes.data.data || settingsRes.data;
    console.log('Settings API response:', JSON.stringify(settings, null, 2));
    assert(settings.general !== undefined, 'general settings missing');
    assert(settings.store !== undefined, 'store settings missing');
    assert(settings.orders !== undefined, 'orders settings missing');
    assert(settings.shipping !== undefined, 'shipping settings missing');
    assert(settings.notifications !== undefined, 'notifications settings missing');
    console.log('✅ GET /settings successful');

    // 3. PATCH /settings/general
    console.log('\nTesting PATCH /settings/general...');
    const generalRes = await client.patch('/settings/general', {
      companyName: 'E2E Company Name',
      currency: 'EUR'
    });
    assert(generalRes.status === 200, `Expected 200 PATCH general, got ${generalRes.status}`);
    console.log('✅ PATCH /settings/general successful');

    // 4. PATCH /settings/orders
    console.log('\nTesting PATCH /settings/orders...');
    const orderRes = await client.patch(`/settings/orders?storeId=${storeId}`, {
      orderNumberPrefix: 'E2E-'
    });
    assert(orderRes.status === 200, `Expected 200 PATCH orders, got ${orderRes.status}`);
    console.log('✅ PATCH /settings/orders successful');

    // 5. Verify the updates persisted correctly and JSON merged
    console.log('\nTesting Merged Results...');
    settingsRes = await client.get(`/settings?storeId=${storeId}`);
    settings = settingsRes.data.data || settingsRes.data;
    assert(settings.general.currency === 'EUR', `General currency not updated, got ${settings.general.currency}`);
    assert(settings.general.companyName === 'E2E Company Name', `Company name not updated, got ${settings.general.companyName}`);
    assert(settings.orders.orderNumberPrefix === 'E2E-', `Order prefix not updated, got ${settings.orders.orderNumberPrefix}`);
    // Check if defaults remained intact
    assert(settings.orders.defaultOrderStatus !== undefined, 'Previous JSON settings were destroyed during patch');
    console.log('✅ Settings merged and persisted successfully!');
    
    console.log('\n🎉 All Settings E2E Tests Passed!');
  } catch (err) {
    console.error('❌ E2E Test Failed:', err.message);
    if (err.response) {
      console.error(err.response.data);
    }
    process.exit(1);
  }
}

runSettingsE2E();
