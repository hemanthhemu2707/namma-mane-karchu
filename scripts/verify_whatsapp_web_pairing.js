const puppeteer = require('puppeteer-core');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'F:/Personal/FamilyExpenseTracker/server/.env' });

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = 'C:\\Users\\hemantha.g\\.gemini\\antigravity\\brain\\a31d41f1-959e-42be-9582-c9580a5191ca\\screenshots';
const delay = ms => new Promise(r => setTimeout(r, ms));

async function run() {
  console.log('1. Signing JWT token for Hemanth (Admin)...');
  const token = jwt.sign({
    userId: 40,
    familyId: 14,
    isAdmin: true,
    name: 'Hemanth',
    email: 'hemanthhemu2707@gmail.com'
  }, process.env.JWT_SECRET || 'namma_mane_secret_key_jwt_2026', { expiresIn: '7d' });

  const clientUser = { id: 40, name: 'Hemanth', email: 'hemanthhemu2707@gmail.com', familyId: 14, isAdmin: true };
  const clientFamily = { id: 14, name: 'Sri Raam Nilaya' };

  console.log('2. Launching browser...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=500,920']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 440, height: 880, deviceScaleFactor: 2 });
  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'domcontentloaded' });

  await page.evaluate((tok, usr, fam) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify(usr));
    localStorage.setItem('nmk_family', JSON.stringify(fam));
    localStorage.setItem('nmk_active_tab', 'admin');
  }, token, clientUser, clientFamily);

  console.log('3. Navigating to Admin Console Alerts tab...');
  await page.goto('https://namma-mane-karchu.vercel.app/?tab=admin', { waitUntil: 'networkidle2' });
  await delay(2500);

  // Close catchup modal if opened
  await page.evaluate(() => {
    const closeBtn = document.querySelector('.catchup-modal-scroll button');
    if (closeBtn) closeBtn.click();
  });
  await delay(600);

  // Click Alerts
  await page.evaluate(() => {
    const alertBtns = Array.from(document.querySelectorAll('button, .dock-item, .admin-pill'));
    const alertsNav = alertBtns.find(b => b.textContent && b.textContent.includes('Alerts'));
    if (alertsNav) alertsNav.click();
  });
  await delay(1000);

  // Click WhatsApp subtab
  console.log('4. Clicking WhatsApp Bot sub-tab...');
  await page.evaluate(() => {
    const pills = Array.from(document.querySelectorAll('.filter-pill'));
    const waPill = pills.find(p => p.textContent && p.textContent.includes('WhatsApp'));
    if (waPill) waPill.click();
  });
  await delay(1200);

  // Click Generate Pairing QR Code
  console.log('5. Clicking Generate Pairing QR Code...');
  await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const qrBtn = btns.find(b => b.textContent && b.textContent.includes('Generate Pairing QR Code'));
    if (qrBtn) qrBtn.click();
  });
  await delay(6500);

  const p = path.join(SCREENSHOT_DIR, 'verify_43_whatsapp_qr_rendered_live.png');
  await page.screenshot({ path: p, fullPage: false });
  console.log('✓ Captured WhatsApp Pairing QR Code screen:', p);

  await browser.close();
  console.log('Done!');
}

run().catch(console.error);
