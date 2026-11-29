const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'server/.env' });

const ARTIFACT_DIR = path.join(
  process.env.USERPROFILE || 'C:\\Users\\hemantha.g',
  '.gemini\\antigravity\\brain\\a31d41f1-959e-42be-9582-c9580a5191ca'
);
const SCREENSHOT_DIR = path.join(ARTIFACT_DIR, 'screenshots');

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
    localStorage.setItem('nmk_active_tab', 'admin');
  }, token);

  // 1. Check Admin Console -> Alerts
  console.log('Navigating to Admin Console...');
  await page.reload({ waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 1500));

  // Click Alerts tab in bottom admin dock
  await page.evaluate(() => {
    const slots = Array.from(document.querySelectorAll('.dock-slot, button'));
    const alertsBtn = slots.find(s => s.textContent && s.textContent.includes('Alerts'));
    if (alertsBtn) alertsBtn.click();
  });
  await new Promise(r => setTimeout(r, 1200));

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'verify_20_admin_alerts_fixed.png'),
    fullPage: false
  });
  console.log('Saved verify_20_admin_alerts_fixed.png');

  // 2. Check Settlements Page with new layout
  await page.evaluate(() => {
    localStorage.setItem('nmk_active_tab', 'settlements');
  });
  await page.reload({ waitUntil: 'networkidle2' });
  await new Promise(r => setTimeout(r, 2000));

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'verify_21_settlements_fixed_dates.png'),
    fullPage: false
  });
  console.log('Saved verify_21_settlements_fixed_dates.png');

  // Scroll down to Pairwise Settlements
  await page.evaluate(() => {
    window.scrollBy(0, 480);
  });
  await new Promise(r => setTimeout(r, 600));

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'verify_22_pairwise_settlements_no_overlap.png'),
    fullPage: false
  });
  console.log('Saved verify_22_pairwise_settlements_no_overlap.png');

  await browser.close();
}

run().catch(console.error);
