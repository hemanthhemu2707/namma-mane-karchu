const puppeteer = require('puppeteer-core');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'F:/Personal/FamilyExpenseTracker/server/.env' });

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = 'C:\\Users\\hemantha.g\\.gemini\\antigravity\\brain\\a31d41f1-959e-42be-9582-c9580a5191ca\\screenshots';

const delay = ms => new Promise(r => setTimeout(r, ms));

async function run() {
  console.log('1. Generating signed JWT Token for Hemanth (Admin)...');
  const userPayload = {
    userId: 40,
    familyId: 1,
    isAdmin: true,
    name: 'Hemanth',
    email: 'hemanthhemu2707@gmail.com'
  };

  const token = jwt.sign(userPayload, process.env.JWT_SECRET, { expiresIn: '7d' });
  const clientUser = {
    id: 40,
    name: 'Hemanth',
    loginName: 'hemanth_hemanthhemu2707',
    email: 'hemanthhemu2707@gmail.com',
    phoneNumber: '9845012345',
    familyId: 1,
    isAdmin: true,
    isActive: true,
    approveStatus: 1
  };
  const clientFamily = {
    id: 1,
    name: 'Sri Raam Nilaya',
    billCycleStartDay: 10,
    monthlyBudget: 15000
  };

  console.log('✓ Token generated, token length:', token.length);

  console.log('2. Launching Chrome (Desktop Viewport matching user screenshot)...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=650,950']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 580, height: 920, deviceScaleFactor: 2 });

  console.log('3. Navigating to app with LIGHT THEME...');
  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'domcontentloaded' });

  // Set correct localStorage keys and force LIGHT theme
  await page.evaluate((tok, usr, fam) => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify(usr));
    localStorage.setItem('nmk_family', JSON.stringify(fam));
    localStorage.setItem('fintracker_theme', 'light');
    localStorage.setItem('fintracker_theme_pref', 'light');
    document.documentElement.setAttribute('data-theme', 'light');
  }, token, clientUser, clientFamily);

  // Reload to let app load with auth + light theme
  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'networkidle2' });
  await delay(3000);

  // Check if modal is visible
  const modalFound = await page.evaluate(() => {
    const el = document.querySelector('.catchup-modal-scroll');
    return el ? true : false;
  });
  console.log('Catch-up modal present:', modalFound);

  if (!modalFound) {
    // If not auto-opened, click the activity bell button in Header
    console.log('Opening modal via top header activity bell...');
    await page.evaluate(() => {
      const bellBtn = document.querySelector('button[aria-label="Recent Activity"]');
      if (bellBtn) bellBtn.click();
    });
    await delay(2000);
  }

  // Take screenshot of Light Theme top section
  const ss1Path = path.join(SCREENSHOT_DIR, 'verify_30_catchup_light_theme_fixed.png');
  await page.screenshot({ path: ss1Path, fullPage: false });
  console.log('✓ Screenshot 1 saved (Light Mode Catch-Up Modal Top):', ss1Path);

  // Scroll inside modal to capture Recent Transactions with amounts and Grouped Settlements
  await page.evaluate(() => {
    const modal = document.querySelector('.catchup-modal-scroll');
    if (modal) {
      modal.scrollTop = 220;
    }
  });
  await delay(800);

  const ss2Path = path.join(SCREENSHOT_DIR, 'verify_31_catchup_scrolled_fixed.png');
  await page.screenshot({ path: ss2Path, fullPage: false });
  console.log('✓ Screenshot 2 saved (Scrolled with Visible Amounts):', ss2Path);

  // Click on "Settlements" tab inside modal to test settlements tab view
  await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const settleTab = buttons.find(b => b.innerText.includes('Settlements'));
    if (settleTab) settleTab.click();
  });
  await delay(800);

  const ss3Path = path.join(SCREENSHOT_DIR, 'verify_32_catchup_settlements_tab.png');
  await page.screenshot({ path: ss3Path, fullPage: false });
  console.log('✓ Screenshot 3 saved (Settlements Tab View):', ss3Path);

  await browser.close();
  console.log('All verification screenshots captured successfully!');
}

run().catch(err => {
  console.error('Error during verification:', err);
  process.exit(1);
});
