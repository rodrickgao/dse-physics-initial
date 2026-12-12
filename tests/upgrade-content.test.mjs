import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {officialAnswerHtml, officialAnswerPresentation, textbookChoiceAnswerHtml} from '../src/lib/study-content.js';
import {numberKnowledgePoints} from '../src/lib/knowledge-numbering.js';
import {translate} from '../src/lib/ui-translations.js';
test('all early Paper 2 MC answers display only the verified letter and retain source scans',()=>{
 let count=0;for(const year of [2012,2013,2014])for(const lang of ['chn','eng'])for(const[key,r]of Object.entries(JSON.parse(fs.readFileSync(`text-papers/${year}-${lang}.json`))))if(/\|paper-2\|[1-4]\.[1-8]$/.test(key)){
  assert.match(officialAnswerHtml(r),/^<p>[ABCD]<\/p>$/);assert.match(r.officialScreenshot,/<img/);count++;
 }assert.equal(count,192);
});
test('E1.1.1 uses the concise Chinese title and keeps its stable identity',()=>{
 const c={window:{}};vm.runInNewContext(fs.readFileSync('textbook-data.js','utf8'),c);const p=numberKnowledgePoints(c.window.DSE_TEXTBOOK_DATA.languages.chn).find(p=>p.sequence===384);assert.equal(p.number,'E1.1.1');assert.equal(p.card_title,'天体系统的层级与尺度');assert.doesNotMatch(p.card_summary,/已核对|已核對|本地題文/);
});
test('English UI translates status and dynamic labels without changing Chinese mode',()=>{
 for(const text of ['道已选','问老师','标为已掌握','标为错题','会员至 22/9/2026','2014 年真题','选择 Q1.1','查看解答','收起解答','查看详解','收起详解','继续学习','上一页','下一页','发送回复']){assert.doesNotMatch(translate(text,'eng'),/[\u3400-\u9fff]/);assert.equal(translate(text,'chn'),text);}
});

test('the reader uses electronic marking for every past-paper edition', () => {
  const counts = { marking: 0, choice: 0, withdrawn: 0 };
  for (const file of fs.readdirSync('text-papers').filter(file => /^20\d{2}-(chn|eng)\.json$/.test(file))) {
    for (const [id, record] of Object.entries(JSON.parse(fs.readFileSync('text-papers/' + file)))) {
      const {html, type} = officialAnswerPresentation(record);
      if (id.includes('|paper-1b|') || id.endsWith('.S')) {
        assert.equal(type, 'marking', id);
        assert.equal(html, record.official, id);
        assert.match(html, /\[[^\]]*\d[MA](?![A-Za-z])[^\]]*\]/, id);
        const source = record.officialOriginal || (record.officialScreenshotType === 'original' ? record.officialScreenshot : '') || '';
        if (file === '2026-eng.json') assert.equal(source, '', id);
        else assert.match(source, /<img\b/, id);
        for (const [, path] of source.matchAll(/src="([^"]+)"/g)) assert.ok(fs.existsSync(path), id + ' ' + path);
        if (record.officialScreenshotType === 'typeset') assert.notEqual(source, record.officialScreenshot, id);
        counts.marking++;
      } else {
        assert.equal(type, 'official', id);
        if (/^<p>[ABCD]<\/p>$/.test(html)) counts.choice++;
        else {
          assert.match(html, /Deleted|刪題|刪去/, id);
          assert.doesNotMatch(html, /<img/, id);
          counts.withdrawn++;
        }
      }
    }
  }
  assert.deepEqual(counts, { marking: 432, choice: 1956, withdrawn: 6 });
  assert.deepEqual(officialAnswerPresentation({ officialScreenshot: '<p>Scan</p>' }), { html: '<p>Scan</p>', type: 'official' });
});

