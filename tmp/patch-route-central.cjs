const fs = require('fs');
const path = require('path');
const { normalize } = require('./patch-range.cjs');

const file = path.join(__dirname, '..', 'apps/web/app/api/[...slug]/route.ts');
const raw = fs.readFileSync(file, 'utf8');
const crlf = raw.includes('\r\n');
let text = normalize(raw);
const report = [];
function step(label, fn) {
  const before = text;
  text = fn(text);
  report.push(`${text === before ? 'MISS' : 'OK  '} [${label}]`);
}

// 1. Drop the per-handler origin/CSRF checks: one central check now covers every
//    mutating request, so leaving these in place would collide on `const crossSite`.
step('strip-per-handler-checks', (src) => {
  const start = src.indexOf('export async function POST(');
  const end = src.indexOf('export async function PATCH(');
  const head = src.slice(0, start);
  const body = src
    .slice(start, end)
    .replace(/[ \t]*const crossSite = rejectCrossSite\(request\);\n[ \t]*if \(crossSite\) return crossSite;\n\n?/g, '')
    .replace(/[ \t]*const csrfError = await requireCsrf\(request\);\n[ \t]*if \(csrfError\) return csrfError;\n\n?/g, '');
  return head + body + src.slice(end);
});

// 2. One origin + CSRF gate for POST, PATCH and PUT (PUT delegates to POST).
step('central-post-gate', (src) =>
  src.replace(
    `export async function POST(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const path = params.slug ? params.slug.join('/') : '';
  const body = await request.json().catch(() => ({}));
`,
    `export async function POST(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const path = params.slug ? params.slug.join('/') : '';
  const body = await request.json().catch(() => ({}));

  if (path === 'auth/logout') return logout(request);

  const gate = await mutationGate(request, path);
  if (gate) return gate;
`
  )
);

step('central-patch-gate', (src) =>
  src.replace(
    `export async function PATCH(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const path = params.slug ? params.slug.join('/') : '';
  const body = await request.json().catch(() => ({}));
`,
    `export async function PATCH(
  request: NextRequest,
  { params }: { params: { slug: string[] } }
) {
  const path = params.slug ? params.slug.join('/') : '';
  const body = await request.json().catch(() => ({}));

  const gate = await mutationGate(request, path);
  if (gate) return gate;
`
  )
);

fs.writeFileSync(file, crlf ? text.replace(/\n/g, '\r\n') : text);
console.log(report.join('\n'));
