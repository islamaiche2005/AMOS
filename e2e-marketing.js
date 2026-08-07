const axios = require('axios');

const API_URL = 'http://localhost:4000/api/v1';

async function login() {
  const client = axios.create({
    baseURL: API_URL,
    withCredentials: true,
  });

  try {
    // 1. Get CSRF Token
    const csrfRes = await client.get('/auth/csrf');
    const csrfToken = csrfRes.data.data.csrfToken;
    const cookies = csrfRes.headers['set-cookie'];

    // 2. Login
    const loginRes = await client.post('/auth/login', {
      email: 'admin@amos.dz',
      password: 'ChangeMe123!'
    }, {
      headers: {
        'x-csrf-token': csrfToken,
        Cookie: cookies
      }
    });

    const authCookies = loginRes.headers['set-cookie'];
    const allCookies = [...(cookies || []), ...(authCookies || [])].join('; ');
    const tenantId = loginRes.data.data.user.memberships?.[0]?.tenantId || loginRes.data.data.user.tenantId || '';
    if (!tenantId) console.log(JSON.stringify(loginRes.data.data, null, 2));

    console.log('✅ Logged in successfully\n');

    return {
      client,
      cookies: allCookies,
      csrfToken,
      tenantId
    };
  } catch (e) {
    console.error('Login failed:', e.response?.data || e.message);
    process.exit(1);
  }
}

async function testMarketing() {
  const auth = await login();

  const getAnalytics = async (range, start, end) => {
    let url = `/marketing/analytics?range=${range}`;
    if (start) url += `&startDate=${start}`;
    if (end) url += `&endDate=${end}`;

    const t0 = Date.now();
    const res = await auth.client.get(url, {
      headers: { 
        Cookie: auth.cookies,
        'X-Tenant-Id': auth.tenantId
      }
    });
    const t1 = Date.now();
    
    const data = res.data?.data || res.data;
    if (!data || !data.kpis) {
      console.error('Received data:', JSON.stringify(data, null, 2));
      throw new Error('Invalid response structure');
    }
    
    console.log(`   ✅ Loaded in ${t1 - t0}ms`);
    console.log(`   Ad Spend: ${data.kpis.totalSpend} DZD`);
    console.log(`   Paid Revenue: ${data.kpis.paidRevenue} DZD`);
    console.log(`   Organic Revenue: ${data.kpis.organicRevenue} DZD`);
    console.log(`   ROAS: ${data.kpis.roas.toFixed(2)}x`);
    console.log(`   CPA: ${data.kpis.cpa.toFixed(2)} DZD`);
    console.log(`   CAC: ${data.kpis.cac.toFixed(2)} DZD`);
    console.log(`   Top Campaign: ${data.campaigns?.[0]?.name || 'N/A'}`);
    
    return { data, time: t1 - t0 };
  };

  try {
    const ranges = ['today', '7d', '30d', 'thisMonth', 'thisYear'];
    
    for (const r of ranges) {
      console.log(`\nTesting range: ${r} `);
      await getAnalytics(r);
    }
    
    console.log(`\nTesting range: custom (2026-01-01 to 2026-12-31)`);
    await getAnalytics('custom', '2026-01-01', '2026-12-31');

    console.log(`\nTesting cache hit for 30d...`);
    await getAnalytics('30d');

    console.log('\nTesting Pixel Management CRUD...');
    
    // Create Pixel
    const createRes = await auth.client.post('/marketing/pixels', {
      name: 'Test Meta Pixel',
      provider: 'meta',
      pixelId: '123456789',
      isActive: true
    }, {
      headers: {
        Cookie: auth.cookies,
        'X-Tenant-Id': auth.tenantId,
        'x-csrf-token': auth.csrfToken
      }
    });
    
    const newPixelId = createRes.data.data?.id || createRes.data?.id;
    if (!newPixelId) throw new Error('Pixel creation failed to return ID');
    console.log('   ✅ Pixel created');
    
    // Get Pixels
    const getRes = await auth.client.get('/marketing/pixels', {
      headers: { Cookie: auth.cookies, 'X-Tenant-Id': auth.tenantId }
    });
    
    const pixelsList = getRes.data.data || getRes.data;
    if (!Array.isArray(pixelsList) || pixelsList.length === 0) throw new Error('Failed to retrieve pixels');
    console.log(`   ✅ Pixels retrieved (found ${pixelsList.length})`);
    
    // Update Pixel
    await auth.client.patch(`/marketing/pixels/${newPixelId}`, {
      isActive: false
    }, {
      headers: {
        Cookie: auth.cookies,
        'X-Tenant-Id': auth.tenantId,
        'x-csrf-token': auth.csrfToken
      }
    });
    console.log('   ✅ Pixel updated');
    
    // Delete Pixel
    await auth.client.delete(`/marketing/pixels/${newPixelId}`, {
      headers: {
        Cookie: auth.cookies,
        'X-Tenant-Id': auth.tenantId,
        'x-csrf-token': auth.csrfToken
      }
    });
    console.log('   ✅ Pixel deleted');

    console.log('\n🎉 ALL MARKETING E2E TESTS PASSED!');
  } catch (err) {
    console.error('\n❌ FAILED:', err.response?.data || err.message || err);
    process.exit(1);
  }
}

testMarketing();
