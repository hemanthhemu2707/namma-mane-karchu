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
    localStorage.setItem('nmk_active_tab', 'dashboard');
  }, loginRes.token, loginRes.user);

  await page.goto('http://localhost:3000', { waitUntil: 'load' });
  await delay(1200);

  // Open Quick Add Modal
  await page.evaluate(() => {
    const fab = document.querySelector('.dock-fab');
    if (fab) fab.click();
  });
  await delay(800);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_quick_add_expense.png') });
  console.log('✓ Captured: 04_quick_add_expense.png');

  // Click on the Reachable Category trigger to open the bottom sheet picker
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const catBtn = btns.find(b => b.textContent && (b.textContent.includes('Curd') || b.textContent.includes('Select expense category') || b.textContent.includes('Groceries')));
    if (catBtn) catBtn.click();
  });
  await delay(800);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04b_reachable_category_dropdown.png') });
  console.log('✓ Captured: 04b_reachable_category_dropdown.png');

  await browser.close();
})().catch(console.error);
