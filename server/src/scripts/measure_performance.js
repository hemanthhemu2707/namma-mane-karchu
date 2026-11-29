const https = require('https');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'server/.env' });

async function timedFetch(url, options = {}) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        const duration = Date.now() - start;
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, duration, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, duration, raw: data.substring(0, 200) });
        }
      });
    });
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

async function run() {
  console.log('--- Testing Live API Performance on https://namma-mane-karchu.vercel.app ---');

  const token = jwt.sign(
    { userId: 40, email: 'hemanthhemu2707@gmail.com', familyId: 14, isAdmin: true },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
  console.log('Authorized as User 40 (Hemanth, Sri Raam Nilaya)');

  const authHeaders = {
    'Authorization': `Bearer ${token}`
  };

  // 2. Measure Dashboard Metrics (First Call - DB execution)
  const metrics1 = await timedFetch('https://namma-mane-karchu.vercel.app/api/expenses/metrics', {
    headers: authHeaders
  });
  console.log(`Dashboard Metrics (Run 1 - Parallelized DB Query): Status ${metrics1.status} | Latency: ${metrics1.duration}ms | Success: ${metrics1.data?.success}`);

  // 3. Measure Dashboard Metrics (Second Call - Server In-Memory Cache)
  const metrics2 = await timedFetch('https://namma-mane-karchu.vercel.app/api/expenses/metrics', {
    headers: authHeaders
  });
  console.log(`Dashboard Metrics (Run 2 - In-Memory Cache): Status ${metrics2.status} | Latency: ${metrics2.duration}ms | Success: ${metrics2.data?.success}`);

  // 4. Measure Settlement Report (Run 1 - Parallelized DB Query)
  const report1 = await timedFetch('https://namma-mane-karchu.vercel.app/api/settlements/report', {
    headers: authHeaders
  });
  console.log(`Settlement Report (Run 1 - Parallelized DB Query): Status ${report1.status} | Latency: ${report1.duration}ms | Success: ${report1.data?.success}`);

  // 5. Measure Settlement Report (Run 2 - In-Memory Cache)
  const report2 = await timedFetch('https://namma-mane-karchu.vercel.app/api/settlements/report', {
    headers: authHeaders
  });
  console.log(`Settlement Report (Run 2 - In-Memory Cache): Status ${report2.status} | Latency: ${report2.duration}ms | Success: ${report2.data?.success}`);

  // 6. Measure Household Info (Utilities)
  const info = await timedFetch('https://namma-mane-karchu.vercel.app/api/household-info?activeOnly=true', {
    headers: authHeaders
  });
  console.log(`Household Info: Status ${info.status} | Latency: ${info.duration}ms | Success: ${info.data?.success}`);

  // 7. Measure Grocery List (Pantry)
  const grocery = await timedFetch('https://namma-mane-karchu.vercel.app/api/grocery', {
    headers: authHeaders
  });
  console.log(`Grocery / Pantry: Status ${grocery.status} | Latency: ${grocery.duration}ms | Items Count: ${grocery.data?.items?.length}`);

  console.log('\n--- Performance Test Completed ---');
}

run().catch(console.error);
