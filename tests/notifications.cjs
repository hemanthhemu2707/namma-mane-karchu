// Run after npm run build. No network calls, live credentials or household data.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
async function run() {
const webPush = await require('../server/webPush.cjs')();
const keys = webPush.generateVAPIDKeys();
Object.assign(process.env, {
  DATABASE_URL:'postgres://localhost/unused',
  JWT_SECRET:crypto.randomBytes(32).toString('hex'),
  VAPID_PUBLIC_KEY:keys.publicKey,
  VAPID_PRIVATE_KEY:keys.privateKey,
});
const db = require('../server/dist/config/db');
const auth = require('../server/dist/middleware/authMiddleware');

const user = {userId:1,familyId:10,isAdmin:true,name:'Fixture'};
const req = {user,method:'GET',headers:{authorization:'Bearer '+auth.generateToken(user)}};
const res = {status(n){this.code=n;return this},json(body){this.body=body;return this}};
const endpoint = 'https://fcm.googleapis.com/fcm/send/test';
const devices = [{sub_id:1,endpoint,auth:crypto.randomBytes(16).toString('base64url'),p256dh:webPush.generateVAPIDKeys().publicKey},
  {sub_id:2,endpoint:'ExpoPushToken[testing-only-00000000]'}];
async function check() {
  db.query = async () => ({rows:[]});
  await auth.requireAuth(req,res,()=>assert.fail('inactive member allowed'));
  assert.equal(res.code,401);
  db.query = async () => ({rows:[{us_id:1,us_family_id:10,us_is_admin:0}]});
  await auth.requireAuth(req,res,()=>auth.requireAdmin(req,res,()=>assert.fail('stale admin allowed')));
  assert.equal(res.code,403);
  assert.equal(req.user.isAdmin,false);

  const requests=[];
  db.query = async (sql,args) => {
    requests.push({sql,args});
    return {rows:sql.includes('JOIN') ? devices : []};
  };
  const sends=[];
  const sendNotification = async (sub,payload,options) => {
    const signed = webPush.generateRequestDetails(sub,payload,options);
    assert(signed.headers.Authorization && signed.body);
    sends.push(JSON.parse(payload).url);
  };
  require.cache[require.resolve('../server/webPush.cjs')].exports = async () => ({...webPush,sendNotification});
  const push = require('../server/dist/controllers/pushController');
  global.fetch = async (url,options) => {
    assert.equal(url,'https://exp.host/--/api/v2/push/send');
    sends.push(JSON.parse(options.body).data.url);
    return {ok:true,json:async()=>({data:{status:'ok'}})};
  };
  const alert = {title:'Test',body:'Synthetic',tag:'test',url:'/?tab=settlements'};
  await push.sendPushToFamily(10,1,alert);
  assert.deepEqual(sends,[alert.url,alert.url]);
  assert.match(requests[0].sql,/us_isactive=1 AND u.us_approve_status=1.*s.us_id <> /s);
  assert.deepEqual(requests[0].args,[10,1]);
  req.body={endpoint:devices[1].endpoint};
  await push.subscribePush(req,res);
  assert.deepEqual(requests.at(-1).args.slice(0,3),[1,10,req.body.endpoint]);
  await push.unsubscribePush(req,res);
  assert.deepEqual(requests.at(-1).args,[req.body.endpoint,1,10]);
  req.body={endpoint,keys:devices[0]};
  await push.subscribePush(req,res);
  assert.deepEqual(requests.at(-1).args.slice(0,3),[1,10,endpoint]);
  await push.sendTestPush(req,res);
  assert.deepEqual(requests.at(-1).args,[10,1,endpoint]);
  assert.match(requests.at(-1).sql,/s.us_id=\$2 AND s.endpoint=\$3/);
  console.log('PASS membership, role refresh, VAPID signing, Expo payloads, device ownership and family filtering');
}
await check();
}
run().catch(error=>{console.error(error);process.exitCode=1});
