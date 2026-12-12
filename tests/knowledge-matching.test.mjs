import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

globalThis.window = {};
for (const file of ['site-data.js', 'textbook-data.js', 'knowledge-network-data.js', 'paper2-knowledge-data.js', 'statistics-data.js']) {
  vm.runInThisContext(fs.readFileSync(file, 'utf8'), {filename: file});
}
const data = await import('../src/lib/data.js');

test('knowledge searches match simplified and traditional Chinese equally', () => {
  const cards = data.pointsByLanguage.chn.map(point => ({ sequence: point.sequence, text: data.searchable([point.title, point.card_title, point.card_summary, point.content].join(' ')) }));
  for (const [simplified, traditional] of [['电场', '電場'], ['温度', '溫度'], ['圆周运动', '圓周運動'], ['辐射', '輻射'], ['磁场', '磁場']]) {
    const find = query => cards.filter(card => card.text.includes(data.searchable(query))).map(card => card.sequence);
    assert.ok(find(simplified).length > 0, simplified);
    assert.deepEqual(find(simplified), find(traditional), simplified);
  }
  assert.equal(data.searchable('ＶＯＬＴＡＧＥ １２３'), data.searchable('voltage 123'));
});

test('both paper directories include the native 2026 edition', () => {
  for (const language of ['eng', 'chn']) {
    const directory = data.paperYearsFor(language);
    assert.deepEqual(directory.map(edition => Number(edition.year)), Array.from({length: 15}, (_, i) => 2012 + i));
    assert.equal(directory.find(edition => Number(edition.year) === 2025).language, language);
    assert.equal(directory.at(-1).id, '2026-' + language);
    assert.notEqual(directory.at(-1).questionLanguage, language === 'chn' ? 'eng' : 'chn');
    assert.deepEqual(Array.from(directory.at(-1).papers, paper => paper.questions.length), [33, 12, 36]);
    assert.deepEqual(data.yearsFor(language).map(y => Number(y.year)), directory.map(y => Number(y.year)));
    assert.equal(data.entriesByLanguage[language].length, 1197);
    const years = data.searchEntries(language, '20').map(e => Number(e.year.year));
    assert.deepEqual(years, [...years].sort((a, b) => a - b));
  }
});

test('published statistics use exactly the reviewed question links and chapters', () => {
  const stats = data.statistics;
  const entries = data.entriesByLanguage.eng.filter(entry => Number(entry.year.year) <= 2025);
  assert.equal(stats.summary.uniqueQuestions, entries.length);
  assert.equal(stats.summary.knowledgeLinks, entries.reduce((sum, entry) => sum + entry.network.links.length, 0));
  for (const point of stats.points) {
    const keys = data.relatedQuestionKeys(point.sequence).filter(key => !key.startsWith('2026|'));
    assert.deepEqual([...point.questions].sort(), [...keys].sort(), `point ${point.sequence}`);
    assert.equal(point.frequency, keys.length);
  }
  for (const chapter of stats.chapters) {
    assert.equal(chapter.questionCount, entries.filter(entry => entry.network.chapters.includes(chapter.code)).length, chapter.code);
  }
});

test('question-to-card links are bilingual, bidirectional, and chronological', () => {
  assert.deepEqual([...data.entryMaps.eng.keys()], [...data.entryMaps.chn.keys()]);
  for (const entry of data.entriesByLanguage.eng) {
    assert.deepEqual(entry.network, data.entryMaps.chn.get(entry.key).network);
    for (const link of entry.network.links || []) {
      assert.ok(data.pointsMap.eng.has(link.sequence), `${entry.key} #${link.sequence}`);
      assert.ok(data.relatedQuestionKeys(link.sequence).includes(entry.key), entry.key);
    }
  }
  for (const point of data.pointsByLanguage.eng) {
    const related = data.relatedQuestionKeys(point.sequence);
    assert.equal(related.length, new Set(related).size);
    if (point.is_governing_law) assert.equal(related.length, 0);
    assert.deepEqual(related.map(k => Number(k.split('|')[0])), related.map(k => Number(k.split('|')[0])).sort((a, b) => a - b));
    for (const key of related) {
      assert.ok(data.entryMaps.eng.get(key).network.links.some(link => link.sequence === point.sequence));
    }
  }
});

test('every 2026 item has reviewed chapters and book-specific links', () => {
  const entries = data.entriesByLanguage.eng.filter(entry => entry.year.year === '2026');
  assert.equal(entries.length, 81);
  for (const {key, question, network, paperIndex} of entries) {
    assert.ok(network.chapters.length, key);
    assert.deepEqual(network.chapters, question.chapters, key);
    assert.deepEqual(network.links.map(link => link.sequence), question.knowledge || [], key);
    assert.deepEqual(network.links.map(link => link.type), network.links.map((_, index) => index ? 'supporting' : 'primary'), key);
    if (network.links.length) assert.equal(network.chapters[0], network.links[0].code, key);
    for (const link of network.links) {
      const point = data.pointsMap.eng.get(link.sequence);
      assert.equal(point.link_policy, 'linkable', key);
      if (paperIndex === 2) assert.equal(point.book_key, 'elective-' + question.section, key);
      else assert.match(point.book_key, /^compulsory-/, key);
      assert.equal(link.chapterEn, point.chapter, key);
      assert.equal(link.chapterZh, data.pointsMap.chn.get(link.sequence).chapter, key);
      assert.ok(link.evidence, key);
    }
  }
  const row = key => data.entryMaps.eng.get('2026|' + key).network;
  assert.deepEqual(row('paper-1a|17').links.map(link => link.sequence), [369]);
  assert.deepEqual(row('paper-1b|6').links.map(link => link.sequence), [158]);
  assert.equal(row('paper-1b|7').links.length, 0);
  assert.deepEqual(row('paper-1b|7').relatedLinks.map(link => link.sequence), [161]);
  assert.deepEqual(entries.filter(entry => !entry.network.links.length).map(entry => entry.key), [
    '2026|paper-1a|32', '2026|paper-1b|7', '2026|paper-2|4.8',
  ]);
});
