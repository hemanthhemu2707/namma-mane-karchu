const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const http = require('http');

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SCREENSHOT_DIR = path.join(__dirname, '..', 'screenshots');
const DST_DIR = 'C:\\Users\\hemantha.g\\.gemini\\antigravity\\brain\\a31d41f1-959e-42be-9582-c9580a5191ca\\screenshots';

const delay = ms => new Promise(r => setTimeout(r, ms));

function postJson(url, data) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(data);
    const u = new URL(url);
    const req = http.request({
      hostname: u.hostname,
      port: u.port,
      path: u.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, res => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => resolve(JSON.parse(body)));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

async function run() {
  const loginRes = await postJson('http://localhost:5000/api/auth/login', {
    userNameOrEmail: 'Hemanth',
    password: 'Hemanth@123',
    roleType: 1
  });

  const browser = await puppeteer.launch({
    executablePath: CHROME_PATH,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 393, height: 852, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });
  await page.evaluate((tok, usr) => {
    localStorage.setItem('nmk_token', tok);
    localStorage.setItem('nmk_user', JSON.stringify(usr));
  }, loginRes.token, loginRes.user);

  await page.goto('http://localhost:3000', { waitUntil: 'networkidle0' });
  await delay(1000);

  // Navigate to Settlements
  const navSlots = await page.$$('.dock-slot');
  for (const s of navSlots) {
    const text = await page.evaluate(el => el.textContent, s);
    if (text && text.includes('Settlements')) {
      await s.click();
      break;
    }
  }
  await delay(800);

  // Click Settlement History Tab button
  const allBtns = await page.$$('button');
  for (const b of allBtns) {
    const text = await page.evaluate(el => el.textContent, b);
    if (text && text.includes('Settlement History')) {
      await b.click();
      await delay(700);
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, '14_settlement_history.png') });
      console.log('✓ Captured 14_settlement_history.png');
      break;
    }
  }

  // Navigate to Home Vault and open Add Document modal
  const vaultBtn = await page.$('button[aria-label="Home Vault"]');
  if (vaultBtn) {
    await vaultBtn.click();
    await delay(800);

    const addDocBtn = await page.$$('button');
    for (const b of addDocBtn) {
      const text = await page.evaluate(el => el.textContent, b);
      if (text && text.includes('Add Document')) {
        await b.click();
        await delay(700);
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, '15_add_document_modal.png') });
        console.log('✓ Captured 15_add_document_modal.png');
        break;
      }
    }
  }

  await browser.close();

  // Copy to destination artifact directory
  const files = fs.readdirSync(SCREENSHOT_DIR);
  for (const f of files) {
    if (f.endsWith('.png')) {
      fs.copyFileSync(path.join(SCREENSHOT_DIR, f), path.join(DST_DIR, f));
    }
  }
  console.log('✓ All synced to artifacts dir!');
}

run().catch(console.error);
