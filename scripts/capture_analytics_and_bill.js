const puppeteer = require('puppeteer-core');
const http = require('http');
const path = require('path');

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
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
    }, res => {
      let body = '';
      res.on('data', c => body += c);
      res.on('end', () => resolve(JSON.parse(body)));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

(async () => {
  console.log('1. Logging in...');
  const loginRes = await postJson('http://localhost:5000/api/auth/login', {
    userNameOrEmail: 'Hemanth',
    password: 'Hemanth@123'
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
    localStorage.setItem('nmk_active_tab', 'analytics');
  }, loginRes.token, loginRes.user);

  await page.goto('http://localhost:3000', { waitUntil: 'load' });
  await delay(1400);

  // 1. Capture Advanced Analytics
  console.log('Capturing: 08_analytics_advanced.png');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08_analytics_advanced.png') });

  // 2. Switch to Custom Bill Generator tab
  console.log('Switching to Custom Bill tab...');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('.segmented-option'));
    const billBtn = btns.find(b => b.textContent && b.textContent.includes('Custom Bill'));
    if (billBtn) billBtn.click();
  });
  await delay(1200);

  // Click Generate Custom Statement to populate statement
  await page.evaluate(() => {
    const submit = document.querySelector('button[type="submit"]');
    if (submit) submit.click();
  });
  await delay(1600);

  console.log('Capturing: 08b_custom_bill_generator.png');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08b_custom_bill_generator.png') });

  console.log('✓ Analytics and Custom Bill screens captured successfully!');
  await browser.close();
})().catch(console.error);
