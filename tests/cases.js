// docs/EVALUATION.md のケースをそのままコードにしたもの（期待値は文書と同じ）。
const K = require('../src/core.js');

// 絵の人物（600×1000 px）。眉 200、あご 440、肩 540。scale で拡大・縮小する。
function figure(scale = 1) {
  return {
    brow: { x: 300 * scale, y: 200 * scale },
    chin: { x: 300 * scale, y: 440 * scale },
    shoulderL: { x: 150 * scale, y: 540 * scale },
    shoulderR: { x: 450 * scale, y: 540 * scale }
  };
}

// 代役が「目印から何 cm」の位置に線を置く
function at(landmarks, anchor, cm) {
  const ctx = K.makeContext(landmarks);
  return K.resolve(ctx, anchor, cm);
}

function base(lm) {
  return {
    landmarks: lm, keepY: null, bang: { style: 'none' }, layer: { type: 'none' },
    volume: 3, tone: null, curly: false
  };
}

function case1(scale = 1) {
  const lm = figure(scale);
  return Object.assign(base(lm), {
    lengthY: at(lm, 'clavicle', 2),
    bang: { style: 'blunt', y: at(lm, 'brow', -1) }
  });
}

function case2() {
  const lm = figure();
  return Object.assign(base(lm), { lengthY: at(lm, 'shoulder', 0), keepY: at(lm, 'shoulder', 0) });
}

function case2b() {
  const s = case2();
  s.lengthY = at(s.landmarks, 'chin', 2);
  return s;
}

function case3() {
  const lm = figure();
  return Object.assign(base(lm), {
    lengthY: at(lm, 'chin', 1), keepY: at(lm, 'chin', 0), volume: 4
  });
}

function case4() {
  const lm = figure();
  return Object.assign(base(lm), {
    lengthY: at(lm, 'chest', 3),
    layer: { type: 'layer', y: at(lm, 'shoulder', 0), face: true },
    tone: 8, curly: true
  });
}

function item(t, key) { const i = t.items.find(x => x.key === key); return i ? i.text : ''; }
function has(str, parts) { return parts.every(p => str.includes(p)); }

const CASES = [
  {
    id: '1', title: '長さと前髪を数字で頼む', run() {
      const t = K.buildTicket(case1());
      const checks = [
        ['長さ', item(t, 'length') === '鎖骨下 2cm（セミロング）', item(t, 'length')],
        ['前髪', has(item(t, 'bang'), ['眉上 1cm', 'ぱっつん']), item(t, 'bang')],
        ['段', item(t, 'layer') === '段なし（ワンレングス）', item(t, 'layer')],
        ['注意なし', t.warnings.length === 0, t.warnings.join(' / ') || 'なし']
      ];
      return checks;
    }
  },
  {
    id: '2', title: '「結べる長さを残して」', run() {
      const t = K.buildTicket(case2());
      const t2 = K.buildTicket(case2b());
      return [
        ['長さ', item(t, 'length') === '肩ちょうど（ボブ）', item(t, 'length')],
        ['切らない線', has(item(t, 'keep'), ['肩ちょうど', 'これより短くしない']), item(t, 'keep')],
        ['注意なし', t.warnings.length === 0, t.warnings.join(' / ') || 'なし'],
        ['短くされたとき：長さ', item(t2, 'length') === 'あご下 2cm（ショートボブ）', item(t2, 'length')],
        ['短くされたとき：注意', t2.warnings.some(w => w.includes('切らない線より短い')), t2.warnings.join(' / ') || 'なし']
      ];
    }
  },
  {
    id: '3', title: '「あご下のショート」', run() {
      const t = K.buildTicket(case3());
      return [
        ['長さ', item(t, 'length') === 'あご下 1cm（ショートボブ）', item(t, 'length')],
        ['切らない線', item(t, 'keep').includes('あごちょうど'), item(t, 'keep')],
        ['前髪', item(t, 'bang') === '前髪なし', item(t, 'bang')],
        ['量感', item(t, 'volume').includes('重め'), item(t, 'volume')],
        ['注意なし', t.warnings.length === 0, t.warnings.join(' / ') || 'なし']
      ];
    }
  },
  {
    id: '4', title: 'ロング・顔まわり・色・くせ毛', run() {
      const t = K.buildTicket(case4());
      return [
        ['長さ', item(t, 'length') === '胸下 3cm（ロング）', item(t, 'length')],
        ['段', has(item(t, 'layer'), ['ローレイヤー', '肩ちょうどから', '顔まわりレイヤー']), item(t, 'layer')],
        ['色', has(item(t, 'color'), ['8 トーン', '自然な栗色']), item(t, 'color')],
        ['くせ毛メモ', t.notes.some(n => n.includes('乾いた状態で長さを見て')), t.notes[0]]
      ];
    }
  },
  {
    id: '5', title: '押し直し・写真の大きさ・おかしな入力', run() {
      const ref = K.buildTicket(case1()).text;
      const half = K.buildTicket(case1(0.5)).text;
      const dbl = K.buildTicket(case1(2)).text;
      const j3 = jitter(3, 500);
      const j8 = jitter(8, 500);
      const bad = case1();
      bad.landmarks.chin = { x: 300, y: 150 };
      const tb = K.buildTicket(bad);
      return [
        ['0.5 倍で同じ票', half === ref, half === ref ? '一致' : '不一致'],
        ['2 倍で同じ票', dbl === ref, dbl === ref ? '一致' : '不一致'],
        ['±3px 押し直しで最大のずれ < 1cm', j3.maxShift < 1,
          `最大 ${j3.maxShift.toFixed(2)}cm、文が変わった回数 ${j3.changed}/500`],
        ['（参考）±8px', true, `最大 ${j8.maxShift.toFixed(2)}cm、文が変わった回数 ${j8.changed}/500`],
        ['あごが眉より上でエラー', !tb.ok && tb.errors.some(e => e.includes('あご')) && tb.items.length === 0, tb.errors.join(' / ')]
      ];
    }
  }
];

// 乱数を固定した押し直し（線は動かさず、目印だけがずれる）
function jitter(px, n) {
  let seed = 12345;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const s = case1();
  const ctx0 = K.makeContext(s.landmarks);
  const base = K.toCm(ctx0, s.lengthY) - ctx0.anchors.clavicle; // 丸める前の「鎖骨から何 cm」
  const refText = K.describeLength(ctx0, s.lengthY).text;
  let maxShift = 0, changed = 0;
  for (let i = 0; i < n; i++) {
    const lm = {};
    for (const k of Object.keys(s.landmarks)) {
      lm[k] = { x: s.landmarks[k].x, y: s.landmarks[k].y + (rnd() * 2 - 1) * px };
    }
    const ctx = K.makeContext(lm);
    const d = K.describeLength(ctx, s.lengthY);
    const off = K.toCm(ctx, s.lengthY) - ctx.anchors.clavicle;
    maxShift = Math.max(maxShift, Math.abs(off - base));
    if (d.text !== refText) changed++;
  }
  return { maxShift, changed };
}

module.exports = { CASES, figure, at, base, case1, case2, case3, case4, jitter };
