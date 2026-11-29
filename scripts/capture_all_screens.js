const puppeteer = require('puppeteer-core');
const fs = require('fs');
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
  console.log('1. Getting JWT Token via API...');
  const loginRes = await postJson('http://localhost:5000/api/auth/login', {
    userNameOrEmail: 'Hemanth',
    password: 'Hemanth@123'
  });

  if (!loginRes.token) {
    throw new Error('Login failed: ' + JSON.stringify(loginRes));
  }
  const token = loginRes.token;
  const user = loginRes.user;
  console.log('✓ Obtained token for user:', user.name);

  console.log('2. Launching Chrome...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  // iPhone 15 Pro resolution with high DPR
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  // 1. Auth Login Screen
  console.log('Capturing: 01_auth_login.png');
  await page.goto('http://localhost:3000', { waitUntil: 'load' });
  await delay(800);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01_auth_login.png') });

  // 2. Auth Register Screen
  console.log('Capturing: 02_auth_register.png');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const reg = btns.find(b => b.textContent && b.textContent.trim() === 'Register');
    if (reg) reg.click();
  });
  await delay(600);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_auth_register.png') });

  // 3. Inject Token to enter authenticated session
  console.log('Injecting session and loading Dashboard...');
  await page.evaluate((tok, usr) => {
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify(usr));
    localStorage.setItem('nmk_active_tab', 'dashboard');
  }, token, user);

  await page.goto('http://localhost:3000', { waitUntil: 'load' });
  await delay(1200);

  // 3. Dashboard Home Screen
  console.log('Capturing: 03_dashboard_home.png');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03_dashboard_home.png') });

  // 4. Quick Add Expense Modal
  console.log('Capturing: 04_quick_add_expense.png');
  await page.evaluate(() => {
    const fab = document.querySelector('.dock-fab');
    if (fab) fab.click();
  });
  await delay(700);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_quick_add_expense.png') });
  // Close modal
  await page.mouse.click(50, 50);
  await delay(500);

  // 5. Account Details Form
  console.log('Capturing: 05_account_details_form.png');
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label="Open Account Details"]');
    if (btn) btn.click();
  });
  await delay(700);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05_account_details_form.png') });
  // Close sheet
  await page.mouse.click(50, 50);
  await delay(500);

  // 6. Theme Selector & Obsidian Dark
  console.log('Capturing: 06_theme_selector.png');
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label="Change Theme"]');
    if (btn) btn.click();
  });
  await delay(700);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06_theme_selector.png') });

  // Select Obsidian Dark
  await page.evaluate(() => {
    const strongs = Array.from(document.querySelectorAll('strong'));
    const cred = strongs.find(s => s.textContent && s.textContent.includes('Obsidian Dark'));
    if (cred) cred.click();
  });
  await delay(800);
  console.log('Capturing: 07_dashboard_cred_dark.png');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07_dashboard_cred_dark.png') });

  // Switch back to Signature Purple
  await page.evaluate(() => {
    const btn = document.querySelector('button[aria-label="Change Theme"]');
    if (btn) btn.click();
  });
  await delay(500);
  await page.evaluate(() => {
    const strongs = Array.from(document.querySelectorAll('strong'));
    const phonepe = strongs.find(s => s.textContent && s.textContent.includes('Signature Purple'));
    if (phonepe) phonepe.click();
  });
  await delay(600);

  // 7. Analytics View
  console.log('Capturing: 08_analytics.png');
  await page.evaluate(() => {
    const slots = Array.from(document.querySelectorAll('.dock-slot'));
    const a = slots.find(s => s.textContent && s.textContent.includes('Analytics'));
    if (a) a.click();
  });
  await delay(900);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08_analytics.png') });

  // 8. Ledger View
  console.log('Capturing: 09_ledger.png');
  await page.evaluate(() => {
    const slots = Array.from(document.querySelectorAll('.dock-slot'));
    const l = slots.find(s => s.textContent && s.textContent.includes('Ledger'));
    if (l) l.click();
  });
  await delay(900);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09_ledger.png') });

  // 9. Ledger Filters Sheet
  console.log('Capturing: 10_ledger_filters.png');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const f = btns.find(b => b.textContent && b.textContent.includes('Filters'));
    if (f) f.click();
  });
  await delay(700);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10_ledger_filters.png') });
  await page.mouse.click(50, 50); // close
  await delay(500);

  // 10. Transaction Details Inspector
  console.log('Capturing: 11_transaction_details.png');
  await page.waitForSelector('.expense-list-item', { timeout: 5000 });
  await page.evaluate(() => {
    const item = document.querySelector('.expense-list-item');
    if (item) item.click();
  });
  await delay(700);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11_transaction_details.png') });

  // 11. Edit Expense Sheet
  console.log('Capturing: 12_edit_expense_sheet.png');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const edit = btns.find(b => b.textContent && b.textContent.includes('Edit Expense'));
    if (edit) edit.click();
  });
  await delay(800);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '12_edit_expense_sheet.png') });

  // Close edit sheet
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const cancel = btns.find(b => b.textContent && b.textContent.trim() === 'Cancel');
    if (cancel) cancel.click();
  });
  await delay(500);

  // 12. Delete Confirmation Bottom Sheet (pulsing alert)
  console.log('Capturing: 13_delete_confirm_sheet.png');
  await page.evaluate(() => {
    const item = document.querySelector('.expense-list-item');
    if (item) item.click();
  });
  await delay(600);
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const del = btns.find(b => b.textContent && b.textContent.trim() === 'Delete');
    if (del) del.click();
  });
  await delay(800);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '13_delete_confirm_sheet.png') });

  // Cancel delete
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const cancel = btns.find(b => b.textContent && b.textContent.trim() === 'Cancel');
    if (cancel) cancel.click();
  });
  await delay(500);

  // 13. Strictly Image-Format Share Modal
  console.log('Capturing: 14_receipt_image_share.png');
  await page.evaluate(() => {
    const item = document.querySelector('.expense-list-item');
    if (item) item.click();
  });
  await delay(600);
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const share = btns.find(b => b.textContent && b.textContent.includes('Share Receipt'));
    if (share) share.click();
  });
  await delay(900);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '14_receipt_image_share.png') });
  await page.mouse.click(50, 50);
  await delay(500);
  await page.mouse.click(50, 50);
  await delay(500);

  // 14. Settlements View
  console.log('Capturing: 15_settlements_summary.png');
  await page.evaluate(() => {
    const slots = Array.from(document.querySelectorAll('.dock-slot'));
    const s = slots.find(sl => sl.textContent && sl.textContent.includes('Settlements'));
    if (s) s.click();
  });
  await delay(900);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '15_settlements_summary.png') });

  // 15. Pay via UPI QR Modal
  console.log('Capturing: 16_upi_qr_modal.png');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const upi = btns.find(b => b.textContent && b.textContent.includes('Pay via UPI QR'));
    if (upi) upi.click();
  });
  await delay(800);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '16_upi_qr_modal.png') });
  await page.mouse.click(50, 50);
  await delay(500);

  // 16. Home Vault View
  console.log('Capturing: 17_home_vault.png');
  await page.evaluate(() => {
    const vault = document.querySelector('button[aria-label="Home Vault"]');
    if (vault) vault.click();
  });
  await delay(900);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '17_home_vault.png') });

  // 17. Admin Console View
  console.log('Capturing: 18_admin_console.png');
  await page.evaluate(() => {
    const admin = document.querySelector('button[aria-label="Admin Console"]');
    if (admin) admin.click();
  });
  await delay(900);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '18_admin_console.png') });

  // 18. Quick Add Expense and PhonePe Success Animation
  console.log('Capturing PhonePe Success Animation via Quick Add...');
  await page.evaluate(() => {
    const fab = document.querySelector('.dock-fab');
    if (fab) fab.click();
  });
  await delay(800);

  await page.evaluate(() => {
    function setReactValue(element, val) {
      const proto = Object.getPrototypeOf(element);
      const set = Object.getOwnPropertyDescriptor(proto, 'value').set;
      set.call(element, val);
      element.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const amountIn = document.querySelector('input[type="number"]');
    if (amountIn) setReactValue(amountIn, '160');

    const nameIn = document.querySelector('input[placeholder*="Weekly Groceries"]');
    if (nameIn) setReactValue(nameIn, 'Organic Fresh Milk & Eggs');
  });
  await delay(500);

  // Submit Quick Add Form
  await page.evaluate(() => {
    const form = document.querySelector('form');
    if (form) form.requestSubmit();
  });
  await delay(900);

  console.log('Capturing: 19_phonepe_success_animation.png');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '19_phonepe_success_animation.png') });
  await delay(3600); // let it auto-dismiss

  console.log('🎉 ALL SCREENSHOTS SUCCESSFULLY CAPTURED!');
  await browser.close();
}

run().catch(err => {
  console.error('Run error:', err);
  process.exit(1);
});
