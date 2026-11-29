// 代役テストを実行し、ケースごとの結果を表で出す。 node tests/run_eval.js
const { CASES } = require('./cases.js');

let passed = 0;
for (const c of CASES) {
  const checks = c.run();
  const ok = checks.every(x => x[1]);
  if (ok) passed++;
  console.log(`\nケース ${c.id}：${c.title}  → ${ok ? 'PASS' : 'FAIL'}`);
  for (const [name, good, got] of checks) console.log(`  [${good ? 'ok' : 'NG'}] ${name}：${got}`);
}
console.log(`\n合格 ${passed}/${CASES.length}`);
process.exitCode = passed === CASES.length ? 0 : 1;
