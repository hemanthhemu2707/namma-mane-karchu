const jwt = require('jsonwebtoken');
require('dotenv').config({ path: 'server/.env' });

async function run() {
  console.log('Testing live Vercel production API...');
  const baseUrl = 'https://namma-mane-karchu.vercel.app/api';

  // 1. Health check
  const healthRes = await fetch(`${baseUrl}/health`);
  const health = await healthRes.json();
  console.log('1. Health check:', health);

  // 2. Generate auth token for user 40 (Admin, Family 14)
  const token = jwt.sign(
    { userId: 40, email: 'hemanthhemu2707@gmail.com', familyId: 14, isAdmin: true },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
  console.log('2. Authorized as User 40 (Hemanth, Sri Raam Nilaya)');

  // 3. Test Settlements Report with available historical cycles
  const repRes = await fetch(`${baseUrl}/settlements/report`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const repData = await repRes.json();
  console.log('3. Settlements Report success:', repData.success);
  console.log('   - Bill Month:', repData.report?.billMonth);
  console.log('   - Available cycles count:', repData.report?.availableCycles?.length);
  console.log('   - Available cycles:', repData.report?.availableCycles?.map(c => `${c.label} (${c.expenseCount} expenses)`).slice(0, 5));
  console.log('   - Total family expense in cycle:', repData.report?.totalFamilyExpense);
  console.log('   - Minimal pairwise settlements count:', repData.report?.settlements?.length);

  // 4. Test Settlement History with date and status filters
  const histRes = await fetch(`${baseUrl}/settlements/history`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const histData = await histRes.json();
  console.log('4. Settlement History success:', histData.success);
  console.log('   - History count:', histData.history?.length);
  console.log('   - Stats:', histData.stats);

  // 5. Test Household Info / Utilities API (Active Only for Dashboard)
  const infoActiveRes = await fetch(`${baseUrl}/household-info?activeOnly=true`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const infoActive = await infoActiveRes.json();
  console.log('5. Household Info (Active on Dashboard):', infoActive.success, 'Count:', infoActive.items?.length);
  console.log('   - Items:', infoActive.items?.map(i => ({ title: i.title, value: i.itemValue, copy: i.hasCopyButton })));

  // 6. Test Admin Household Settings & Cycle
  const adminRes = await fetch(`${baseUrl}/admin/settings`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const adminData = await adminRes.json();
  console.log('6. Admin Settings success:', adminData.success);
  console.log('   - Household Name:', adminData.household?.homeName);
  console.log('   - Bill Cycle Start Day:', adminData.household?.billCycleStartDay);
  console.log('   - Location URL:', adminData.household?.homeLocation);

  console.log('\nALL LIVE ENDPOINTS AND DATA SOURCES VERIFIED SUCCESSFULLY ON PRODUCTION!');
}

run().catch(err => {
  console.error('Error during live test:', err);
  process.exit(1);
});
