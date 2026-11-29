const puppeteer = require('puppeteer-core');
const path = require('path');
const http = require('http');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = path.join(__dirname, '..', 'screenshots');
const delay = ms => new Promise(r => setTimeout(r, ms));

function postJson(url, data) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(data);
    const u = new URL(url);
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, res => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve(JSON.parse(body)));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function run() {
  const loginRes = await postJson('http://localhost:5000/api/auth/login', {
    userNameOrEmail: 'Hemanth',
    password: 'Hemanth@123',
    roleType: 1
  });

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  await page.goto('http://localhost:3000', { waitUntil: 'load' });
  await page.evaluate((tok, usr) => {
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify(usr));
    localStorage.setItem('nmk_active_tab', 'dashboard');
  }, loginRes.token, loginRes.user);

  await page.goto('http://localhost:3000', { waitUntil: 'load' });
  await delay(1200);

  // Click FAB to open Add Expense
  await page.evaluate(() => {
    const fab = document.querySelector('.dock-fab');
    if (fab) fab.click();
  });
  await delay(800);

  // Dispatch React 18 synthetic input events
  await page.evaluate(() => {
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;

    const amountIn = document.querySelector('input[type="number"]');
    if (amountIn) {
      nativeSetter.call(amountIn, "350");
      amountIn.dispatchEvent(new Event('input', { bubbles: true }));
      amountIn.dispatchEvent(new Event('change', { bubbles: true }));
    }

    const nameIn = document.querySelector('input[placeholder*="Milk & Curd"]');
    if (nameIn) {
      nativeSetter.call(nameIn, "Weekly Fresh Groceries");
      nameIn.dispatchEvent(new Event('input', { bubbles: true }));
      nameIn.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Select category pill
    const pills = document.querySelectorAll('.filter-pill');
    if (pills.length > 0) pills[0].click();
  });
  await delay(500);

  // Submit form
  await page.evaluate(() => {
    const submitBtn = document.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.click();
  });

  // Capture PhonePe animated success modal
  await delay(600);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '19_phonepe_success_animation.png') });
  console.log('✓ Successfully captured 19_phonepe_success_animation.png');

  await browser.close();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
