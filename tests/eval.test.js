const test = require('node:test');
const assert = require('node:assert');
const { CASES } = require('./cases.js');

for (const c of CASES) {
  test(`ケース ${c.id}：${c.title}`, () => {
    for (const [name, ok, got] of c.run()) {
      assert.ok(ok, `${name}：実際は「${got}」`);
    }
  });
}
