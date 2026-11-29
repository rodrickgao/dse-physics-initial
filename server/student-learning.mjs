import { questions, pointInfo } from './catalog.mjs';
import { compareMistakePrintEntries } from '../src/lib/study-content.js';

// The catalog supplies the same type and chapter for every language and account.
const compareMistakes = compareMistakePrintEntries();

export function orderCurrentMistakes(rows) {
  const entries = rows.flatMap(row => {
    const catalog = questions.get(row.question_key);
    if (!catalog) return [];
    const { key, source, exerciseChapter, primaryChapterCode, chapterCode, kind } = catalog;
    return [{
      row, key, source, exerciseChapter, primaryChapterCode, sortChapter: chapterCode,
      question: { kind }, markedAt: new Date(row.marked_at).toISOString(),
    }];
  });
  return entries.sort(compareMistakes).map(entry => entry.row);
}

export function studentLearning(active, mastered, archive, recommendations = {new_questions:[]}) {
  const ordered = orderCurrentMistakes(active);
  const record = q => ({key:q.question_key,label:q.question_key,...questions.get(q.question_key), markedAt: q.marked_at,
    knowledge: (questions.get(q.question_key)?.points || []).map(pointInfo)});
  return {
    counts: {active: ordered.length, mastered: mastered.length,
      trash: archive.filter(q => q.status === 'trash').length,
      deleted: archive.filter(q => q.status === 'deleted').length},
    active: ordered.map(record), mastered: mastered.map(record),
    review: {questions: recommendations.new_questions.map(q=>({key:q.question_id,label:questions.get(q.question_id)?.label||q.question_title,labelEn:questions.get(q.question_id)?.labelEn||q.question_title,knowledge:[pointInfo(Number(q.primary_knowledge.knowledge_id))]}))}
  };
}
