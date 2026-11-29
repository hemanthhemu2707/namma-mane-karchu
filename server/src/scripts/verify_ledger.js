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
  await page.setViewport({ width: 390, height: 844, isMobile: true });

  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'domcontentloaded' });
  await page.evaluate((tok) => {
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify({
      id: 40,
      name: 'Hemanth',
      email: 'hemanthhemu2707@gmail.com',
      familyId: 14,
      isAdmin: true
    }));
    localStorage.setItem('nmk_family', JSON.stringify({
      id: 14,
      name: 'Sri Raam Nilaya',
      billCycleStartDay: 10
    }));
    localStorage.setItem('nmk_active_tab', 'ledger');
  }, token);

  await page.goto('https://namma-mane-karchu.vercel.app', { waitUntil: 'networkidle2', timeout: 35000 });
  await new Promise(r => setTimeout(r, 2500));

  // Find transaction items and click one
  await page.waitForSelector('.expense-list-item', { timeout: 10000 });
  const items = await page.$$('.expense-list-item');
  if (items.length > 0) {
    // Click on the second item (likely created by someone else or let's inspect the first non-Hemanth item)
    for (const item of items) {
      const text = await page.evaluate(el => el.innerText, item);
      if (!text.includes('Hemanth') || text.includes('Manohara') || text.includes('Sandeepa')) {
        await item.click();
        break;
      }
    }
    // If none matched, click first item
    await new Promise(r => setTimeout(r, 1500));
  }

  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, 'verify_15_ledger_permission_inspection.png'),
    fullPage: false
  });
  console.log('Captured: verify_15_ledger_permission_inspection.png');

  await browser.close();
}

run().catch(console.error);
