import { emailBrandAttachment, emailButton, emailLayout, emailMetrics, escapeEmail } from './email/layout.mjs';

const site = 'https://ddphysics.com';
const historyUrl = site + '/#mistakes';
const heading = label => `<h2 style="margin:0 0 9px;color:#182642;font-size:19px;line-height:27px;font-weight:700;">${escapeEmail(label)}</h2>`;
const muted = value => `<p style="margin:0;color:#4f607a;font-size:14px;line-height:23px;">${escapeEmail(value)}</p>`;

function practiceUrl(path) {
  try {
    const url = new URL(path, site);
    if (url.origin === site) return url.href;
  } catch { /* Keep malformed recommendation links within the site. */ }
  return site + '/#bank';
}

function reviewRows(items) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">${items.map(({ title, detail, url }, i) =>
    `<tr><td style="padding:11px 0;${i ? 'border-top:1px solid #e9eef5;' : ''}"><div style="font-size:15px;line-height:23px;font-weight:650;color:#182642;">${url
      ? `<a href="${escapeEmail(url)}" style="color:#2458bf;text-decoration:underline;">${escapeEmail(title)}</a>`
      : escapeEmail(title)}</div>${detail ? muted(detail) : ''}</td></tr>`).join('')}</table>`;
}

function weeklySection(label, body) {
  return `<tr><td class="mail-gutter" style="padding:21px 30px;border-top:1px solid #e9eef5;">${heading(label)}${body}</td></tr>`;
}

export function renderWeeklyEmail({ from, to, en = false, subject, title, period, name, preview, stats, sections, action, href = historyUrl }) {
  const preheader = stats.map(({ label, value }) => `${label} ${value}`).join(' · ');
  const content = `<tr><td class="mail-gutter" bgcolor="#f7f9fe" style="padding:24px 30px 26px;">
${preview ? `<p style="margin:0 0 8px;color:#4f607a;font-size:13px;line-height:19px;">${en ? 'Sample data' : '示例数据'}</p>` : ''}
<p style="margin:0 0 5px;color:#4f607a;font-size:14px;line-height:22px;">${escapeEmail(period)}</p>
<h1 class="mail-title" style="margin:0;color:#16264b;font-size:33px;line-height:41px;font-weight:700;">${escapeEmail(title)}</h1>
${name ? `<p style="margin:8px 0 17px;color:#4f607a;font-size:15px;line-height:23px;">${escapeEmail(name)}${en ? ', here is your week in review.' : '，这是你的学习记录。'}</p>` : ''}
${emailMetrics(stats.slice(0, 2))}
${stats.length > 2 ? `<div style="height:12px;line-height:12px;">&nbsp;</div>${emailMetrics(stats.slice(2))}` : ''}
</td></tr>
${sections.map(({ label, items, empty }) => weeklySection(label, items.length ? reviewRows(items) : muted(empty))).join('')}
<tr><td class="mail-gutter" style="padding:18px 30px 25px;border-top:1px solid #e9eef5;">${emailButton(action, href)}</td></tr>`;
  const text = [
    subject, period, name, stats.map(({ label, value }) => `${label}${en ? ': ' : '：'}${value}`).join('\n'),
    ...sections.map(({ label, items, empty }) => label + '\n' + (items.length
      ? items.map(({ title: rowTitle, detail, url }) => [rowTitle, detail, url].filter(Boolean).join('\n')).join('\n\n') : empty)),
    action + '\n' + href,
  ].filter(Boolean).join('\n\n');
  return { from, to, subject, text, html: emailLayout({ language: en ? 'en' : 'zh-CN', subject, preheader, content }), attachments: [emailBrandAttachment()] };
}

// The learning service owns the metrics and rankings. This template only presents them.
export function qdnaWeeklyEmail({ from, to, report }) {
  const en = report.language === 'eng';
  const pick = (zh, english) => en ? english : zh;
  const formatter = new Intl.DateTimeFormat(en ? 'en-HK' : 'zh-CN', { timeZone: 'Asia/Hong_Kong', year: 'numeric', month: 'short', day: 'numeric' });
  const period = formatter.formatRange(new Date(report.start), new Date(report.end));
  const emptyPractice = report.recommendations_trial_only
    ? pick('先标记必修一的错题，即可获得必修一的练习推荐。', 'Mark mistakes in Compulsory 1 to get practice recommendations for that book.')
    : report.recommendations_locked
      ? pick('个性化练习为会员专享。', 'Personalised practice is available to members.')
      : report.personalized
        ? pick('暂时没有匹配的新题，可以先复习错题。', 'You can review your saved mistakes while you wait for new matches.')
        : pick('多标记一些题目后，周报会提供个性化练习。', 'Mark more questions to get personalised practice.');
  return renderWeeklyEmail({
    from, to, en, period, preview: report.preview, name: report.name,
    subject: pick('你的 DDPhysics 学习周报', 'Your DDPhysics weekly report'),
    title: pick('物理学习周报', 'Your week in physics'),
    stats: [
      { label: pick('本周新增已掌握', 'Newly mastered'), value: report.activity.newly_mastered },
      { label: pick('新增错题', 'New mistakes'), value: report.activity.newly_wrong },
    ],
    sections: [
      { label: pick('复习重点', 'Topics to review'),
        items: report.focus_areas.map(topic => ({ title: topic.name, detail: topic.chapter })),
        empty: pick('本周暂无需要优先复习的知识点。', 'No topics are currently flagged for review.') },
      { label: pick('下一步练习', 'Practice next'),
        items: report.recommended_questions.map(question => ({
          title: question.question_title, detail: question.primary_knowledge?.name || question.chapter,
          url: practiceUrl(question.question_url),
        })),
        empty: emptyPractice },
    ],
    action: pick('打开错题库', 'Open Mistake Book'),
  });
}
