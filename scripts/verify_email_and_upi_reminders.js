const puppeteer = require('puppeteer-core');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'F:/Personal/FamilyExpenseTracker/server/.env' });

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = 'C:\\Users\\hemantha.g\\.gemini\\antigravity\\brain\\a31d41f1-959e-42be-9582-c9580a5191ca\\screenshots';

const delay = ms => new Promise(r => setTimeout(r, ms));

async function run() {
  console.log('1. Generating signed JWT Token for Hemanth (Admin, Family 14)...');
  const userPayload = {
    userId: 40,
    familyId: 14,
    isAdmin: true,
    name: 'Hemanth',
    email: 'hemanthhemu2707@gmail.com'
  };

  const token = jwt.sign(userPayload, process.env.JWT_SECRET || 'namma_mane_secret_key_jwt_2026', { expiresIn: '7d' });
  const clientUser = {
    id: 40,
    name: 'Hemanth',
    loginName: 'hemanth_hemanthhemu2707',
    email: 'hemanthhemu2707@gmail.com',
    phoneNumber: '7618725751',
    upiId: '7618725751@ybl',
    familyId: 14,
    isAdmin: true,
    isActive: true,
    approveStatus: 1
  };
  const clientFamily = {
    id: 14,
    name: 'Sri Raam Nilaya',
    billCycleStartDay: 10,
    monthlyBudget: 15000
  };

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=500,920']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 440, height: 880, deviceScaleFactor: 2 });

  console.log('2. Navigating to live app...');
  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'domcontentloaded' });

  // Set auth credentials
  await page.evaluate((tok, usr, fam) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify(usr));
    localStorage.setItem('nmk_family', JSON.stringify(fam));
    localStorage.setItem('nmk_active_tab', 'admin');
  }, token, clientUser, clientFamily);

  // Navigate directly to Admin view
  console.log('3. Opening Admin Console...');
  await page.goto('https://namma-mane-karchu.vercel.app/?tab=admin', { waitUntil: 'networkidle2' });
  await delay(3000);

  // Close recent activity catchup modal if opened
  await page.evaluate(() => {
    const closeBtn = document.querySelector('.catchup-modal-scroll button[aria-label="Close"]');
    if (closeBtn) closeBtn.click();
  });
  await delay(1000);

  // Switch to Alerts tab in Admin Console
  await page.evaluate(() => {
    const alertBtns = Array.from(document.querySelectorAll('button, .dock-item, .admin-pill'));
    const alertsNav = alertBtns.find(b => b.textContent && b.textContent.includes('Alerts'));
    if (alertsNav) alertsNav.click();
  });
  await delay(1200);

  // Switch to Email SMTP sub-tab
  await page.evaluate(() => {
    const pills = Array.from(document.querySelectorAll('.filter-pill'));
    const smtpPill = pills.find(p => p.textContent && p.textContent.includes('Email SMTP'));
    if (smtpPill) smtpPill.click();
  });
  await delay(1200);

  // Capture Admin Email & Schedule settings screenshot
  const adminScreenshotPath = path.join(SCREENSHOT_DIR, 'verify_35_admin_email_smtp_schedule.png');
  await page.screenshot({ path: adminScreenshotPath, fullPage: false });
  console.log('✓ Captured Admin Email SMTP & Schedule:', adminScreenshotPath);

  // Navigate to Settlements View
  console.log('4. Navigating to Settlements View (?tab=settlements)...');
  await page.goto('https://namma-mane-karchu.vercel.app/?tab=settlements', { waitUntil: 'networkidle2' });
  await delay(2500);

  const settlementsScreenshotPath = path.join(SCREENSHOT_DIR, 'verify_36_settlements_view_upi_check.png');
  await page.screenshot({ path: settlementsScreenshotPath, fullPage: false });
  console.log('✓ Captured Settlements View:', settlementsScreenshotPath);

  // Now simulate a roommate who has missing UPI (e.g. Sandeepa or Manohara)
  console.log('5. Logging in as Sandeepa (missing UPI) to verify Catch-Up & UPI warning banner...');
  const sandeepaUser = {
    id: 41,
    name: 'Sandeepa',
    loginName: 'sandeepa_sandeepahr34',
    email: 'sandeepahr34@gmail.com',
    phoneNumber: '8970791860',
    upiId: 'NA',
    familyId: 14,
    isAdmin: false,
    isActive: true,
    approveStatus: 1
  };
  const sandeepaToken = jwt.sign({
    userId: 41,
    familyId: 14,
    isAdmin: false,
    name: 'Sandeepa',
    email: 'sandeepahr34@gmail.com'
  }, process.env.JWT_SECRET || 'namma_mane_secret_key_jwt_2026', { expiresIn: '7d' });

  await page.evaluate((tok, usr, fam) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify(usr));
    localStorage.setItem('nmk_family', JSON.stringify(fam));
    localStorage.setItem('nmk_active_tab', 'dashboard');
  }, sandeepaToken, sandeepaUser, clientFamily);

  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'networkidle2' });
  await delay(3000);

  // Open Recent Activity Catch-Up Modal if not auto opened
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('nmk-open-recent-activity'));
  });
  await delay(1500);

  const catchupWarningScreenshotPath = path.join(SCREENSHOT_DIR, 'verify_37_catchup_missing_upi_reminder.png');
  await page.screenshot({ path: catchupWarningScreenshotPath, fullPage: false });
  console.log('✓ Captured Catch-Up Missing UPI Banner:', catchupWarningScreenshotPath);

  // Check Settlements View for Sandeepa (should show Missing UPI Alert Banner)
  await page.evaluate(() => {
    const closeBtn = document.querySelector('.catchup-modal-scroll button[aria-label="Close"]');
    if (closeBtn) closeBtn.click();
  });
  await delay(1000);

  await page.goto('https://namma-mane-karchu.vercel.app/?tab=settlements', { waitUntil: 'networkidle2' });
  await delay(2500);

  const sandeepaSettlementsPath = path.join(SCREENSHOT_DIR, 'verify_38_sandeepa_settlements_upi_alert.png');
  await page.screenshot({ path: sandeepaSettlementsPath, fullPage: false });
  console.log('✓ Captured Sandeepa Settlements UPI Alert:', sandeepaSettlementsPath);

  await browser.close();
  console.log('🎉 Verification run complete!');
}

run().catch(err => {
  console.error('Verification failed:', err);
  process.exit(1);
});
