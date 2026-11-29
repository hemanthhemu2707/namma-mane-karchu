const fs = require('fs');

const SQL_DUMP_PATH = 'C:/Users/hemantha.g/.gemini/antigravity/brain/a31d41f1-959e-42be-9582-c9580a5191ca/.user_uploaded/media_1795600593176_09381d15.sql';

function extractStatements(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const statements = [];
  let current = '';
  let inString = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];

    if (char === "'") {
      if (inString && i + 1 < content.length && content[i + 1] === "'") {
        current += "''";
        i++;
        continue;
      }
      inString = !inString;
      current += char;
    } else if (char === '\n' && !inString) {
      const trimmed = current.trim();
      if (trimmed.startsWith('INSERT INTO') && trimmed.endsWith(')')) {
        statements.push(trimmed);
      }
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim().startsWith('INSERT INTO') && current.trim().endsWith(')')) {
    statements.push(current.trim());
  }
  return statements;
}

const stmts = extractStatements(SQL_DUMP_PATH);
console.log('Total extracted multiline-safe statements:', stmts.length);

const counts = {};
stmts.forEach(s => {
  const m = s.match(/INSERT INTO \[expance\]\.\[([^\]]+)\]/);
  if (m) {
    counts[m[1]] = (counts[m[1]] || 0) + 1;
  }
});
console.log('Statement counts by table:', counts);
