import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { createApi } from '../server/api.mjs';
import { createProductionServer, productionConfig } from '../server/production.mjs';

function fetchLocal(server, path, { body, headers = {}, method = body ? 'POST' : 'GET' } = {}) {
  return new Promise((done, reject) => {
    const req = request({ host: '127.0.0.1', port: server.address().port, path, method, headers: { host: 'study.example.com', ...(body ? { 'content-type': 'application/json' } : {}), ...headers } }, res => {
      let text = ''; res.setEncoding('utf8'); res.on('data', chunk => text += chunk); res.on('end', () => done({ status: res.statusCode, headers: res.headers, text }));
    }); req.on('error', reject); req.end(body ? JSON.stringify(body) : undefined);
  });
}

test('public production server protects accounts and premium files while serving both entries', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'dse-production-'));
  const delivered = [];
  const api = createApi({ directory, adminKey: 'production-test-only', publicOrigins: ['https://study.example.com'], secureCookies: true, trustProxy: true, mailer: async (email, code) => delivered.push({ email, code }) });
  const server = createProductionServer({ api, origins: ['https://study.example.com'] });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  try {
    for (const path of ['/', '/admin.html']) assert.equal((await fetchLocal(server, path)).status, 200, path);
    assert.equal((await fetchLocal(server, '/admin/')).headers.location, '/admin.html');
    assert.equal((await fetchLocal(server, '/api/auth/session')).status, 200);
    const math = '/math/past-papers';
    const dataPaths = [`${math}/bank.js`, `${math}/text-bank.js`];
    const removedPdfPath = `${math}/originals/zh-2025-P1.pdf`;
    for (const path of [math, `${math}/`, `${math}/index.html`]) {
      const response = await fetchLocal(server, path);
      assert.equal(response.status, 302, path);
      assert.equal(response.headers.location, '/#home');
      assert.match(response.headers['cache-control'], /no-store/);
    }
    for (const path of [...dataPaths, removedPdfPath, `${math}/%74ext-bank.js`, `${math}/vendor/katex/katex.min.js`]) {
      assert.equal((await fetchLocal(server, path)).status, 401, path);
      assert.equal((await fetchLocal(server, path, { method: 'HEAD' })).status, 401, path);
    }
    assert.equal((await fetchLocal(server, '/server-data/math-papers/text-bank.js')).status, 404);
    assert.equal((await fetchLocal(server, '/', { headers: { host: 'attacker.example' } })).status, 403);
    assert.equal((await fetchLocal(server, '/api/auth/code', { body: { email: 'student@example.com' }, headers: { origin: 'https://attacker.example' } })).status, 403);
    assert.equal((await fetchLocal(server, '/api/auth/code', { body: { email: 'student@example.com' }, headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
    assert.equal(delivered.length, 0);
    for (const path of ['/.env.local', '/.local/students.sqlite', '/server/api.mjs', '/%2eenv.local', '/%2e%2e/.env.local', '/assets/../../.env.local', '/downloads/chn/knowledge.pdf', '/node_modules/nodemailer/package.json']) assert.notEqual((await fetchLocal(server, path)).status, 200, path);
    for (const path of ['/api/admin/stats', '/api/admin/orders', '/api/admin/question-stats/export', '/api/premium/network', '/api/mistakes']) assert.equal((await fetchLocal(server, path)).status, 401, path);
    const sent = await fetchLocal(server, '/api/auth/code', { body: { email: 'student@example.com' }, headers: { origin: 'https://study.example.com' } });
    assert.equal(sent.status, 200); assert.equal(JSON.parse(sent.text).developmentCode, undefined); assert.equal(delivered.length, 1);
    const login = await fetchLocal(server, '/api/auth/verify', { body: { email: 'student@example.com', code: delivered[0].code } });
    assert.equal(login.status, 200); assert.match(login.headers['set-cookie'][0], /; Secure/); assert.match(login.headers['set-cookie'][0], /HttpOnly/);
    assert.equal((await fetchLocal(server, '/api/admin/question-stats/export', { headers: { cookie: login.headers['set-cookie'][0].split(';')[0] } })).status, 403);
    const student = { cookie: login.headers['set-cookie'][0].split(';')[0] };
    const mathRedirect = await fetchLocal(server, `${math}?from=home`, { headers: student });
    assert.equal(mathRedirect.status, 308);
    assert.equal(mathRedirect.headers.location, `${math}/?from=home`);
    const mathPage = await fetchLocal(server, `${math}/`, { headers: student });
    assert.equal(mathPage.status, 200);
    assert.match(mathPage.text, /DSE 數學真題庫/);
    assert.match(mathPage.headers['cache-control'], /private, no-store/);
    const bank = (await fetchLocal(server, dataPaths[0], { headers: student })).text;
    assert.match(bank, /^window\.mathPapers = /);
    assert.doesNotMatch(bank, /\.pdf|sourcePage/);
    for (const path of dataPaths.slice(1)) {
      const response = await fetchLocal(server, path, { method: 'HEAD', headers: student });
      assert.equal(response.status, 200, path);
      assert.match(response.headers['content-type'], /^application\/javascript/);
      assert.equal(response.text, '');
    }
    for (const method of ['GET', 'HEAD']) {
      assert.equal((await fetchLocal(server, removedPdfPath, { method, headers: student })).status, 404);
    }
    const logout = await fetchLocal(server, '/api/auth/logout', { body: {}, headers: student });
    assert.match(logout.headers['set-cookie'][0], /; Secure/);
    assert.equal((await fetchLocal(server, `${math}/`, { headers: student })).status, 302);
    assert.equal((await fetchLocal(server, dataPaths[0], { headers: student })).status, 401);
    const paper = await fetchLocal(server, '/text-papers/2025-eng.json');
    assert.equal(paper.status, 404);
    assert.equal((await fetchLocal(server, '/knowledge-network-data.js')).text, 'window.DSE_KNOWLEDGE_NETWORK={};');
    const admin = await fetchLocal(server, '/api/admin/login', { body: { key: 'production-test-only' } });
    assert.equal(admin.status, 200); assert.match(admin.headers['set-cookie'][0], /^dse_admin_session=.*; Secure$/);
    const exported = await fetchLocal(server, '/api/admin/question-stats/export', { headers: { cookie: admin.headers['set-cookie'][0].split(';')[0] } });
    assert.equal(exported.status, 200);
    const workbook = JSON.parse(exported.text);
    assert.equal(workbook.filename, '逐题统计.xlsx'); assert.equal(workbook.count, 0);
    assert.equal(Buffer.from(workbook.base64, 'base64').subarray(0, 2).toString(), 'PK');
  } finally { await new Promise(done => server.close(done)); api.close(); rmSync(directory, { recursive: true, force: true }); }
});

test('production cannot silently enable local verification codes or insecure origins', () => {
  assert.throws(() => productionConfig({}), /HTTPS/);
  assert.throws(() => productionConfig({ PUBLIC_ORIGINS: 'http://study.example.com' }), /HTTPS/);
  assert.throws(() => productionConfig({ PUBLIC_ORIGINS: 'https://study.example.com', DSE_DATA_DIR: '/var/data' }), /SMTP_HOST/);
  assert.throws(() => createApi({ secureCookies: true, publicOrigins: ['https://study.example.com'] }), /email delivery/);
});

test('security alert delivery and bans use the production origin, cookie and trusted client address', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'dse-production-security-'));
  const origin = 'https://study.example.com';
  const accessHeaders = { origin, 'x-forwarded-for': '192.0.2.1, 198.51.100.12' };
  const codes = new Map(), alerts = [];
  const api = createApi({
    directory, adminKey: 'production-security-test', publicOrigins: [origin], secureCookies: true, trustProxy: true,
    mailer: async (email, code) => { codes.set(email, code); }, contentLimits: { detail: 1 },
    securityMailer: async message => { alerts.push(message); }, securityFrom: 'support@example.com', securityOrigin: origin
  });
  const server = createProductionServer({ api, origins: [origin] });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const send = (path, body, cookie, headers) => fetchLocal(server, path, {
    body, headers: { ...accessHeaders, ...headers, ...(cookie && { cookie }) }
  });
  const email = 'fixture@example.com';
  const question = '/api/content/question?id=2025%7Cpaper-1a%7C1';
  try {
    assert.equal((await send('/api/auth/code', { email })).status, 200);
    const login = await send('/api/auth/verify', { email, code: codes.get(email) });
    assert.match(login.headers['set-cookie'][0], /; Secure$/);
    const student = login.headers['set-cookie'][0].split(';')[0];
    assert.equal((await send(question, undefined, student)).status, 200);
    assert.equal((await send(question, undefined, student)).status, 429);
    const adminLogin = await send('/api/admin/login', { key: 'production-security-test' });
    const admin = adminLogin.headers['set-cookie'][0].split(';')[0];
    const result = await send('/api/admin/security-alerts', undefined, admin);
    const [alert] = JSON.parse(result.text).rows;
    assert.equal(alert.evidence.ip, '198.51.100.12');
    assert.equal(alert.mailStatus, 'sent');
    assert.equal(alerts.length, 1);
    assert.ok(alerts[0].text.includes(origin + '/admin.html#security?alert=' + alert.id));
    const action = { id: alert.id, action: 'ban' };
    assert.equal((await send('/api/admin/security-alerts/review', action, admin, { 'sec-fetch-site': 'cross-site' })).status, 403);
    assert.equal((await send('/api/admin/security-alerts/review', action, admin)).status, 200);
    assert.equal(JSON.parse((await send('/api/auth/session', undefined, student)).text).user, null);
  } finally {
    await new Promise(done => server.close(done));
    api.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('maintenance permits health checks but blocks all student and admin activity', async () => {
  const server = createProductionServer({ api: { handler: () => { throw new Error('API must not run'); } }, origins: ['https://study.example.com'], maintenance: true });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  try {
    assert.equal((await fetchLocal(server, '/healthz')).status, 200);
    for (const path of ['/', '/admin.html', '/api/auth/session']) assert.equal((await fetchLocal(server, path)).status, 503);
  } finally { await new Promise(done => server.close(done)); }
});
