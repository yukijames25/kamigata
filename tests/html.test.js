// index.html が「通信なし・保存なし」で作られているかを、ファイルの中身で確かめる。
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const core = fs.readFileSync(path.join(__dirname, '..', 'src', 'core.js'), 'utf8');

test('index.html は最新の core.js を含む（node build.js 済み）', () => {
  assert.ok(html.includes(core), 'node build.js を実行してください');
});

test('CSP で通信を止めている', () => {
  const m = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
  assert.ok(m);
  assert.match(m[1], /default-src 'none'/);
  assert.match(m[1], /connect-src 'none'/);
  assert.match(m[1], /form-action 'none'/);
});

test('外部の URL・通信の API・保存の API を使っていない', () => {
  assert.doesNotMatch(html, /https?:\/\//);
  for (const w of ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket', 'EventSource',
                   'localStorage', 'sessionStorage', 'indexedDB', 'document.cookie', 'getUserMedia', 'serviceWorker']) {
    assert.ok(!html.includes(w), w);
  }
  assert.doesNotMatch(html, /<(img|link|iframe|object|embed)\b[^>]*\s(src|href)=/i);
});
