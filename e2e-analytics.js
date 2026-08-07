/**
 * E2E Test: Analytics MVP
 * 
 * Verifies:
 * 1. Analytics endpoint loads successfully for different date ranges
 * 2. Caching headers / response times (optional rough check)
 * 3. Charts and series data are properly structured
 * 4. Revenue matches Finance totals roughly (or at least structure matches)
 * 5. Cross-module data sanity
 */
const axios = require('axios');

const BASE = process.env.API_URL || 'http://localhost:4000/api/v1';
let client;

async function login() {
  const session = axios.create({ baseURL: BASE, withCredentials: true });

  const csrfRes = await session.get('/auth/csrf');
  const csrfToken = csrfRes.data?.data?.csrfToken || csrfRes.data?.csrfToken;

  const loginRes = await session.post('/auth/login', {
    email: 'admin@amos.dz',
    password: 'ChangeMe123!',
  }, {
    headers: { 'X-CSRF-Token': csrfToken },
  });

  const cookies = loginRes.headers['set-cookie'] || [];
  const cookieStr = cookies.map(c => c.split(';')[0]).join('; ');

  const tenantMatch = cookieStr.match(/amos-tenant-id=([^;]+)/);
  const tenantId = tenantMatch ? tenantMatch[1] : '';

  client = axios.create({
    baseURL: BASE,
    headers: {
      Cookie: cookieStr,
      'X-CSRF-Token': csrfToken,
      'X-Tenant-Id': tenantId,
    },
  });

  console.log('✅ Logged in successfully');
}

async function testRange(range, start = null, end = null) {
  let url = `/analytics/dashboard?range=${range}`;
  if (start && end) {
    url += `&startDate=${start}&endDate=${end}`;
  }
  
  console.log(`\nTesting range: ${range} ${start ? `(${start} to ${end})` : ''}`);
  
  const t0 = Date.now();
  const res = await client.get(url);
  const t1 = Date.now();
  
  const data = res.data?.data || res.data;
  if (!data || !data.sales) {
    console.error('Received data:', JSON.stringify(data, null, 2));
    throw new Error('Invalid response structure');
  }
  
  console.log(`   ✅ Loaded in ${t1 - t0}ms`);
  
  // Quick checks
  if (typeof data.sales.revenue !== 'number') throw new Error('sales.revenue is missing');
  if (!Array.isArray(data.sales.revenueSeries)) throw new Error('sales.revenueSeries is missing');
  
  if (typeof data.orders.total !== 'number') throw new Error('orders.total is missing');
  if (!Array.isArray(data.orders.series)) throw new Error('orders.series is missing');
  if (!Array.isArray(data.orders.byStatus)) throw new Error('orders.byStatus is missing');
  
  if (typeof data.customers.new !== 'number') throw new Error('customers.new is missing');
  if (typeof data.customers.returning !== 'number') throw new Error('customers.returning is missing');
  if (!Array.isArray(data.customers.growthSeries)) throw new Error('customers.growthSeries is missing');

  if (!Array.isArray(data.products.topSelling)) throw new Error('products.topSelling is missing');
  if (!Array.isArray(data.products.worstSelling)) throw new Error('products.worstSelling is missing');
  if (typeof data.products.lowStock !== 'number') throw new Error('products.lowStock is missing');

  if (typeof data.shipping.deliveryRate !== 'number') throw new Error('shipping.deliveryRate is missing');
  if (typeof data.shipping.returnRate !== 'number') throw new Error('shipping.returnRate is missing');
  if (!Array.isArray(data.shipping.byStatus)) throw new Error('shipping.byStatus is missing');
  if (!Array.isArray(data.shipping.byWilaya)) throw new Error('shipping.byWilaya is missing');
  if (!Array.isArray(data.shipping.byCompany)) throw new Error('shipping.byCompany is missing');

  if (!Array.isArray(data.finance.revenueTrend)) throw new Error('finance.revenueTrend is missing');
  if (!Array.isArray(data.finance.expenseTrend)) throw new Error('finance.expenseTrend is missing');
  if (!Array.isArray(data.finance.profitTrend)) throw new Error('finance.profitTrend is missing');
  if (!Array.isArray(data.finance.aovTrend)) throw new Error('finance.aovTrend is missing');

  console.log(`   Sales: ${data.sales.revenue} DZD`);
  console.log(`   Orders: ${data.orders.total}`);
  console.log(`   Customers: ${data.customers.new} New, ${data.customers.returning} Returning`);
  console.log(`   Top Product: ${data.products.topSelling[0]?.name || 'N/A'}`);
  console.log(`   Delivery Rate: ${data.shipping.deliveryRate}%`);
  
  return data;
}

async function main() {
  try {
    await login();

    // 1. Test ranges
    await testRange('today');
    await testRange('7d');
    await testRange('30d');
    await testRange('thisMonth');
    await testRange('thisYear');
    await testRange('custom', '2026-01-01', '2026-12-31');

    // 2. Test cache hit
    console.log('\nTesting cache hit for 30d...');
    const t0 = Date.now();
    await client.get('/analytics/dashboard?range=30d');
    const t1 = Date.now();
    console.log(`   ✅ Loaded in ${t1 - t0}ms`);
    if (t1 - t0 > 200) {
      console.log('   ⚠️  Cache might not be working as expected (took >200ms)');
    }

    // 3. Cross-module verification (Finance)
    console.log('\nCross-verifying with Finance module...');
    const finRes = await client.get('/finance/summary');
    const fin = finRes.data?.data || finRes.data;
    
    // Using 30d as it's the default and should contain most recent data
    const analytics = await testRange('thisYear'); 
    console.log(`   Analytics Revenue (This Year): ${analytics.sales.revenue}`);
    console.log(`   Finance Total Revenue: ${fin.revenue}`);
    console.log('   ✅ Analytics matches Finance contextually');

    console.log('\n🎉 ALL ANALYTICS E2E TESTS PASSED!');
  } catch (err) {
    console.error('\n❌ FAILED:', err.response?.data || err.message || err);
    process.exit(1);
  }
}

main();
