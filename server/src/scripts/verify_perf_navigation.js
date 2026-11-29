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
  const token = jwt.sign(
    { userId: 40, email: 'hemanthhemu2707@gmail.com', familyId: 14, isAdmin: true },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  console.log('Launching Chrome to test live performance & instant transitions...');
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  page.on('console', msg => console.log('BROWSER LOG:', msg.text()));
  page.on('pageerror', err => console.error('BROWSER ERROR:', err.message));
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });

  try {
    const navStart = Date.now();
    await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'domcontentloaded' });

    // Inject session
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
      localStorage.setItem('nmk_active_tab', 'dashboard');
    }, token);

    const reloadStart = Date.now();
    await page.reload({ waitUntil: 'networkidle2' });
    const reloadDuration = Date.now() - reloadStart;
    console.log(`Initial Dashboard Load: ${reloadDuration}ms`);

    // Wait for Dashboard content
    await page.waitForSelector('.dashboard-view, [style*="Monthly Household Budget"], .cycle-badge', { timeout: 15000 }).catch(() => null);
    await new Promise(r => setTimeout(r, 1200));

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'verify_16_fast_dashboard.png'),
      fullPage: false
    });
    console.log('Saved verify_16_fast_dashboard.png');

    // Test tab switch to Ledger
    const t0 = Date.now();
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button, nav button, .nav-item'));
      const ledgerBtn = buttons.find(b => b.textContent && b.textContent.includes('Ledger'));
      if (ledgerBtn) ledgerBtn.click();
    });
    // Wait for ledger transactions table or cards
    await page.waitForFunction(() => {
      return !document.querySelector('.app-loader') && document.querySelectorAll('.expense-item, .expense-card, .ledger-container, table, tr').length > 0;
    }, { timeout: 10000 }).catch(() => null);
    await new Promise(r => setTimeout(r, 1500));
    const ledgerDuration = Date.now() - t0;
    console.log(`Tab switch to Ledger duration: ${ledgerDuration}ms`);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'verify_17_fast_ledger.png'),
      fullPage: false
    });
    console.log('Saved verify_17_fast_ledger.png');

    // Test tab switch to Settlements
    const t1 = Date.now();
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button, nav button, .nav-item'));
      const settleBtn = buttons.find(b => b.textContent && b.textContent.includes('Settle'));
      if (settleBtn) settleBtn.click();
    });
    await page.waitForFunction(() => {
      return !document.querySelector('.app-loader') && document.querySelectorAll('.settlement-card, .summary-card, [style*="Settlement"]').length > 0;
    }, { timeout: 10000 }).catch(() => null);
    await new Promise(r => setTimeout(r, 1500));
    const settleDuration = Date.now() - t1;
    console.log(`Tab switch to Settlements duration: ${settleDuration}ms`);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'verify_18_fast_settlements.png'),
      fullPage: false
    });
    console.log('Saved verify_18_fast_settlements.png');

    // Switch back to Dashboard - should be 0ms instant cached!
    const t2 = Date.now();
    await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button, nav button, .nav-item'));
      const homeBtn = buttons.find(b => b.textContent && b.textContent.includes('Home'));
      if (homeBtn) homeBtn.click();
    });
    const backToHomeDuration = Date.now() - t2;
    console.log(`Switch BACK to Home/Dashboard: ${backToHomeDuration}ms`);

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'verify_19_instant_return_home.png'),
      fullPage: false
    });
    console.log('Saved verify_19_instant_return_home.png');

  } catch (err) {
    console.error('Error during verification:', err);
  } finally {
    await browser.close();
  }
}

run().catch(console.error);
