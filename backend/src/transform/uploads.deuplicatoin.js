function removeDuplicates(rows) {
  const seen = new Set();

  return rows.filter((row) => {
    if (seen.has(row.email)) {
      return false;
    }

    seen.add(row.email);

    return true;
  });
}

module.exports = removeDuplicates;

/*
Notes:
- What was wrong: function wasn't exported, so consumers couldn't call it.
- Fixes: added `module.exports = removeDuplicates`.
- Topics to learn: Node module exports and function scope.
*/
