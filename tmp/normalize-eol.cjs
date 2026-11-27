const fs = require('fs');
const target = 'apps/web/app/api/[...slug]/route.ts';
const src = fs.readFileSync(target, 'utf8');
const normalized = src.replace(/\r\n/g, '\n').replace(/\r/g, '');
fs.writeFileSync(target, normalized.replace(/\n/g, '\r\n'));
console.log('stray CR removed:', (src.match(/\r\r\n/g) || []).length);
