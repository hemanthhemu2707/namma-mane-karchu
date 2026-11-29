const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');

const ARTIFACT_DIR = path.join(
  process.env.USERPROFILE || 'C:\\Users\\hemantha.g',
  '.gemini\\antigravity\\brain\\a31d41f1-959e-42be-9582-c9580a5191ca'
);
const SCREENSHOT_DIR = path.join(ARTIFACT_DIR, 'screenshots');
if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function run() {
  console.log('Launching Puppeteer to verify live deployment...');
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844 }); // iPhone 14 / modern mobile viewport

  try {
    console.log('Navigating to live production...');
    await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'networkidle2', timeout: 30000 });
    await new Promise((r) => setTimeout(r, 2000));

    // Check if we need to login
    const hasLogin = await page.$('input[placeholder*="Email"]');
    if (hasLogin) {
      console.log('Logging in as Hemanth (Admin)...');
      await page.type('input[placeholder*="Email"]', 'hemanthhemu2707@gmail.com');
      await page.type('input[type="password"]', 'Password@123');
      await page.click('button[type="submit"]');
      await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 }).catch(() => {});
      await new Promise((r) => setTimeout(r, 3000));
    }

    // 1. Dashboard screenshot (showing Embedded Map, Navigation Toolbar & Customizable Utilities)
    console.log('Capturing Dashboard with Embedded Google Maps & Utilities...');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'verify_05_dashboard_map_utilities.png'), fullPage: true });

    // 2. Navigate to Settlements
    console.log('Navigating to Settlements...');
    const settleBtn = await page.$('button[aria-label="Settlements"]');
    if (settleBtn) {
      await settleBtn.click();
      await new Promise((r) => setTimeout(r, 2000));

      // Capture Balances & Debts with cycle selector
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'verify_06_settlement_balances.png'), fullPage: true });

      // Click "Remind Image" button if available
      const remindBtn = await page.$('button:has-text("Remind")');
      const allButtons = await page.$$('button');
      for (const btn of allButtons) {
        const text = await page.evaluate(el => el.textContent, btn);
        if (text && text.includes('Remind Image')) {
          console.log('Clicking Remind Image button...');
          await btn.click();
          await new Promise((r) => setTimeout(r, 2000));
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'verify_07_settlement_reminder_image_modal.png') });
          // Close modal
          const closeBtn = await page.$('button[aria-label="Close"]');
          if (closeBtn) await closeBtn.click();
          await new Promise((r) => setTimeout(r, 1000));
          break;
        }
      }

      // Switch to Settlement History
      console.log('Switching to Settlement History tab...');
      for (const btn of allButtons) {
        const text = await page.evaluate(el => el.textContent, btn);
        if (text && text.includes('Settlement History')) {
          await btn.click();
          await new Promise((r) => setTimeout(r, 1500));
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'verify_08_settlement_history_filters.png'), fullPage: true });
          break;
        }
      }
    }

    // 3. Navigate to Admin Console
    console.log('Navigating to Admin Console...');
    // Find Admin button in header
    const adminPill = await page.$('button:has-text("Admin")');
    if (adminPill) {
      await adminPill.click();
    } else {
      // Find header admin pill
      const headerBtns = await page.$$('header button');
      for (const btn of headerBtns) {
        const text = await page.evaluate(el => el.textContent, btn);
        if (text && text.includes('Admin')) {
          await btn.click();
          break;
        }
      }
    }
    await new Promise((r) => setTimeout(r, 2000));

    // In Admin, click "Cycle" dock button
    console.log('Checking Bill Cycle admin form...');
    const dockBtns = await page.$$('nav.admin-bottom-dock button');
    for (const btn of dockBtns) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && text.includes('Cycle')) {
        await btn.click();
        await new Promise((r) => setTimeout(r, 1500));
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'verify_09_admin_cycle_form.png'), fullPage: true });
        break;
      }
    }

    // In Admin, click "Utilities" dock button
    console.log('Checking Utilities & Details admin form...');
    for (const btn of dockBtns) {
      const text = await page.evaluate(el => el.textContent, btn);
      if (text && text.includes('Utilities')) {
        await btn.click();
        await new Promise((r) => setTimeout(r, 1500));
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'verify_10_admin_utilities_form.png'), fullPage: true });
        break;
      }
    }

    console.log('All verification screenshots captured successfully!');
  } catch (err) {
    console.error('Puppeteer verification error:', err);
  } finally {
    await browser.close();
  }
}

run();
