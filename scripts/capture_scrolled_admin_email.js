const puppeteer = require('puppeteer-core');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'F:/Personal/FamilyExpenseTracker/server/.env' });

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = 'C:\\Users\\hemantha.g\\.gemini\\antigravity\\brain\\a31d41f1-959e-42be-9582-c9580a5191ca\\screenshots';
const delay = ms => new Promise(r => setTimeout(r, ms));

async function run() {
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
    loginName: 'hemanth_hemanthhemu2707',
    email: 'hemanthhemu2707@gmail.com',
    phoneNumber: '7618725751',
    upiId: '7618725751@ybl',
    familyId: 14,
    isAdmin: true,
    isActive: true,
    approveStatus: 1
  };
  const clientFamily = { id: 14, name: 'Sri Raam Nilaya', billCycleStartDay: 10, monthlyBudget: 15000 };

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

  await page.goto('https://namma-mane-karchu.vercel.app/?tab=admin', { waitUntil: 'networkidle2' });
  await delay(2500);

  // Close catchup modal if opened
  await page.evaluate(() => {
    const closeBtn = document.querySelector('.catchup-modal-scroll button');
    if (closeBtn) closeBtn.click();
  });
  await delay(800);

  // Click Alerts
  await page.evaluate(() => {
    const alertBtns = Array.from(document.querySelectorAll('button, .dock-item, .admin-pill'));
    const alertsNav = alertBtns.find(b => b.textContent && b.textContent.includes('Alerts'));
    if (alertsNav) alertsNav.click();
  });
  await delay(1000);

  // Click Email SMTP
  await page.evaluate(() => {
    const pills = Array.from(document.querySelectorAll('.filter-pill'));
    const smtpPill = pills.find(p => p.textContent && p.textContent.includes('Email SMTP'));
    if (smtpPill) smtpPill.click();
  });
  await delay(1000);

  // Scroll down to the schedule & test email section
  await page.evaluate(() => {
    window.scrollTo({ top: 580, behavior: 'instant' });
  });
  await delay(800);

  const p1 = path.join(SCREENSHOT_DIR, 'verify_39_admin_email_schedule_and_test.png');
  await page.screenshot({ path: p1, fullPage: false });
  console.log('✓ Captured scrolled Email SMTP schedule:', p1);

  // Navigate to Profile view
  await page.goto('https://namma-mane-karchu.vercel.app/?tab=profile', { waitUntil: 'networkidle2' });
  await delay(2000);
  await page.evaluate(() => {
    window.scrollTo({ top: 380, behavior: 'instant' });
  });
  await delay(800);

  const p2 = path.join(SCREENSHOT_DIR, 'verify_40_profile_credentials_validation.png');
  await page.screenshot({ path: p2, fullPage: false });
  console.log('✓ Captured Profile Credentials validation:', p2);

  await browser.close();
}

run().catch(console.error);
