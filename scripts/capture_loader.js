const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: path.join(__dirname, '..', 'server', '.env') });

const delay = ms => new Promise(r => setTimeout(r, ms));
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = path.join(__dirname, '..', 'screenshots');
const ARTIFACT_DIR = 'C:\\Users\\hemantha.g\\.gemini\\antigravity\\brain\\a31d41f1-959e-42be-9582-c9580a5191ca\\screenshots';

const validToken = jwt.sign(
  { userId: 40, email: 'hemanthhemu2707@gmail.com', familyId: 10, isAdmin: true, name: 'Hemanth' },
  process.env.JWT_SECRET,
  { expiresIn: '7d' }
);

async function capture() {
  console.log('Launching Chrome...');
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  // Pre-seed authenticated session
  await page.evaluateOnNewDocument((tok) => {
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_theme', 'phonepe-purple');
  }, validToken);

  console.log('Navigating to http://localhost:3000...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });
  await page.waitForSelector('.app-header', { timeout: 15000 });
  console.log('Logged in successfully!');

  // 1. Capture Fullscreen Brand Splash Loader
  console.log('1. Capturing 00_splash_loader.png...');
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('nmk-trigger-loader', {
      detail: { message: 'Getting things ready...', duration: 99999 }
    }));
  });
  await delay(400);

  const splashPath1 = path.join(SCREENSHOT_DIR, '00_splash_loader.png');
  const splashPath2 = path.join(ARTIFACT_DIR, '00_splash_loader.png');
  await page.screenshot({ path: splashPath1 });
  fs.copyFileSync(splashPath1, splashPath2);
  console.log('✓ Captured 00_splash_loader.png');

  // 2. Capture Page-to-Page Transition Loader (e.g. Settlements)
  console.log('2. Capturing 00_tab_transition_loader.png...');
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('nmk-trigger-loader', {
      detail: { message: 'Calculating split balances...', duration: 99999 }
    }));
  });
  await delay(400);

  const transPath1 = path.join(SCREENSHOT_DIR, '00_tab_transition_loader.png');
  const transPath2 = path.join(ARTIFACT_DIR, '00_tab_transition_loader.png');
  await page.screenshot({ path: transPath1 });
  fs.copyFileSync(transPath1, transPath2);
  console.log('✓ Captured 00_tab_transition_loader.png');

  // 3. Reset transition and click on tab to verify real navigation
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('nmk-trigger-loader', {
      detail: { message: 'Switching...', duration: 1 }
    }));
  });
  await delay(300);

  console.log('3. Clicking Ledger tab and testing live tab switch...');
  await page.evaluate(() => {
    const navItems = Array.from(document.querySelectorAll('.dock-item'));
    const ledger = navItems.find(el => el.textContent && el.textContent.includes('Ledger'));
    if (ledger) ledger.click();
  });
  await delay(120); // Capture mid-flight transition
  const livePath1 = path.join(SCREENSHOT_DIR, '00_live_tab_transition.png');
  const livePath2 = path.join(ARTIFACT_DIR, '00_live_tab_transition.png');
  await page.screenshot({ path: livePath1 });
  fs.copyFileSync(livePath1, livePath2);
  console.log('✓ Captured 00_live_tab_transition.png');

  await browser.close();
  console.log('All loader screenshots captured successfully!');
}

capture().catch(err => {
  console.error('Capture error:', err);
  process.exit(1);
});
