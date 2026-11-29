import { mkdirSync, writeFileSync } from 'node:fs';
import { inlineEmailImages } from '../server/email/layout.mjs';
import { weeklyReportEmail } from '../server/weekly-report-email.mjs';

const output = new URL('../dist/', import.meta.url);
mkdirSync(output, { recursive: true });
const end = Date.parse('2026-11-29T19:00:00+08:00');
const zh = [
  ['牛顿第二定律', '力与运动', '课本例题 204 · 例题 7', '/#examples?question=ex-204-7'],
  ['力矩与转动平衡', '力的转动效果', '课本例题 205 · 例题 2', '/#examples?question=ex-205-2'],
  ['热容量与能量转移', '热与气体', '2025 · 卷一乙部 · 第 1 题', '/#papers?question=2025%7Cpaper-1b%7C1'],
];
const en = [
  ["Newton’s second law", 'Force and motion', 'Textbook example 204 · Example 7', '/#examples?question=ex-204-7'],
  ['Moments and rotational equilibrium', 'Turning effects of forces', 'Textbook example 205 · Example 2', '/#examples?question=ex-205-2'],
  ['Heat capacity and energy transfer', 'Heat and gases', '2025 · Paper 1B · Q1', '/#papers?question=2025%7Cpaper-1b%7C1'],
];

for (const [language, name, topics, filename] of [
  ['chn', '同学', zh, 'weekly-report-preview.html'],
  ['eng', 'Alex', en, 'weekly-report-preview-en.html'],
]) {
  const report = {
    kind: 'qdna-weekly', preview: true, language, name, start: end - 7 * 86400000, end,
    activity: { newly_mastered: 12, newly_wrong: 5 }, personalized: true,
    focus_areas: topics.map(([name, chapter]) => ({ name, chapter })),
    recommended_questions: topics.map(([name, , question_title, question_url]) => ({
      question_title, question_url, primary_knowledge: { name },
    })),
  };
  const email = await weeklyReportEmail({ from: 'preview@example.invalid', to: 'preview@example.invalid', report });
  writeFileSync(new URL(filename, output), inlineEmailImages(email));
  console.log('http://127.0.0.1:5178/' + filename);
}
