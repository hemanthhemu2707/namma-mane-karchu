const puppeteer = require('puppeteer-core');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'server/.env' });

async function run() {
  const token = jwt.sign(
    { userId: 40, email: 'hemanthhemu2707@gmail.com', familyId: 14, isAdmin: true },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  page.on('console', msg => console.log('PAGE LOG:', msg.text()));
  page.on('pageerror', err => console.error('PAGE ERROR:', err));
  page.on('request', req => {
    if (req.url().includes('/api/')) console.log('--> API REQ:', req.method(), req.url());
  });
  page.on('response', res => {
    if (res.url().includes('/api/')) console.log('<-- API RES:', res.status(), res.url());
  });
  page.on('requestfailed', req => {
    if (req.url().includes('/api/')) console.error('XXX API FAIL:', req.url(), req.failure());
  });

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'domcontentloaded' });

  await page.evaluate((tok) => {
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify({
      id: 40,
      name: 'Hemanth',
      email: 'hemanthhemu2707@gmail.com',
      familyId: 14,
      isAdmin: true,
      upiId: '7618725751@ybl'
    }));
    localStorage.setItem('nmk_family', JSON.stringify({
      famId: 14,
      famName: 'Sri Raam Nilaya',
      billCycleStartDay: 10
    }));
    localStorage.setItem('nmk_active_tab', 'settlements');
  }, token);

  console.log('Reloading on settlements tab directly...');
  await page.reload({ waitUntil: 'networkidle2' });

  await new Promise(r => setTimeout(r, 4000));

  const textContent = await page.evaluate(() => document.body.innerText);
  console.log('Page text sample:\n', textContent.substring(0, 400));

  const path = require('path');
  const ARTIFACT_DIR = path.join(
    process.env.USERPROFILE || 'C:\\Users\\hemantha.g',
    '.gemini\\antigravity\\brain\\a31d41f1-959e-42be-9582-c9580a5191ca'
  );
  await page.screenshot({
    path: path.join(ARTIFACT_DIR, 'screenshots', 'verify_18_fast_settlements.png'),
    fullPage: false
  });
  console.log('Saved verify_18_fast_settlements.png successfully!');

  await browser.close();
}

run().catch(console.error);
