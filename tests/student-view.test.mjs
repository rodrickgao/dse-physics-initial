import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { createApi } from '../server/api.mjs';

test('student view requires a current admin session and does not change either student account', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'dse-student-view-'));
  const service = createApi({ directory, membershipEnabled: false, adminKey: 'local-view-test' });
  const server = createServer((req, res) => service.handler(req, res, () => { res.writeHead(404).end(); }));
  const db = new DatabaseSync(join(directory, 'students.sqlite'), { readOnly: true });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  function client() {
    const jar = new Map();
    const call = (path, body, method = body === undefined ? 'GET' : 'POST') => new Promise((resolve, reject) => {
      const req = request({ port, host: '127.0.0.1', path: '/api/' + path, method, agent: false, headers: {
        Cookie: [...jar.entries()].map(entry => entry.join('=')).join('; '),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      } }, res => {
        let text = '';
        res.setEncoding('utf8');
        res.on('data', chunk => { text += chunk; });
        res.on('end', () => {
          for (const value of res.headers['set-cookie'] || []) {
            const [name, token] = value.split(';')[0].split('=');
            jar.set(name, token);
          }
          resolve({ status: res.statusCode, value: text ? JSON.parse(text) : null, headers: res.headers });
        });
      });
      req.on('error', error => reject(new Error(`${method} ${path}: ${error.message}`, { cause: error })));
      req.end(body === undefined ? undefined : JSON.stringify(body));
    });
    return { call, jar };
  }
  async function student(email) {
    const account = client();
    const sent = await account.call('auth/code', { email });
    const result = await account.call('auth/verify', { email, code: sent.value.developmentCode });
    assert.equal(result.status, 200);
    const profile = await account.call('profile', { nickname: email.split('@')[0], grade: '中五', target: '5', password: 'Local-view-123', confirmPassword: 'Local-view-123' }, 'PUT');
    assert.equal(profile.status, 200);
    return { ...account, id: result.value.user.id };
  }
  const state = table => db.prepare('SELECT * FROM ' + table + ' ORDER BY rowid').all();
  try {
    const a = await student('first-view@local.test');
    const b = await student('second-view@local.test');
    const key = 'ex-502-1';
    assert.equal((await a.call('mistakes', { key, marked: true }, 'PUT')).status, 200);
    assert.equal((await a.call('activity', { eventId: crypto.randomUUID(), action: 'question_view', target: key })).status, 200);
    const visited = 'tb-201-12';
    assert.equal((await a.call('page-visits', { visitId: crypto.randomUUID(), target: 'exercises?question=' + visited, durationMs: 0 })).status, 200);
    assert.equal((await a.call('focus', { sessions: [{ id: 'read', elapsedMs: 65000 }] }, 'PUT')).status, 200);
    assert.equal((await a.call('tutoring', { kind: 'question', reference: key, message: 'Question for the teacher.' })).status, 200);
    const route = (id, name) => `admin/student-view/${id}/${name}`;
    const profileRoute = route(a.id, 'auth/session');
    assert.equal((await client().call(profileRoute)).status, 401);
    assert.equal((await a.call(profileRoute)).status, 401);

    const admin = client();
    assert.equal((await admin.call('admin/login', { key: 'local-view-test' })).status, 200);
    admin.jar.set('dse_session', b.jar.get('dse_session'));
    assert.equal((await admin.call(route(a.id, 'weak-topics?language=eng'))).status, 200);
    const tables = ['users', 'sessions', 'mistakes', 'mastered', 'mistake_archive', 'events', 'learning_activity', 'page_visits', 'focus_sessions', 'weak_topic_reviews', 'tutoring_questions'];
    const before = tables.map(state);
    const profile = await admin.call(profileRoute);
    assert.equal(profile.status, 200);
    assert.equal(profile.value.user.id, a.id);
    assert.equal(profile.value.lastQuestion, visited);
    assert.equal(profile.value.focusMinutes, 1);
    assert.ok(!('hasPassword' in profile.value.user));
    assert.equal(profile.headers['set-cookie'], undefined);
    assert.match(profile.headers['cache-control'], /no-store/);
    assert.equal((await admin.call('auth/session')).value.user.id, b.id);
    assert.equal((await admin.call(route(a.id, 'mistakes'))).value.mistakes[key].chapterCode, '502');
    assert.deepEqual((await admin.call(route(b.id, 'mistakes'))).value.mistakes, {});
    assert.ok((await admin.call(route(a.id, 'content/question?id=' + key))).value.question);
    assert.equal((await admin.call(route(a.id, 'content/mistake-summary'))).value.orderedKeys[0], key);
    assert.equal((await admin.call(route(a.id, 'tutoring'))).value.rows.length, 1);
    assert.equal((await admin.call(route(b.id, 'tutoring'))).value.rows.length, 0);
    assert.equal((await admin.call(route(999999, 'auth/session'))).status, 404);
    assert.equal((await admin.call(route(a.id, 'mistakes?studentId=' + b.id))).status, 400);
    assert.equal((await admin.call(route(a.id, 'admin/export'))).status, 404);
    for (const [action, method] of [['progress', 'PUT'], ['mistakes/trash', 'POST'], ['profile', 'PATCH'], ['tutoring', 'DELETE'], ['auth/logout', 'POST']]) {
      const denied = await admin.call(route(a.id, action), {}, method);
      assert.equal(denied.status, 405);
      assert.equal(denied.headers.allow, 'GET');
    }
    assert.deepEqual(tables.map(state), before);
    assert.ok(!state('content_limits').some(row => row.bucket.startsWith(`u:${a.id}:`)));
    assert.equal((await admin.call('admin/logout', {})).status, 200);
    assert.equal((await admin.call(profileRoute)).status, 401);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    db.close();
    service.close();
    rmSync(directory, { recursive: true });
  }
});
