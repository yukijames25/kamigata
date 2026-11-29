// src/app.html に src/core.js を埋め込んで、1 ファイルの index.html を作る。 node build.js
const fs = require('fs');
const path = require('path');
const root = __dirname;
const core = fs.readFileSync(path.join(root, 'src/core.js'), 'utf8');
const tpl = fs.readFileSync(path.join(root, 'src/app.html'), 'utf8');
if (!tpl.includes('/*@@CORE@@*/')) throw new Error('placeholder missing');
const out = tpl.replace('/*@@CORE@@*/', () => core.replace(/<\/script/gi, '<\/script'));
fs.writeFileSync(path.join(root, 'index.html'), out);
console.log('index.html', Buffer.byteLength(out), 'bytes');
