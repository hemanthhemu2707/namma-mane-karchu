const { extractStatements } = (() => {
  const fs = require('fs');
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
  return { extractStatements };
})();

const { parseValues } = require('./test_parse');

const SQL_DUMP_PATH = 'C:/Users/hemantha.g/.gemini/antigravity/brain/a31d41f1-959e-42be-9582-c9580a5191ca/.user_uploaded/media_1795600593176_09381d15.sql';

const stmts = extractStatements(SQL_DUMP_PATH);
let nanCount = 0;
let totalExpenseSum = 0;

stmts.forEach((stmt, idx) => {
  if (stmt.includes('[tblexpencemaster]')) {
    const vIdx = stmt.indexOf('VALUES (');
    const vPart = stmt.substring(vIdx + 8, stmt.lastIndexOf(')'));
    const vals = parseValues(vPart);

    const expenseId = Number(vals[0]);
    const price = Number(vals[2]);
    const userId = Number(vals[3]);
    const catId = Number(vals[4]);
    const famId = Number(vals[5]);

    if (isNaN(expenseId) || isNaN(price) || isNaN(userId) || isNaN(catId) || isNaN(famId)) {
      console.log(`Expense idx ${idx} produced NaN:`, vals);
      nanCount++;
    } else {
      totalExpenseSum += price;
    }
  }
});

console.log(`Done! Total NaNs: ${nanCount}, Total Expense Sum: ₹${totalExpenseSum.toFixed(2)}`);
