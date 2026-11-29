/* kamigata core: 線の位置（画像の px）を、美容室で通じる言葉に直す。
 * ブラウザ（window.Kamigata）と Node（require）の両方で動く。通信・保存はしない。 */
(function (root) {
  'use strict';

  // 物差しの初期値。どれも仮の値（研究メモ 10 章）。画面で直せる。
  var DEFAULT_RULERS = {
    browToChinCm: 12,        // 眉〜あご先
    shoulderToClavicleCm: 4, // 肩の線〜鎖骨
    clavicleToChestCm: 12,   // 鎖骨〜胸
    browToEyeCm: 2.5         // 眉〜目
  };

  var NAMES = { brow: '眉', eye: '目', chin: 'あご', shoulder: '肩', clavicle: '鎖骨', chest: '胸' };

  var LENGTH_ANCHORS = ['chin', 'shoulder', 'clavicle', 'chest'];
  var BANG_ANCHORS = ['brow', 'eye'];
  var LAYER_ANCHORS = ['brow', 'chin', 'shoulder', 'clavicle', 'chest'];

  var BANG_STYLES = {
    none: '前髪なし',
    blunt: 'ぱっつん',
    seethrough: 'シースルーバング',
    side: '流し前髪'
  };

  var VOLUME = {
    1: 'かなり軽く（しっかりすく）',
    2: '軽め（少しすく）',
    3: 'ふつう',
    4: '重め（あまりすかない）',
    5: '重いまま（すかない）'
  };

  function num(v) { return typeof v === 'number' && isFinite(v); }

  function mergeRulers(r) {
    var out = {};
    for (var k in DEFAULT_RULERS) {
      out[k] = (r && num(r[k]) && r[k] > 0) ? r[k] : DEFAULT_RULERS[k];
    }
    return out;
  }

  function round1(x) { return Math.round(x * 10) / 10; }

  /* 目印を確かめ、cm への換算に使う文脈を作る。
   * landmarks: { brow:{x,y}, chin:{x,y}, shoulderL:{x,y}, shoulderR:{x,y} }（画像の px） */
  function makeContext(landmarks, rulers) {
    var R = mergeRulers(rulers);
    var errors = [];
    var warnings = [];
    var lm = landmarks || {};
    var need = [['brow', '眉'], ['chin', 'あご先'], ['shoulderL', '左肩'], ['shoulderR', '右肩']];
    for (var i = 0; i < need.length; i++) {
      var p = lm[need[i][0]];
      if (!p || !num(p.y)) errors.push(need[i][1] + 'の位置がまだありません。');
    }
    if (errors.length) return { ok: false, errors: errors, warnings: warnings, rulers: R };

    var facePx = lm.chin.y - lm.brow.y;
    if (facePx <= 0) {
      errors.push('あごが眉より上（または同じ高さ）にあります。眉とあごを押し直してください。');
      return { ok: false, errors: errors, warnings: warnings, rulers: R };
    }
    if (facePx < 30) {
      errors.push('顔が小さすぎて目安が出せません（眉〜あごが ' + Math.round(facePx) + 'px）。顔が大きく写った写真を使ってください。');
      return { ok: false, errors: errors, warnings: warnings, rulers: R };
    }
    var pxPerCm = facePx / R.browToChinCm;
    var shoulderY = (lm.shoulderL.y + lm.shoulderR.y) / 2;
    if (shoulderY <= lm.chin.y) {
      errors.push('肩があごより上にあります。肩を押し直してください。');
      return { ok: false, errors: errors, warnings: warnings, rulers: R };
    }
    var tiltCm = Math.abs(lm.shoulderL.y - lm.shoulderR.y) / pxPerCm;
    if (tiltCm > 1.5) {
      warnings.push('肩の高さが左右で約 ' + round1(tiltCm) + 'cm 違います。体をまっすぐにして撮ると、目安が合いやすくなります。');
    }
    var shoulderCm = (shoulderY - lm.chin.y) / pxPerCm;
    if (shoulderCm < 2 || shoulderCm > 15) {
      warnings.push('あご〜肩が約 ' + round1(shoulderCm) + 'cm になりました。押した位置か、物差し（眉〜あご）を確かめてください。');
    }

    // 目印の位置（あご先からの cm。下が正）
    var anchors = {
      brow: -R.browToChinCm,
      eye: -R.browToChinCm + R.browToEyeCm,
      chin: 0,
      shoulder: shoulderCm,
      clavicle: shoulderCm + R.shoulderToClavicleCm,
      chest: shoulderCm + R.shoulderToClavicleCm + R.clavicleToChestCm
    };
    return {
      ok: true, errors: errors, warnings: warnings, rulers: R,
      pxPerCm: pxPerCm, chinY: lm.chin.y, anchors: anchors
    };
  }

  function toCm(ctx, yPx) { return (yPx - ctx.chinY) / ctx.pxPerCm; }
  function toPx(ctx, cm) { return ctx.chinY + cm * ctx.pxPerCm; }

  /* 目印＋cm → 画像の px（線を言葉から置くとき、図に描くときに使う） */
  function resolve(ctx, anchor, offsetCm) {
    return toPx(ctx, ctx.anchors[anchor] + (offsetCm || 0));
  }

  /* いちばん近い目印からの距離で言う。1cm 単位に丸める（それより細かい精度はない）。 */
  function nearest(ctx, cm, keys) {
    var best = null;
    for (var i = 0; i < keys.length; i++) {
      var d = cm - ctx.anchors[keys[i]];
      if (best === null || Math.abs(d) < Math.abs(best.raw)) best = { anchor: keys[i], raw: d };
    }
    var r = Math.round(best.raw);
    if (r === 0) r = 0; // -0 を 0 に
    var name = NAMES[best.anchor];
    var text = r === 0 ? name + 'ちょうど' : name + (r < 0 ? '上 ' : '下 ') + Math.abs(r) + 'cm';
    return { anchor: best.anchor, offset: r, rawOffset: best.raw, cm: cm, text: text };
  }

  /* 長さの呼び名（研究メモ 9 章。境目は記事によって少し違う） */
  function lengthCategory(ctx, cmRounded) {
    var a = ctx.anchors;
    if (cmRounded < 0) return 'ショート';
    if (cmRounded <= 2) return 'ショートボブ';
    if (cmRounded <= a.shoulder + 1e-9) return 'ボブ';
    if (cmRounded <= a.clavicle + 1e-9) return 'ミディアム';
    if (cmRounded <= a.chest + 1e-9) return 'セミロング';
    return 'ロング';
  }

  function describeLength(ctx, yPx) {
    var n = nearest(ctx, toCm(ctx, yPx), LENGTH_ANCHORS);
    var shown = ctx.anchors[n.anchor] + n.offset;
    n.category = lengthCategory(ctx, shown);
    n.text = n.text + '（' + n.category + '）';
    return n;
  }

  function describeKeep(ctx, yPx) {
    var n = nearest(ctx, toCm(ctx, yPx), LENGTH_ANCHORS);
    n.text = n.text + '（これより短くしない）';
    return n;
  }

  function describeBang(ctx, style, yPx) {
    if (!style || style === 'none' || !BANG_STYLES[style]) {
      return { style: 'none', text: '前髪なし' };
    }
    var n = nearest(ctx, toCm(ctx, yPx), BANG_ANCHORS);
    var pos = n.text;
    if (n.anchor === 'eye' && n.offset === 0) pos = '目にかかる長さ';
    n.style = style;
    n.text = pos + '・' + BANG_STYLES[style];
    return n;
  }

  function describeLayer(ctx, type, yPx, faceFraming) {
    var parts = [];
    var n = null;
    if (type === 'layer' || type === 'grad') {
      n = nearest(ctx, toCm(ctx, yPx), LAYER_ANCHORS);
      var shown = ctx.anchors[n.anchor] + n.offset;
      if (type === 'layer') {
        parts.push((shown <= 0 ? 'ハイレイヤー' : 'ローレイヤー') + '（' + n.text + 'から段）');
      } else {
        parts.push('グラデーション（' + n.text + 'から。段の幅は狭く、重さは下に）');
      }
    } else {
      parts.push('段なし（ワンレングス）');
    }
    if (faceFraming) parts.push('顔まわりレイヤー');
    var out = n || {};
    out.type = type || 'none';
    out.text = parts.join('・');
    return out;
  }

  function describeTone(tone) {
    if (!num(tone)) return null;
    var t = Math.round(tone);
    var word;
    if (t <= 4) word = 'かなり暗め';
    else if (t <= 6) word = '地毛に近い';
    else if (t <= 8) word = '自然な栗色';
    else if (t <= 10) word = 'やや明るめ';
    else if (t <= 12) word = '透明感の出る明るさ';
    else word = 'かなり明るい（できるかは美容師に相談）';
    return { tone: t, text: t + ' トーン（' + word + '）' };
  }

  /* state: { landmarks, rulers, lengthY, keepY|null, bang:{style,y}, layer:{type,y,face},
   *          volume:1..5, tone:number|null, curly:bool, reason:'', same:'' } */
  function buildTicket(state) {
    var ctx = makeContext(state.landmarks, state.rulers);
    var res = { ok: ctx.ok, errors: ctx.errors.slice(), warnings: ctx.warnings.slice(), items: [], notes: [], text: '', ctx: ctx };
    if (!ctx.ok) return res;

    if (!num(state.lengthY)) {
      res.ok = false;
      res.errors.push('長さの線がまだありません。');
      return res;
    }
    var len = describeLength(ctx, state.lengthY);
    res.items.push({ key: 'length', label: '長さ', text: len.text, d: len });

    var keep = null;
    if (num(state.keepY)) {
      keep = describeKeep(ctx, state.keepY);
      res.items.push({ key: 'keep', label: '切らない線', text: keep.text, d: keep });
      var shortBy = toCm(ctx, state.keepY) - toCm(ctx, state.lengthY);
      if (shortBy >= 0.5) {
        res.warnings.push('長さの線が、切らない線より短い位置にあります（約 ' + round1(shortBy) + 'cm）。どちらかを直してください。');
      }
    }

    var bangIn = state.bang || {};
    var bang = describeBang(ctx, bangIn.style, bangIn.y);
    res.items.push({ key: 'bang', label: '前髪', text: bang.text, d: bang });
    if (bang.style !== 'none' && num(bangIn.y) && bangIn.y > state.lengthY) {
      res.warnings.push('前髪の線が、長さの線より下にあります。');
    }

    var layIn = state.layer || {};
    var lay = describeLayer(ctx, layIn.type, layIn.y, !!layIn.face);
    res.items.push({ key: 'layer', label: '段', text: lay.text, d: lay });
    if ((lay.type === 'layer' || lay.type === 'grad') && num(layIn.y) && layIn.y >= state.lengthY) {
      res.warnings.push('段の始まりが、長さの線と同じか下にあります。段が入りません。');
    }

    var vol = VOLUME[state.volume] || VOLUME[3];
    res.items.push({ key: 'volume', label: '量感', text: vol });

    var tone = describeTone(state.tone);
    res.items.push({ key: 'color', label: '色', text: tone ? tone.text : '変えない' });

    if (state.curly) res.notes.push('くせ毛です。乾いた状態で長さを見てください（濡れていると長く見えます）。');
    if (state.reason && String(state.reason).trim()) res.notes.push('こうしたい理由：' + String(state.reason).trim());
    if (state.same && String(state.same).trim()) res.notes.push('ここだけは変えないでほしい：' + String(state.same).trim());
    res.notes.push('cm は写真からの目安です（撮る距離・姿勢・くせで変わります）。鏡の前で、線を指で示して確かめてください。');

    res.text = toText(res);
    return res;
  }

  function toText(res) {
    var lines = ['【オーダー票】'];
    for (var i = 0; i < res.items.length; i++) lines.push(res.items[i].label + '：' + res.items[i].text);
    for (var j = 0; j < res.warnings.length; j++) lines.push('注意：' + res.warnings[j]);
    for (var k = 0; k < res.notes.length; k++) lines.push('・' + res.notes[k]);
    return lines.join('\n');
  }

  var api = {
    DEFAULT_RULERS: DEFAULT_RULERS,
    NAMES: NAMES,
    BANG_STYLES: BANG_STYLES,
    VOLUME: VOLUME,
    makeContext: makeContext,
    toCm: toCm,
    toPx: toPx,
    resolve: resolve,
    describeLength: describeLength,
    describeKeep: describeKeep,
    describeBang: describeBang,
    describeLayer: describeLayer,
    describeTone: describeTone,
    buildTicket: buildTicket
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Kamigata = api;
})(this);
