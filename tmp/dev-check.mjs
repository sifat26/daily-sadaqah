// Quick liveness check for a running dev server: fetches a few pages/endpoints
// and prints status + shell markers. Usage: node tmp/dev-check.mjs <baseUrl>
const base = process.argv[2] || 'http://127.0.0.1:3000';
const targets = ['/', '/donate', '/blood-donors', '/api/projects', '/api/site-content'];

let failures = 0;
for (const target of targets) {
  try {
    const res = await fetch(base + target, { redirect: 'manual' });
    const body = await res.text();
    const isPage = !target.startsWith('/api');
    const markers = isPage
      ? `main-content=${body.includes('main-content')} header=${body.includes('<header')} err=${/Application error|Unhandled Runtime Error/.test(body)}`
      : `${body.slice(0, 90)}`;
    const ok = res.status === 200 && (!isPage || body.includes('main-content'));
    if (!ok) failures += 1;
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${target}  status=${res.status} bytes=${body.length}  ${markers}`);
  } catch (error) {
    failures += 1;
    console.log(`FAIL  ${target}  ${error.message}`);
  }
}
console.log(failures === 0 ? '\nDEV SERVER OK' : `\nDEV SERVER FAILURES: ${failures}`);
process.exit(failures === 0 ? 0 : 1);
