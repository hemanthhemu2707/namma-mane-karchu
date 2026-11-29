const { parseValues, cleanToken } = (() => {
  function cleanToken(token) {
    if (!token) return null;
    token = token.trim();
    if (token.toUpperCase() === 'NULL') return null;

    const castMatch = token.match(/CAST\(N?'([^']+)'\s+AS\s+DateTime\)/i);
    if (castMatch) {
      return castMatch[1];
    }

    if (token.startsWith("N'") && token.endsWith("'")) {
      return token.slice(2, -1).replace(/''/g, "'");
    }
    if (token.startsWith("'") && token.endsWith("'")) {
      return token.slice(1, -1).replace(/''/g, "'");
    }

    const num = Number(token);
    if (!isNaN(num) && token !== '') {
      return num;
    }

    return token;
  }

  function parseValues(valStr) {
    const tokens = [];
    let current = '';
    let inString = false;
    let inParens = 0;

    for (let i = 0; i < valStr.length; i++) {
      const char = valStr[i];

      if (char === "'" && (i === 0 || valStr[i - 1] !== '\\')) {
        if (inString && i + 1 < valStr.length && valStr[i + 1] === "'") {
          current += "''";
          i++;
          continue;
        }
        inString = !inString;
        current += char;
      } else if (char === '(' && !inString) {
        inParens++;
        current += char;
      } else if (char === ')' && !inString) {
        inParens--;
        current += char;
      } else if (char === ',' && !inString && inParens === 0) {
        tokens.push(cleanToken(current));
        current = '';
      } else {
        current += char;
      }
    }
    if (current.trim().length > 0) {
      tokens.push(cleanToken(current));
    }
    return tokens;
  }
  return { parseValues, cleanToken };
})();

const line = "INSERT INTO [expance].[tblexpencemaster] ([expense_id], [e_date], [e_price], [e_us_id], [e_catergory_id], [e_fam_id], [exp_name], [e_desc], [e_entry_date]) VALUES (N'1118', N'2025-01-12 00:00:00.000', N'10.00', N'41', N'14', N'14', N'I being water ', N'I being water ', N'2025-01-12 13:40:20.517')";

module.exports = { parseValues, cleanToken };
