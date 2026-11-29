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
  page.on('console', msg => console.log('BROWSER LOG:', msg.text()));
  page.on('requestfailed', req => console.log('REQ FAILED:', req.url(), req.failure()));
  page.on('response', res => {
    if (res.url().includes('/expenses')) {
      console.log('RESPONSE:', res.status(), res.url());
    }
  });

  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  await page.goto('http://localhost:3000', { waitUntil: 'load' });
  await page.evaluate((tok, usr) => {
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify(usr));
    localStorage.setItem('nmk_active_tab', 'ledger');
  }, loginRes.token, loginRes.user);

  await page.goto('http://localhost:3000', { waitUntil: 'load' });
  await delay(1200);

  // Click first expense item
  await page.waitForSelector('.expense-list-item', { timeout: 5000 });
  await page.evaluate(() => {
    const item = document.querySelector('.expense-list-item');
    if (item) item.click();
  });
  await delay(700);

  // Click Edit Expense button
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const edit = btns.find(b => b.textContent && b.textContent.includes('Edit Expense'));
    if (edit) edit.click();
  });
  await delay(800);

  // Submit Edit form via requestSubmit
  console.log('Submitting form...');
  await page.evaluate(() => {
    const form = document.querySelector('form');
    if (form) {
      if (typeof form.requestSubmit === 'function') {
        form.requestSubmit();
      } else {
        const btn = form.querySelector('button[type="submit"]');
        if (btn) btn.click();
      }
    }
  });

  // Wait for request
  await delay(2500);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '19_phonepe_success_animation.png') });
  console.log('✓ Captured!');

  await browser.close();
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
