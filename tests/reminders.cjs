// Run after build:server. No provider traffic or database required.
const assert = require('node:assert/strict');
process.env.DATABASE_URL='postgres://localhost/unused';
const db=require('../server/dist/config/db');
const push=require('../server/dist/controllers/pushController');
const {dueReminders,reminder,indiaDay,dispatchReminders}=require('../server/dist/services/reminders');
const {resolveHomePin}=require('../server/dist/services/homeMap');
(async()=>{
  for(let n=1;n<=31;n++){
    const day='2026-12-'+String(n).padStart(2,'0');
    for(const slot of ['MORNING','EVENING']){
      const kinds=dueReminders(day,slot);
      assert.equal(kinds.includes('rent'),n>=8&&n<=10);
      assert.equal(kinds.includes('salary'),n>=2&&n<=5&&slot==='MORNING');
      assert.equal(kinds.includes('daily'),slot==='EVENING');
      assert.equal(kinds.includes('weekly'),new Date(day).getUTCDay()===1&&slot==='MORNING');
    }
  }
  assert.equal(indiaDay(new Date('2026-12-31T18:30:01Z')),'2027-01-01');
  const totals={entries:0,today:0,week:500,previous:400};
  const zero=reminder('daily','2026-12-08','EVENING',totals,false);
  assert.match(zero.title,/No expenses/);
  assert.equal(zero.url,'/?tab=ledger&day=2026-12-08');
  const weekly=reminder('weekly','2027-01-04','MORNING',totals,true);
  assert.match(weekly.body,/500.*25% higher/);
  assert.equal(weekly.url,'/?tab=analytics&week=2026-12-28');
  assert.doesNotMatch(reminder('weekly','2027-01-04','MORNING',totals,false).body,/500/);
  const seen=new Set(),sent=[];
  db.query=async(sql,args)=>{
    assert.match(sql,/u.us_isactive=1 AND u.us_approve_status=1/);
    assert.match(sql,/u.us_family_id=s.fam_id/);
    const key=args.join(':');
    if(seen.has(key))return {rows:[]};
    seen.add(key);
    return {rows:[totals]};
  };
  push.deliver=async(_,payload)=>{sent.push(payload);return true};
  await dispatchReminders('2026-12-09','EVENING');
  await dispatchReminders('2026-12-09','EVENING');
  assert.equal(sent.length,2);
  assert.equal(sent[0].url,'/?tab=settlements');
  assert.equal(await resolveHomePin('https://www.google.com/maps/place/Test/@13,72,12z/data=!3d12.3!4d77.2'),'12.3,77.2');
  assert.equal(await resolveHomePin('https://maps.google.com/?q=23.1,44.2'),'23.1,44.2');
  assert.equal(await resolveHomePin('House 1, Main Street'),'House 1, Main Street');
  let calls=0;
  global.fetch=async()=>{calls++;return Response.redirect('https://example.org/maps')};
  assert.equal(await resolveHomePin('https://maps.app.goo.gl/abc'),undefined);
  assert.equal(calls,1);
  global.fetch=async()=>new Response('<meta content="https://maps.google.com/maps/api/staticmap?center=11.11%2C75.55&amp;zoom=17" property="og:image">');
  assert.equal(await resolveHomePin('https://maps.google.com/maps?q=Test&ftid=x'),'11.11,75.55');
  process.env.CRON_SECRET='fixture-only';
  process.env.JWT_SECRET='x'.repeat(40);
  const admin = require('../server/dist/controllers/adminController');
  const res = {status(code){this.code=code;return this},json(data){this.data=data}};
  await admin.handleCronDailyDigest({headers:{},query:{slot:'MORNING'}},res);
  assert.equal(res.code,401);
  db.query=async(sql)=>{assert.match(sql,/tbl_admin_email_config|tbl_push_subscriptions/);return {rows:[]}};
  await admin.handleCronDailyDigest({headers:{authorization:'Bearer fixture-only'},query:{slot:'MORNING'}},res);
  assert.equal(res.code,200);
  assert.equal(res.data.totalSent,0);
  console.log('PASS map pins, redirect restrictions, rent, salary, daily and weekly alerts, IST boundaries, privacy and routing');
})().catch(e=>{console.error(e);process.exitCode=1});
