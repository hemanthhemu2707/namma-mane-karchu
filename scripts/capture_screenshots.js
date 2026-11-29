const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const delay = ms => new Promise(r => setTimeout(r, ms));

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = path.join(__dirname, '..', 'screenshots');

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function capture() {
  console.log('Launching Chrome from:', CHROME_PATH);
  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=430,932']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  console.log('1. Navigating to Login page...');
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });
  await page.waitForSelector('input[type="text"]', { timeout: 10000 });
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01_auth_login.png'), fullPage: false });
  console.log('✓ Captured: 01_auth_login.png');

  // Switch to Register mode
  console.log('2. Switching to Register mode...');
  const regBtn = await page.$$('button');
  for (const b of regBtn) {
    const text = await page.evaluate(el => el.textContent, b);
    if (text && text.includes('Register')) {
      await b.click();
      break;
    }
  }
  await delay(500);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02_auth_register.png'), fullPage: false });
  console.log('✓ Captured: 02_auth_register.png');

  // Switch back to Login
  const btns = await page.$$('button');
  for (const b of btns) {
    const text = await page.evaluate(el => el.textContent, b);
    if (text && text.includes('Sign In') && !text.includes('as Household Admin')) {
      await b.click();
      break;
    }
  }
  await delay(400);

  // Perform Login
  console.log('3. Logging in as Admin (Hemanth)...');
  const submitBtn = await page.$('button[type="submit"]');
  if (submitBtn) {
    await submitBtn.click();
  }
  await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 15000 }).catch(() => {});
  await page.waitForSelector('.app-header', { timeout: 10000 });
  await delay(1200); // Wait for animations & metrics to render

  // 03 Dashboard Home
  console.log('4. Capturing Dashboard Home...');
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03_dashboard_home.png'), fullPage: false });
  console.log('✓ Captured: 03_dashboard_home.png');

  // 04 Quick Add Expense Modal
  console.log('5. Opening Quick Add Expense Modal...');
  const addFab = await page.$('.dock-fab');
  if (addFab) {
    await addFab.click();
    await page.waitForSelector('.sheet-modal', { timeout: 5000 });
    await delay(600);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04_quick_add_expense.png'), fullPage: false });
    console.log('✓ Captured: 04_quick_add_expense.png');

    // Close modal by clicking overlay top
    await page.mouse.click(100, 100);
    await delay(500);
  }

  // 05 Account Details Form
  console.log('6. Opening Account Details Form...');
  const profileAvatar = await page.$('button[aria-label="Open Account Details"]');
  if (profileAvatar) {
    await profileAvatar.click();
    await page.waitForSelector('.sheet-modal', { timeout: 5000 });
    await delay(600);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05_account_details_form.png'), fullPage: false });
    console.log('✓ Captured: 05_account_details_form.png');

    // Close account drawer
    await page.mouse.click(100, 100);
    await delay(500);
  }

  // 06 Theme Switcher
  console.log('7. Opening Theme Switcher...');
  const themeBtn = await page.$('button[aria-label="Change Theme"]');
  if (themeBtn) {
    await themeBtn.click();
    await page.waitForSelector('.sheet-modal', { timeout: 5000 });
    await delay(600);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06_theme_selector.png'), fullPage: false });
    console.log('✓ Captured: 06_theme_selector.png');

    // Select CRED Obsidian Dark
    const strongs = await page.$$('strong');
    for (const s of strongs) {
      const text = await page.evaluate(el => el.textContent, s);
      if (text && text.includes('CRED Obsidian Dark')) {
        await s.click();
        break;
      }
    }
    await delay(800);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07_dashboard_cred_dark.png'), fullPage: false });
    console.log('✓ Captured: 07_dashboard_cred_dark.png');

    // Switch back to PhonePe Purple
    const themeBtnAgain = await page.$('button[aria-label="Change Theme"]');
    if (themeBtnAgain) {
      await themeBtnAgain.click();
      await delay(500);
      const strongs2 = await page.$$('strong');
      for (const s of strongs2) {
        const text = await page.evaluate(el => el.textContent, s);
        if (text && text.includes('PhonePe Purple')) {
          await s.click();
          break;
        }
      }
      await delay(600);
    }
  }

  // 08 Analytics
  console.log('8. Navigating to Analytics...');
  const navSlots = await page.$$('.dock-slot');
  for (const s of navSlots) {
    const text = await page.evaluate(el => el.textContent, s);
    if (text && text.includes('Analytics')) {
      await s.click();
      break;
    }
  }
  await delay(800);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08_analytics.png'), fullPage: false });
  console.log('✓ Captured: 08_analytics.png');

  // 09 Ledger
  console.log('9. Navigating to Ledger...');
  const navSlots2 = await page.$$('.dock-slot');
  for (const s of navSlots2) {
    const text = await page.evaluate(el => el.textContent, s);
    if (text && text.includes('Ledger')) {
      await s.click();
      break;
    }
  }
  await delay(800);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09_ledger.png'), fullPage: false });
  console.log('✓ Captured: 09_ledger.png');

  // Open Filters Sheet
  const allBtns = await page.$$('button');
  for (const b of allBtns) {
    const text = await page.evaluate(el => el.textContent, b);
    if (text && text.includes('Filters')) {
      await b.click();
      await page.waitForSelector('.sheet-modal', { timeout: 5000 });
      await delay(600);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10_ledger_filters.png'), fullPage: false });
      console.log('✓ Captured: 10_ledger_filters.png');
      await page.mouse.click(100, 100);
      await delay(500);
      break;
    }
  }

  // Inspect first transaction
  const txnCards = await page.$$('div[style*="cursor: pointer"]');
  if (txnCards.length > 0) {
    await txnCards[0].click();
    await page.waitForSelector('.sheet-modal', { timeout: 5000 });
    await delay(600);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '11_transaction_details.png'), fullPage: false });
    console.log('✓ Captured: 11_transaction_details.png');

    // Click Share Receipt
    const detailBtns = await page.$$('button');
    for (const b of detailBtns) {
      const text = await page.evaluate(el => el.textContent, b);
      if (text && text.includes('Share Receipt')) {
        await b.click();
        await delay(800);
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, '12_receipt_card.png'), fullPage: false });
        console.log('✓ Captured: 12_receipt_card.png');
        await page.mouse.click(100, 100);
        await delay(500);
        break;
      }
    }

    await page.mouse.click(100, 100);
    await delay(500);
  }

  // 13 Settlements
  console.log('10. Navigating to Settlements...');
  const navSlots3 = await page.$$('.dock-slot');
  for (const s of navSlots3) {
    const text = await page.evaluate(el => el.textContent, s);
    if (text && text.includes('Settlements')) {
      await s.click();
      break;
    }
  }
  await delay(800);
  await page.screenshot({ path: path.join(SCREENSHOT_DIR, '13_settlements_summary.png'), fullPage: false });
  console.log('✓ Captured: 13_settlements_summary.png');

  // Click UPI QR Code
  const settleBtns = await page.$$('button');
  for (const b of settleBtns) {
    const text = await page.evaluate(el => el.textContent, b);
    if (text && text.includes('Pay via UPI QR')) {
      await b.click();
      await page.waitForSelector('.sheet-modal', { timeout: 5000 });
      await delay(700);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '14_upi_qr_modal.png'), fullPage: false });
      console.log('✓ Captured: 14_upi_qr_modal.png');
      await page.mouse.click(100, 100);
      await delay(500);
      break;
    }
  }

  // Switch to Settlement History Tab
  const histTabBtns = await page.$$('button');
  for (const b of histTabBtns) {
    const text = await page.evaluate(el => el.textContent, b);
    if (text && text.includes('Settlement History')) {
      await b.click();
      await delay(700);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '15_settlement_history.png'), fullPage: false });
      console.log('✓ Captured: 15_settlement_history.png');
      break;
    }
  }

  // 16 Home Vault
  console.log('11. Navigating to Home Vault...');
  const vaultBtn = await page.$('button[aria-label="Home Vault"]');
  if (vaultBtn) {
    await vaultBtn.click();
    await delay(800);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '16_home_vault.png'), fullPage: false });
    console.log('✓ Captured: 16_home_vault.png');
  }

  // 17 Admin Console
  console.log('12. Navigating to Admin Console...');
  const adminBtn = await page.$('button[aria-label="Admin Console"]');
  if (adminBtn) {
    await adminBtn.click();
    await delay(800);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '17_admin_console.png'), fullPage: false });
    console.log('✓ Captured: 17_admin_console.png');
  }

  console.log('All screenshots captured successfully in:', SCREENSHOT_DIR);
  await browser.close();
}

capture().catch(err => {
  console.error('Capture error:', err);
  process.exit(1);
});

