const test = require('node:test');
const assert = require('node:assert');
const K = require('../src/core.js');
const { figure, at, base } = require('./cases.js');

test('物差しの換算：眉〜あご 240px / 12cm = 20px/cm', () => {
  const ctx = K.makeContext(figure());
  assert.strictEqual(ctx.pxPerCm, 20);
  assert.strictEqual(ctx.anchors.shoulder, 5);
  assert.strictEqual(ctx.anchors.clavicle, 9);
  assert.strictEqual(ctx.anchors.chest, 21);
});

test('物差しを直すと目安も変わる', () => {
  const ctx = K.makeContext(figure(), { browToChinCm: 15 });
  assert.strictEqual(ctx.pxPerCm, 16);
  assert.strictEqual(ctx.anchors.shoulder, 100 / 16);
});

test('長さの呼び名', () => {
  const lm = figure();
  const ctx = K.makeContext(lm);
  const t = (a, cm) => K.describeLength(ctx, at(lm, a, cm)).text;
  assert.strictEqual(t('chin', -3), 'あご上 3cm（ショート）');
  assert.strictEqual(t('chin', 0), 'あごちょうど（ショートボブ）');
  assert.strictEqual(t('shoulder', -1), '肩上 1cm（ボブ）');
  assert.strictEqual(t('shoulder', 1), '肩下 1cm（ミディアム）');
  assert.strictEqual(t('clavicle', 0), '鎖骨ちょうど（ミディアム）');
  assert.strictEqual(t('clavicle', 5), '鎖骨下 5cm（セミロング）');
  assert.strictEqual(t('chest', 0), '胸ちょうど（セミロング）');
  assert.strictEqual(t('chest', 1), '胸下 1cm（ロング）');
});

test('1cm 未満は丸める（0.4cm は「ちょうど」、0.6cm は 1cm）', () => {
  const lm = figure();
  const ctx = K.makeContext(lm);
  assert.strictEqual(K.describeLength(ctx, at(lm, 'clavicle', 0.4)).text, '鎖骨ちょうど（ミディアム）');
  assert.strictEqual(K.describeLength(ctx, at(lm, 'clavicle', 0.6)).text, '鎖骨下 1cm（セミロング）');
});

test('前髪', () => {
  const lm = figure();
  const ctx = K.makeContext(lm);
  assert.strictEqual(K.describeBang(ctx, 'blunt', at(lm, 'brow', 0)).text, '眉ちょうど・ぱっつん');
  assert.strictEqual(K.describeBang(ctx, 'seethrough', at(lm, 'brow', 1)).text, '眉下 1cm・シースルーバング');
  assert.strictEqual(K.describeBang(ctx, 'side', at(lm, 'eye', 0)).text, '目にかかる長さ・流し前髪');
  assert.strictEqual(K.describeBang(ctx, 'none', 0).text, '前髪なし');
});

test('段：あごより上から入れるとハイレイヤー、グラデーション', () => {
  const lm = figure();
  const ctx = K.makeContext(lm);
  assert.match(K.describeLayer(ctx, 'layer', at(lm, 'chin', -2), false).text, /^ハイレイヤー（あご上 2cmから段）$/);
  assert.match(K.describeLayer(ctx, 'grad', at(lm, 'shoulder', 0), false).text, /^グラデーション（肩ちょうどから/);
  assert.strictEqual(K.describeLayer(ctx, 'none', 0, true).text, '段なし（ワンレングス）・顔まわりレイヤー');
});

test('トーン', () => {
  assert.strictEqual(K.describeTone(null), null);
  assert.match(K.describeTone(5).text, /地毛に近い/);
  assert.match(K.describeTone(10).text, /やや明るめ/);
  assert.match(K.describeTone(12).text, /透明感/);
});

test('目印が足りない・おかしいときは票を出さない', () => {
  assert.strictEqual(K.buildTicket({ landmarks: {} }).ok, false);
  const lm = figure();
  lm.shoulderL.y = lm.shoulderR.y = 400;
  const t = K.buildTicket(Object.assign(base(lm), { lengthY: 600 }));
  assert.strictEqual(t.ok, false);
  assert.ok(t.errors[0].includes('肩'));
});

test('肩が傾いていると注意を出す', () => {
  const lm = figure();
  lm.shoulderL.y = 500;
  const ctx = K.makeContext(lm);
  assert.ok(ctx.ok);
  assert.ok(ctx.warnings.some(w => w.includes('左右')));
});

test('前髪が長さより下・段が長さより下なら注意', () => {
  const lm = figure();
  const t = K.buildTicket(Object.assign(base(lm), {
    lengthY: at(lm, 'chin', -2),
    bang: { style: 'blunt', y: at(lm, 'chin', 0) },
    layer: { type: 'layer', y: at(lm, 'shoulder', 0) }
  }));
  assert.ok(t.warnings.some(w => w.includes('前髪')));
  assert.ok(t.warnings.some(w => w.includes('段')));
});

test('理由と「変えない所」をメモに残し、目安の注意を必ず付ける', () => {
  const lm = figure();
  const t = K.buildTicket(Object.assign(base(lm), { lengthY: at(lm, 'shoulder', 0), reason: '朝に結びたい', same: '顔まわりの長さ' }));
  assert.ok(t.text.includes('こうしたい理由：朝に結びたい'));
  assert.ok(t.text.includes('ここだけは変えないでほしい：顔まわりの長さ'));
  assert.ok(t.text.includes('cm は写真からの目安'));
});
