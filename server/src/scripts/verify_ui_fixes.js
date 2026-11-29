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
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function run() {
  console.log('Generating auth token for User 40...');
  const token = jwt.sign(
    { userId: 40, email: 'hemanthhemu2707@gmail.com', familyId: 14, isAdmin: true },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  console.log('Launching Chrome to capture live UI fixes...');
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  // iPhone 14 viewport 390x844 (exact replica of user's mobile screen)
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });

  try {
    console.log('Navigating to live production...');
    await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'domcontentloaded' });

    // Inject authenticated session directly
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
        id: 14,
        name: 'Sri Raam Nilaya',
        billCycleStartDay: 10
      }));
      localStorage.setItem('nmk_active_tab', 'dashboard');
    }, token);

    // Reload with session
    await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'networkidle2', timeout: 35000 });
    await new Promise((r) => setTimeout(r, 2500));

    // 1. Dashboard View - Active Cycle Badge Verification
    console.log('Capturing Dashboard (Active Cycle badge & balances)...');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'verify_06_dashboard_active_cycle.png'),
      fullPage: false
    });

    // 2. Navigate to Admin Console
    console.log('Navigating to Admin Console...');
    await page.evaluate(() => {
      localStorage.setItem('nmk_active_tab', 'admin');
    });
    await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'networkidle2', timeout: 35000 });
    await new Promise((r) => setTimeout(r, 2500));

    // Click on "Utilities" tab in Admin Dock
    console.log('Clicking Utilities tab in Admin Console...');
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const util = buttons.find(b => b.textContent && b.textContent.includes('Utilities'));
      if (util) util.click();
    });
    await new Promise((r) => setTimeout(r, 1500));

    console.log('Capturing Admin Utilities (+ Add Detail button)...');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'verify_07_admin_utilities_button.png'),
      fullPage: false
    });

    // Click on "Alerts" tab in Admin
    console.log('Clicking Alerts tab in Admin Console...');
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const alerts = buttons.find(b => b.textContent && b.textContent.includes('Alerts'));
      if (alerts) alerts.click();
    });
    await new Promise((r) => setTimeout(r, 1500));

    console.log('Capturing Admin Alerts (Web Push Notification subtab)...');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'verify_08_admin_web_push.png'),
      fullPage: false
    });

    // 3. Navigate to Account Profile
    console.log('Navigating to Profile...');
    await page.evaluate(() => {
      localStorage.setItem('nmk_active_tab', 'profile');
    });
    await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'networkidle2', timeout: 35000 });
    await new Promise((r) => setTimeout(r, 2500));

    console.log('Capturing Profile View with Web Push Card...');
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'verify_09_profile_web_push.png'),
      fullPage: false
    });

    console.log('All screenshots captured successfully!');
  } catch (err) {
    console.error('Error during verification:', err);
  } finally {
    await browser.close();
  }
}

run();
