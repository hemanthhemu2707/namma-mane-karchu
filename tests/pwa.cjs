const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const app = express();
const dist = path.resolve(__dirname,'../client/dist');
const worker = fs.readFileSync(path.join(dist,'sw.js'),'utf8');
let update = false;
app.get('/sw.js',(_req,res) => res.type('js').send(update ? worker.replace('revision = "', 'revision = "test-') : worker));
app.use('/api',(_req,res) => res.json({success:true,user:{id:1,name:'Synthetic',familyId:2,isAdmin:false},
  members:[],family:{id:2,name:'Fixture'},metrics:{recentExpenses:[]},expenses:[],pagination:{},items:[],categories:[]}));
app.use(express.static(dist));
const server = app.listen(0,'127.0.0.1',async () => {
  let browser;
  try {
    browser = await chromium.launch();
    const context = await browser.newContext({viewport:{width:390,height:844}});
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const origin = 'http://127.0.0.1:' + server.address().port;
    await page.goto(origin);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      localStorage.setItem('nmk_token','synthetic');
      sessionStorage.setItem('nmk_activity_modal_seen_session','true');
    });
    await page.goto(origin+'/?source=pwa');
    await page.locator('.overview').waitFor();
    const manifest = await page.evaluate(async () => (await fetch('/manifest.json')).json());
    assert.equal(manifest.display,'standalone');
    assert.equal(manifest.id,'/');
    const cache = await page.evaluate(async () => {
      const keys = await caches.keys();
      return (await (await caches.open(keys.find(key => key.startsWith('nmk-shell-')))).keys()).map(r=>new URL(r.url).pathname);
    });
    assert(cache.includes('/') && cache.some(url=>url.endsWith('.css')) && cache.some(url=>url.endsWith('.woff2')));
    assert(cache.every(url=>/^\/(assets\/|icons\/|manifest.json|favicon.png|$)/.test(url)));
    await context.setOffline(true);
    await page.reload();
    await page.getByText('You’re offline').waitFor();
    assert(!(await page.locator('body').innerText()).includes('Synthetic'));
    await context.setOffline(false);
    await page.locator('.overview').waitFor();
    const sw = context.serviceWorkers()[0];
    const clickNotice = url => sw.evaluate(async url => {
      // Synthetic notification events have no OS user activation to focus a window.
      WindowClient.prototype.focus = async function () {return this};
      let note,task;
      self.registration.showNotification = async (title,options) => {note={title,...options}};
      function dispatch(type,properties) {
        const event = new Event(type);
        Object.assign(event,properties,{waitUntil(p){task=p}});
        self.dispatchEvent(event);
        return task;
      }
      await dispatch('push',{data:{json:()=>({title:'Mock alert',url})}});
      await dispatch('notificationclick',{notification:{data:note.data,close(){}}});
      return note;
    },url);
    const dailyRequest = page.waitForRequest(request => {
      const url = new URL(request.url());
      return url.pathname === '/api/expenses' && url.searchParams.get('startDate') === '2026-12-10T00:00:00+05:30';
    });
    const result = await clickNotice('/?tab=ledger&day=2026-12-10');
    assert.equal(result.title,'Mock alert');
    await dailyRequest;
    const weeklyRequest = page.waitForRequest(request => {
      const url = new URL(request.url());
      return url.pathname === '/api/expenses/metrics' && url.searchParams.get('indiaDays') === '1'
        && url.searchParams.get('startDate') === '2026-12-07' && url.searchParams.get('endDate') === '2026-12-13';
    });
    await clickNotice('/?tab=analytics&week=2026-12-07');
    await weeklyRequest;
    await clickNotice('/?tab=ledger');
    await page.getByText('Expense Ledger',{exact:true}).waitFor();
    update=true;
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await page.getByText('Update now').click();
    await page.waitForFunction(async () => (await caches.keys()).some(k=>k.startsWith('nmk-shell-test-')));
    await page.getByText('Expense Ledger',{exact:true}).waitFor();
    console.log('PASS public cache, offline privacy, reconnect, push display & click, waiting update and activation');
  } catch (error) { console.error(error);process.exitCode=1; }
  finally {await browser?.close();server.close();}
});
