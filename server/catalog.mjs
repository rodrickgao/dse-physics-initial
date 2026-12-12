import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { numberKnowledgePoints } from '../src/lib/knowledge-numbering.js';
import { sharedFigureCards } from '../src/lib/shared-figure-cards.js';
import { exerciseNumber } from '../src/lib/exercise-numbering.js';

export const root = fileURLToPath(new URL('../', import.meta.url));
const context = { window: {} };
for (const file of ['site-data.js', 'textbook-data.js', 'knowledge-network-data.js', 'paper2-knowledge-data.js']) {
  runInNewContext(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'), context);
}
const data = context.window;
const network = { ...data.DSE_KNOWLEDGE_NETWORK, ...data.DSE_PAPER2_KNOWLEDGE };
export const points = new Map(numberKnowledgePoints(data.DSE_TEXTBOOK_DATA.languages.chn).map(p => [Number(p.sequence), p]));
const cardInfo = Object.fromEntries(['chn', 'eng'].map(lang => [lang, new Map(sharedFigureCards(numberKnowledgePoints(data.DSE_TEXTBOOK_DATA.languages[lang])).flatMap(card => (card.members || [card]).map(p => [Number(p.sequence), card])))]));
export const questions = new Map();
const paperYears = data.DSE_SITE_DATA.years;
const catalogueYears = [...paperYears.filter(y => y.language === 'chn'), ...paperYears.filter(y => y.language === 'eng')];
for (const year of catalogueYears) {
  year.papers.slice(0, 3).forEach((paper, index) => {
    const paperId = ['paper-1a', 'paper-1b', 'paper-2'][index];
    paper.questions.forEach((q, i) => {
      const number = Number(String(q.label || '').replace(/\D/g, '')) || i + 1;
      const key = `${year.year}|${paperId}|${q.id || number}`;
      if (questions.has(key)) return;
      const links = (network[key] || network[`${year.year}|${paperId}|${Number(q.knowledgeQuestion) || number}`] || {}).links || (q.knowledge || []).map((sequence, index) => ({ sequence, type: index === 0 ? 'primary' : 'supporting' }));
      questions.set(key, { key, kind: q.kind || (index === 0 ? 'multiple-choice' : 'structured'), label: `${year.year} · ${['1A', '1B', '2'][index]} · ${q.label || number}`, points: [...new Set(links.map(l => Number(l.sequence)))].filter(id => points.has(id)) });
      questions.get(key).relatedPoints = ((network[key] || network[`${year.year}|${paperId}|${Number(q.knowledgeQuestion) || number}`] || {}).relatedLinks || []).map(l=>Number(l.sequence)).filter(id=>points.has(id));
      const primary = links.find(link => link.type === 'primary' && points.has(Number(link.sequence))) || links.find(link => points.has(Number(link.sequence)));
      questions.get(key).chapters = q.chapters || [];
      questions.get(key).primaryChapterCode = points.get(Number(primary?.sequence))?.code || q.chapters?.[0] || '';
    });
  });
}
export function pointInfo(id) {
  const p = cardInfo.chn.get(Number(id));
  const en = cardInfo.eng.get(Number(id));
  return { sequence: id, number: p.number, titleEn: en?.card_title || en?.title || en?.chapter, title: p.card_title || p.title || p.content || p.chapter, chapter: p.chapter, chapterEn: en?.chapter || p.chapter };
}

// Textbook exercises share persistent progress and mistake history with past papers.
const exercises = JSON.parse(readFileSync(new URL('../assets/textbook-exercises/index-chn.json', import.meta.url), 'utf8'));
const exercisesEn = JSON.parse(readFileSync(new URL('../assets/textbook-exercises/index-eng.json', import.meta.url), 'utf8'));
const exerciseNames = index => new Map(index.books.flatMap(book => book.chapters.map(chapter => [chapter.id, `${book.title} · ${chapter.title}`])));
const namesZh = exerciseNames(exercises), namesEn = exerciseNames(exercisesEn);
for (const q of exercises.questions) {
  questions.set(q.id, { key: q.id, source: 'textbook', kind: q.kind, exerciseChapter: q.chapter, label: `${namesZh.get(q.chapter)} · Q${exerciseNumber(q.id)}`, labelEn: `${namesEn.get(q.chapter)} · Q${exerciseNumber(q.id)}`, points: q.knowledge.filter(id => points.has(Number(id))).map(Number) });
  questions.get(q.id).primaryChapterCode = points.get(Number(q.knowledge.find(id => points.has(Number(id)))))?.code || '';
}

const examples = JSON.parse(readFileSync(new URL('../assets/textbook-examples/index-chn.json', import.meta.url), 'utf8'));
const exampleKnowledge = JSON.parse(readFileSync(new URL('../src/lib/textbook-example-knowledge.json', import.meta.url), 'utf8'));
for (const q of examples.questions) {
 const links=(exampleKnowledge[q.id] || []).filter(id=>points.has(Number(id))).map(Number);
 questions.set(q.id,{key:q.id,source:'examples',kind:'structured',exerciseChapter:q.chapter,label:`${q.chapter} · E${q.number}`,labelEn:`${q.chapter} · E${q.number}`,points:links,primaryChapterCode:points.get(links[0])?.code || ''});
}

const pointOrder = new Map([...points.keys()].map((id, i) => [id, i]));
for (const question of questions.values()) {
  const first = [...question.points].sort((a, b) => pointOrder.get(a) - pointOrder.get(b))[0];
  question.chapterCode = points.get(first)?.code || question.chapters?.[0] || '';
}
