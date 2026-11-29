import { qdnaWeeklyEmail, renderWeeklyEmail } from './qdna-weekly-email.mjs';

// Historical queued reports may still have the original metric shape.
export async function weeklyReportEmail({ from, to, report }) {
  if (report.kind === 'qdna-weekly') return qdnaWeeklyEmail({ from, to, report });

  const topics = report.weaknesses.map(({ title, chapter, count }) => ({
    title, detail: [chapter, `${count} 道错题`].filter(Boolean).join(' · '),
  }));
  const other = Math.max(0, report.mistakes - report.weaknesses.reduce((sum, topic) => sum + topic.count, 0));
  if (other) topics.push({ title: '其他知识点', detail: `${other} 道错题` });
  return renderWeeklyEmail({
    from, to, subject: '你的 DSE Physics 学习周报', title: '物理学习周报',
    period: report.period, name: report.name, preview: report.preview,
    stats: [
      { label: '本周已掌握', value: report.mastered },
      { label: '新增错题', value: report.mistakes },
      { label: '覆盖知识点', value: report.knowledge },
      { label: '累计专注（分钟）', value: report.minutes },
    ],
    sections: [{ label: '本周错题分布', items: topics, empty: '本周暂无错题。' }],
    action: '打开自习室', href: 'https://ddphysics.com',
  });
}
