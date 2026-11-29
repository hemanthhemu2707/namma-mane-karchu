const fs = require('fs');

const SQL_DUMP_PATH = 'C:/Users/hemantha.g/.gemini/antigravity/brain/a31d41f1-959e-42be-9582-c9580a5191ca/.user_uploaded/media_1795760950479_d9f353c7.sql';

function inspectDump() {
  const content = fs.readFileSync(SQL_DUMP_PATH, 'utf8');
  const lines = content.split('\n');
  const counts = {};

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('INSERT INTO')) {
      const match = trimmed.match(/INSERT INTO\s+\[expance\]\.\[([^\]]+)\]/i);
      if (match) {
        const table = match[1];
        counts[table] = (counts[table] || 0) + 1;
      }
    }
  }

  console.log('Insert statement counts in uploaded dump:');
  console.log(JSON.stringify(counts, null, 2));
}

inspectDump();
