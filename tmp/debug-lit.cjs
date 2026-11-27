const fs = require('fs');
const src = fs.readFileSync('tmp/patch-route-b2.cjs', 'utf8');
const start = src.indexOf('`  if (path === \'auth/logout\')');
const end = src.indexOf('`', start + 1);
const lit = src.slice(start + 1, end).replace(/\r\n/g, '\n');
const file = fs
  .readFileSync('apps/web/app/api/[...slug]/route.ts', 'utf8')
  .replace(/\r\n/g, '\n');
console.log('included:', file.includes(lit));
const i = file.indexOf("if (path === 'auth/logout')");
const sub = file.slice(i - 2, i - 2 + lit.length);
for (let k = 0; k < Math.min(sub.length, lit.length); k++) {
  if (sub[k] !== lit[k]) {
    console.log('diff at', k);
    console.log('file:', JSON.stringify(sub.slice(Math.max(0, k - 60), k + 60)));
    console.log('lit :', JSON.stringify(lit.slice(Math.max(0, k - 60), k + 60)));
    break;
  }
}
console.log('lenSub', sub.length, 'lenLit', lit.length);
