const fs = require('fs');

const files = Array.from({ length: 11 }, (_, i) => `tmp/rebuild-${i + 1}.txt`);
const middle = files.map((f) => fs.readFileSync(f, 'utf8').trim()).join('\n\n');

const target = 'apps/web/app/api/[...slug]/route.ts';
const original = fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n');

const startMarker = "  if (path === 'daily-sadaqah/me') {";
const endMarker = "  if (path.startsWith('admin/donations/') && path.endsWith('/approve')) {";

const start = original.indexOf(startMarker);
const end = original.indexOf(endMarker);
if (start < 0) throw new Error('start marker not found');
if (end < 0) throw new Error('end marker not found');
if (end < start) throw new Error('markers out of order');

fs.writeFileSync('tmp/route-before-rebuild.ts', original);

const rebuilt = original.slice(0, start) + middle + '\n\n' + original.slice(end);
fs.writeFileSync(target, rebuilt.replace(/\n/g, '\r\n'));

const counts = (needle) => rebuilt.split(needle).length - 1;
console.log('replaced chars:', end - start, '-> middle:', middle.length);
console.log('GET:', counts('export async function GET('), 'POST:', counts('export async function POST('));
console.log('braces { }:', counts('{'), counts('}'));
