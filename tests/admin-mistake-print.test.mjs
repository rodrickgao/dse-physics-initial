import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';
import test from 'node:test';
import { fixture } from '../scripts/deep-test-fixture.mjs';
import { questions } from '../server/catalog.mjs';
import { MISTAKE_PRINT_BATCH_SIZE } from '../src/lib/access-policy.js';

const printedKeys = (html) => [...html.matchAll(/data-question="([^"]+)"/g)].map(match => match[1]);

test('admin print reads only the selected student’s current mistakes in either format', async () => {
  const f = await fixture('admin-mistake-print', { qdnaDirectory: undefined });
  try {
    const admin = f.client();
    const student = f.client();
    const other = f.client();
    assert.equal((await admin.call('admin/login', { key:'isolated-deep-test-key' })).status, 200);
    const owner = await f.register(student, 'print-owner@example.com', 'A < B');
    const second = await f.register(other, 'print-other@example.com', 'Other student');
    const active = ['ex-502-1', 'tb-201-1', '2025|paper-1a|1'];
    const mastered = 'tb-201-2';
    const removed = 'tb-201-3';
    const otherMistake = 'tb-201-4';
    assert.equal((await student.call('progress', { keys: [...active, mastered, removed], status:'mistake' }, 'PUT')).status, 200);
    assert.equal((await student.call('progress', { keys: [mastered], status:'mastered' }, 'PUT')).status, 200);
    assert.equal((await student.call('mistakes', { key: removed, marked:false }, 'PUT')).status, 200);
    assert.equal((await other.call('mistakes', { key: otherMistake, marked:true }, 'PUT')).status, 200);
    const before = (await student.call('mistakes')).data;

    const route = 'admin/student-mistakes/print?studentId=' + owner.id;
    assert.equal((await f.client().call(route)).status, 401);
    assert.equal((await student.call(route)).status, 401);
    assert.equal((await admin.call(route, {})).status, 405);
    assert.equal((await admin.call(route + '&mode=other')).status, 400);
    assert.equal((await admin.call(route + '&studentId=' + second.id)).status, 400);
    assert.equal((await admin.call(route + '&questionId=' + otherMistake)).status, 400);
    assert.equal((await admin.call('admin/student-mistakes/print?studentId=99999')).status, 404);

    const practice = await admin.call(route);
    assert.equal(practice.status, 200);
    assert.match(practice.headers.get('content-type'), /^text\/html/);
    assert.equal(practice.headers.get('cache-control'), 'private, no-store');
    assert.equal(practice.headers.get('vary'), 'Cookie');
    assert.match(practice.data, /A &lt; B · 错题本/);
    assert.doesNotMatch(practice.data, /print-owner@example\.com/);
    assert.deepEqual(printedKeys(practice.data), active);
    assert.match(practice.data, /<div class="working-space">/);
    assert.doesNotMatch(practice.data, /class="study-content (?:official|reasoning)-content"/);

    const detailed = await admin.call(route + '&mode=detailed&language=eng');
    assert.equal(detailed.status, 200);
    assert.match(detailed.data, /<html lang="en">/);
    assert.deepEqual(printedKeys(detailed.data), active);
    assert.match(detailed.data, /class="study-content official-content"/);
    assert.match(detailed.data, /class="study-content reasoning-content"/);
    assert.equal((await other.call('mistakes')).data.mistakes[otherMistake] !== undefined, true);
    assert.deepEqual((await student.call('mistakes')).data, before);

    const extra = [...questions.keys()].filter(key => key.startsWith('ex-') && !active.includes(key)).slice(0, MISTAKE_PRINT_BATCH_SIZE);
    assert.equal((await student.call('progress', { keys:extra, status:'mistake' }, 'PUT')).status, 200);
    const first = printedKeys((await admin.call(route)).data);
    const secondBatch = printedKeys((await admin.call(route + '&batch=2')).data);
    assert.equal(first.length, MISTAKE_PRINT_BATCH_SIZE);
    assert.equal(secondBatch.length, active.length);
    const complete = [...first, ...secondBatch];
    assert.deepEqual(new Set(complete), new Set([...active, ...extra]));
    for (const language of ['chn', 'eng']) {
      const summary = await student.call('content/mistake-summary?language=' + language);
      const dashboard = await admin.call('admin/student?id=' + owner.id + '&language=' + language);
      assert.deepEqual(summary.data.orderedKeys, complete);
      assert.deepEqual(dashboard.data.learning.active.map(question => question.key), complete);
      for (const [i, expected] of [first, secondBatch].entries()) {
        for (const mode of ['questions', 'detailed']) {
          const response = await admin.call(route + '&language=' + language + '&mode=' + mode + '&batch=' + (i + 1));
          assert.equal(response.status, 200);
          assert.deepEqual(printedKeys(response.data), expected);
        }
      }
    }
    assert.equal((await admin.call(route + '&batch=3')).status, 400);
  } finally {
    await f.close();
    rmSync(f.directory, { recursive:true, force:true });
  }
});
