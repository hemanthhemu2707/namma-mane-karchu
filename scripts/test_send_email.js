const { sendDailyStatementEmail } = require('../server/dist/services/emailService');

async function test() {
  console.log('Sending test daily statement to family 14...');
  const res = await sendDailyStatementEmail({
    familyId: 14,
    slot: 'MORNING',
    targetEmail: 'hemanthm831@gmail.com'
  });
  console.log('Result:', res);
}
test().catch(console.error);
