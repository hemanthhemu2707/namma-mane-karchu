const fs = require('fs');

const SQL_DUMP_PATH = 'C:/Users/hemantha.g/.gemini/antigravity/brain/a31d41f1-959e-42be-9582-c9580a5191ca/.user_uploaded/media_1795760950479_d9f353c7.sql';

const content = fs.readFileSync(SQL_DUMP_PATH, 'utf8');
const lines = content.split('\n');

console.log('--- Families in dump ---');
lines.filter(l => l.includes('[tblfamily]')).forEach(l => console.log(l));

console.log('\n--- Users in dump ---');
lines.filter(l => l.includes('[tbluser]')).forEach(l => console.log(l));

console.log('\n--- Latest 5 expenses in dump ---');
lines.filter(l => l.includes('[tblexpencemaster]')).slice(-5).forEach(l => console.log(l));
