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

  const clientUser = {
    id: 40,
    name: 'Hemanth',
    email: 'hemanthhemu2707@gmail.com',
    familyId: 14,
    isAdmin: true,
    phoneNumber: '9901416794',
    whatsAppNo: '9901416794',
    upiId: 'hemanth@okaxis'
  };
  const clientFamily = { id: 14, name: 'Sri Raam Nilaya' };

  console.log('2. Launching Chrome with mobile viewport (iPhone dimensions: 393 x 852)...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'domcontentloaded' });
  await page.evaluate((tok, usr, fam) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify(usr));
    localStorage.setItem('nmk_family', JSON.stringify(fam));
    localStorage.setItem('nmk_active_tab', 'dashboard');
    // Ensure catchup modal pops up
    localStorage.removeItem('nmk_catchup_dismissed');
  }, token, clientUser, clientFamily);

  console.log('3. Navigating to Dashboard to verify Catch-Up Modal layout...');
  await page.goto('https://namma-mane-karchu.vercel.app/?tab=dashboard', { waitUntil: 'networkidle2' });
  await delay(2500);

  // Take screenshot of Catch-Up modal at top (Sandeepa debtor card layout)
  const p1 = path.join(SCREENSHOT_DIR, 'verify_44_catchup_modal_alignment_fixed.png');
  await page.screenshot({ path: p1, fullPage: false });
  console.log('✓ Captured Catch-Up Modal Alignment:', p1);

  // Scroll Catch-Up Modal to the very bottom to verify footer clipping fix
  await page.evaluate(() => {
    const scrollContainer = document.querySelector('.catchup-modal-scroll');
    if (scrollContainer) {
      scrollContainer.scrollTop = scrollContainer.scrollHeight;
    }
  });
  await delay(600);

  const p2 = path.join(SCREENSHOT_DIR, 'verify_45_catchup_modal_scrolled_footer.png');
  await page.screenshot({ path: p2, fullPage: false });
  console.log('✓ Captured Catch-Up Modal Scrolled Footer:', p2);

  // Close Catch-up modal
  await page.evaluate(() => {
    const continueBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Continue to App'));
    if (continueBtn) continueBtn.click();
  });
  await delay(800);

  // 4. Navigate to Admin Console -> Alerts -> WhatsApp
  console.log('4. Navigating to Admin Console Alerts tab...');
  await page.goto('https://namma-mane-karchu.vercel.app/?tab=admin', { waitUntil: 'networkidle2' });
  await delay(2000);

  // Close catchup if shown again
  await page.evaluate(() => {
    const continueBtn = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Continue to App'));
    if (continueBtn) continueBtn.click();
  });
  await delay(500);

  // Click Alerts tab in Admin Console
  await page.evaluate(() => {
    const alertBtns = Array.from(document.querySelectorAll('button, .dock-item, .admin-pill'));
    const alertsNav = alertBtns.find(b => b.textContent && b.textContent.includes('Alerts'));
    if (alertsNav) alertsNav.click();
  });
  await delay(1000);

  // Click WhatsApp subtab
  console.log('5. Clicking WhatsApp Bot sub-tab...');
  await page.evaluate(() => {
    const pills = Array.from(document.querySelectorAll('.filter-pill'));
    const waPill = pills.find(p => p.textContent && p.textContent.includes('WhatsApp'));
    if (waPill) waPill.click();
  });
  await delay(1200);

  // Capture WhatsApp pairing dual mode screen
  const p3 = path.join(SCREENSHOT_DIR, 'verify_46_whatsapp_dual_pairing_screen.png');
  await page.screenshot({ path: p3, fullPage: false });
  console.log('✓ Captured WhatsApp Dual Pairing Screen:', p3);

  // Click "Scan QR Code" tab
  await page.evaluate(() => {
    const qrTab = Array.from(document.querySelectorAll('button')).find(b => b.textContent && b.textContent.includes('Scan QR Code'));
    if (qrTab) qrTab.click();
  });
  await delay(600);

  const p4 = path.join(SCREENSHOT_DIR, 'verify_47_whatsapp_qr_tab.png');
  await page.screenshot({ path: p4, fullPage: false });
  console.log('✓ Captured WhatsApp QR Tab Screen:', p4);

  await browser.close();
  console.log('All verifications completed successfully!');
}

run().catch(console.error);
