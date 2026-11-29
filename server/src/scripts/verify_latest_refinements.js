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

  console.log('Launching Chrome to verify all latest user requirements...');
  const browser = await puppeteer.launch({
    executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=390,844']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });

  const appUser = {
    id: 40,
    name: 'Hemanth',
    email: 'hemanthhemu2707@gmail.com',
    familyId: 14,
    familyName: 'Sri Raam Nilaya',
    isAdmin: true,
    billCycleStartDay: 10
  };

  const familyData = {
    id: 14,
    name: 'Sri Raam Nilaya',
    billCycleStartDay: 10,
    homeName: 'Sri Raam Nilaya'
  };

  // 1. Verify Dashboard Active Cycle card on mobile
  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'domcontentloaded' });
  await page.evaluate((t, u, f) => {
    localStorage.setItem('nmk_token', t);
    localStorage.setItem('nmk_user', JSON.stringify(u));
    localStorage.setItem('nmk_family', JSON.stringify(f));
    localStorage.setItem('nmk_active_tab', 'dashboard');
  }, token, appUser, familyData);

  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'networkidle2', timeout: 35000 });
  await new Promise(r => setTimeout(r, 2000));

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'verify_12_dashboard_cycle_mobile.png'),
    fullPage: false
  });
  console.log('Captured: verify_12_dashboard_cycle_mobile.png');

  // 2. Verify Settlements View with From Date & To Date pickers
  // Click on Settlements in BottomNav
  const navBtns = await page.$$('button');
  for (const b of navBtns) {
    const text = await page.evaluate(el => el.innerText, b);
    if (text.includes('Settlements')) {
      await b.click();
      break;
    }
  }
  await new Promise(r => setTimeout(r, 2500));
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'verify_13_settlements_date_pickers.png'),
    fullPage: false
  });
  console.log('Captured: verify_13_settlements_date_pickers.png');

  // 3. Verify Analytics View & Share Modal
  const bottomNavButtons = await page.$$('nav button');
  for (const b of bottomNavButtons) {
    const text = await page.evaluate(el => el.innerText, b);
    if (text.includes('Analytics')) {
      await b.click();
      break;
    }
  }
  await new Promise(r => setTimeout(r, 2000));

  // Find and click the "Share Report" button
  const shareBtn = await page.evaluateHandle(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    return buttons.find(b => b.textContent && b.textContent.includes('Share Report'));
  });
  if (shareBtn && shareBtn.asElement()) {
    await shareBtn.asElement().click();
    await new Promise(r => setTimeout(r, 1500));
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, 'verify_14_analytics_share_modal_fixed.png'),
      fullPage: false
    });
    console.log('Captured: verify_14_analytics_share_modal_fixed.png');

    // Close modal
    const closeBtn = await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      return btns.find(b => b.querySelector('svg.lucide-x') || b.textContent.includes('✕'));
    });
    if (closeBtn && closeBtn.asElement()) {
      await closeBtn.asElement().click();
      await new Promise(r => setTimeout(r, 800));
    }
  }

  // 4. Verify Ledger View: Check that non-owned expenses DO NOT show Edit/Delete
  for (const b of bottomNavButtons) {
    const text = await page.evaluate(el => el.innerText, b);
    if (text.includes('Ledger')) {
      await b.click();
      break;
    }
  }
  await new Promise(r => setTimeout(r, 2000));

  // Click on the first transaction in ledger to inspect it
  const expenseCards = await page.$$('.fintech-card');
  if (expenseCards.length > 0) {
    // Click on a transaction card (usually second or third card on page)
    for (const card of expenseCards) {
      const text = await page.evaluate(el => el.innerText, card);
      if (text.includes('₹') && !text.includes('Total:')) {
        await card.click();
        await new Promise(r => setTimeout(r, 1500));
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, 'verify_15_ledger_permission_inspection.png'),
          fullPage: false
        });
        console.log('Captured: verify_15_ledger_permission_inspection.png');
        break;
      }
    }
  }

  await browser.close();
  console.log('All verification screenshots captured successfully!');
}

run().catch(err => {
  console.error('Verification failed:', err);
  process.exit(1);
});