test('electronic marking retains a choice of two and keeps unrounded inputs in scored steps', () => {
  for (const language of ['eng', 'chn']) {
    const records = year => JSON.parse(fs.readFileSync(`text-papers/${year}-${language}.json`));
    const selected = records(2012)['2012|paper-1b|10'].official;
    assert.match(selected, /\[2 × 2A/);
    const optics = records(2014)['2014|paper-1b|6'].official;
    assert.match(optics, /\[1M\][^\[]+P′[^\[]*\[1M\]/);
    const thermometer = records(2024)['2024|paper-1b|2'].official;
    assert.match(thermometer, /T<sub>0<\/sub> = \(2\/3\)\[\(8\.2875 × 10<sup>−21<\/sup>\)\/8\.31\]/);
    assert.match(thermometer, /400\.247 K ≈ 400 K/);
  }
});

test('all Paper 1A verified letters are plain text; deleted questions retain their source',()=>{
 let count=0,deleted=0;
 for(const file of fs.readdirSync('text-papers').filter(f=>/^20\d{2}-(chn|eng)\.json$/.test(f)))for(const [key,r] of Object.entries(JSON.parse(fs.readFileSync(`text-papers/${file}`)))){
  if(!key.includes('|paper-1a|'))continue;
  const text=r.official.replace(/<[^>]*>/g,'').trim();
  const match=text.match(/^(?:(?:官方答案|Official answer)\s*[:：]\s*)?([ABCD])$/);
  if(match){assert.equal(officialAnswerHtml(r),`<p>${match[1]}</p>`);count++;}
  else {assert.equal(officialAnswerHtml(r),r.officialScreenshot||r.officialOriginal);deleted++;}
 }
 assert.equal(count,998);assert.equal(deleted,4);
 assert.equal(officialAnswerHtml({officialFormat:'text',official:'<p>Official answer: A because ...</p>',officialScreenshot:'source'}),'source');
});

test('Paper 2 choice answers display single verified letters and retain the deleted source', () => {
  let letters = 0, deleted = 0;
  for (const file of fs.readdirSync('text-papers').filter(file => /^20\d{2}-(chn|eng)\.json$/.test(file))) {
    for (const [id, record] of Object.entries(JSON.parse(fs.readFileSync('text-papers/' + file)))) {
      if (!/\|paper-2\|[1-4]\.[1-8]$/.test(id)) continue;
      const answer = officialAnswerHtml(record);
      if (id === '2017|paper-2|3.7') {
        assert.equal(answer, record.officialScreenshot || record.officialOriginal);
        deleted++;
      } else {
        assert.match(answer, /^<p>[ABCD]<\/p>$/, file + ' ' + id);
        letters++;
      }
    }
  }
  assert.equal(letters, 958);
  assert.equal(deleted, 2);
});

test('textbook choice answers show single letters or their documented exceptions', () => {
  const exceptions = new Set(['tb-207-16', 'tb-3A03-9']);
  for (const language of ['eng', 'chn']) {
    const folder = 'assets/textbook-exercises/' + language;
    let letters = 0, exceptional = 0;
    for (const file of fs.readdirSync(folder).filter(file => file.endsWith('.json'))) {
      for (const record of Object.values(JSON.parse(fs.readFileSync(folder + '/' + file)))) {
        if (record.kind !== 'multiple-choice') continue;
        const answer = textbookChoiceAnswerHtml(record.answer);
        if (language === 'chn' && exceptions.has(record.id)) {
          assert.equal(answer, record.answer);
          exceptional++;
        } else {
          assert.match(answer, /^<p>[ABCD]<\/p>$/, language + ' ' + record.id);
          letters++;
          if (language === 'chn' && record.id === 'tb-3A03-8') {
            assert.equal(answer, '<p>C</p>');
            assert.match(record.reasoning, /誤植|不符/);
          }
        }
      }
    }
    assert.equal(letters + exceptional, 501);
    assert.equal(exceptional, language === 'chn' ? 2 : 0);
  }
});
