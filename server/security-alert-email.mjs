import { emailBrandAttachment, emailButton, emailLayout, emailMetrics, escapeEmail } from './email/layout.mjs';

const recipient = 'rodrickgao@gmail.com';
const date = value => new Date(value).toLocaleString('zh-CN', { timeZone: 'Asia/Hong_Kong' });

export function securityAlertEmail(alert, origin, from) {
  const url = new URL('/admin.html', origin);
  url.hash = 'security?alert=' + alert.id;
  const { path, count, maximum, windowMs, retryAfter, ip, userAgent } = alert.evidence;
  const scope = {
    account: `学生 #${alert.user_id}${alert.email ? ' · ' + alert.email : ''}`,
    guest: '未登录访客',
    shared: '同一来源 IP 的多账号流量',
  }[alert.scope];
  const window = `${windowMs / 60000} 分钟`;
  const activity = alert.reason === 'distinct' ? '访问不同题目' : '请求';
  const status = alert.user_id ? '该账号待管理员审核。' : '该告警无可封禁账号。';
  const action = alert.user_id ? '在后台审核' : '查看异常记录';
  const subject = 'DDPhysics · 疑似批量抓取告警';
  const details = [
    ['触发时间（香港时间）', date(alert.created_at)],
    ['涉及路径', path],
    ['来源 IP', ip],
    ['客户端标识', userAgent || '未提供'],
    ['系统限制', `HTTP 429 · 预计 ${retryAfter} 秒后可重试`],
    ['账号状态', status],
  ];
  const detailRows = details.map(([label, value], i) =>
    `<tr><td width="34%" valign="top" style="padding:10px 9px 10px 0;${i ? 'border-top:1px solid #e9eef5;' : ''}color:#4f607a;font-size:13px;line-height:21px;">${escapeEmail(label)}</td>
<td valign="top" style="padding:10px 0;${i ? 'border-top:1px solid #e9eef5;' : ''}color:#182642;font-size:14px;line-height:21px;overflow-wrap:anywhere;word-break:break-word;">${escapeEmail(value)}</td></tr>`).join('');
  const content = `<tr><td class="mail-gutter" bgcolor="#fff7f4" style="padding:24px 30px 25px;">
<p style="margin:0 0 5px;color:#9a3b2c;font-size:14px;line-height:21px;font-weight:700;">待审核</p>
<h1 class="mail-title" style="margin:0;color:#182642;font-size:32px;line-height:40px;font-weight:700;">疑似批量抓取告警</h1>
<p style="margin:8px 0 15px;color:#4f607a;font-size:15px;line-height:24px;overflow-wrap:anywhere;word-break:break-word;">${escapeEmail(scope)} · ${escapeEmail(window)}内${activity}</p>
${emailMetrics([{ label: '实际次数', value: count, tone: 'red' }, { label: '允许上限', value: maximum }])}
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr><td style="padding-top:17px;">${emailButton(action, url.href)}</td></tr></table>
</td></tr>
<tr><td class="mail-gutter" style="padding:22px 30px 20px;border-top:1px solid #f1dfd9;">
<h2 style="margin:0 0 5px;color:#182642;font-size:19px;line-height:27px;font-weight:700;">触发详情</h2>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;">${detailRows}</table>
</td></tr>`;
  const preheader = `待审核 · ${scope} · ${window}内${activity} ${count} 次，限额 ${maximum} 次。`;
  return {
    to: recipient, from, subject, messageId: `<security-${alert.id}@ddphysics.com>`,
    text: [subject, '待审核', `访问主体：${scope}`, `触发规则：${window}内${activity} ${count} 次，限额 ${maximum} 次`,
      ...details.map(([label, value]) => `${label}：${value}`), '', `${action}：${url.href}`].join('\n'),
    html: emailLayout({ subject, preheader, content }),
    attachments: [emailBrandAttachment()],
  };
}
