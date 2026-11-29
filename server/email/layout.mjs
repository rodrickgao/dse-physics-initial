import { readFileSync } from 'node:fs';

const font = '-apple-system,BlinkMacSystemFont,Segoe UI,Microsoft YaHei,Arial,sans-serif';
const mark = readFileSync(new URL('./brand-mark.png', import.meta.url));
const markCid = 'ddphysics-email-brand@ddphysics.com';
export const escapeEmail = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

export function emailBrandAttachment() {
  return { filename: 'ddphysics.png', content: mark, contentType: 'image/png', cid: markCid, contentDisposition: 'inline' };
}

// Presentation tables and inline styles provide the baseline in desktop Outlook.
export function emailLayout({ language = 'zh-CN', subject, preheader, content }) {
  return `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeEmail(subject)}</title>
<style>body,table,td,a{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}td{mso-table-lspace:0pt;mso-table-rspace:0pt}a:focus-visible{outline:2px solid #275bc4;outline-offset:3px}@media only screen and (max-width:480px){.mail-outer{padding:10px 8px!important}.mail-gutter{padding-left:18px!important;padding-right:18px!important}.mail-title{font-size:27px!important;line-height:34px!important}.mail-metric{padding:12px!important}.mail-metric-value{font-size:26px!important;line-height:32px!important}}</style></head>
<body style="margin:0;padding:0;background:#f3f6fb;color:#182642;font-family:${font};">
<div style="display:none;max-height:0;max-width:0;opacity:0;overflow:hidden;font-size:1px;line-height:1px;mso-hide:all;">${escapeEmail(preheader)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f3f6fb"><tr><td align="center" class="mail-outer" style="padding:30px 12px;">
<!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width:600px;border:1px solid #e0e7f2;border-radius:18px;font-family:${font};">
<tr><td class="mail-gutter" style="padding:18px 30px;border-bottom:1px solid #e9eef5;">
<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td width="31"><img src="cid:${markCid}" width="26" height="26" alt="" style="display:block;border:0;border-radius:6px;"></td><td style="padding-left:6px;color:#172a4a;font-size:16px;line-height:24px;font-weight:700;">DDPhysics</td></tr></table>
</td></tr>
${content}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`;
}

export function emailButton(label, url) {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td bgcolor="#2458bf" style="border-radius:8px;mso-padding-alt:13px 20px;"><a href="${escapeEmail(url)}" style="display:inline-block;padding:13px 20px;color:#ffffff;font-size:15px;font-weight:700;line-height:20px;text-decoration:none;mso-padding-alt:0;">${escapeEmail(label)}</a></td></tr></table>`;
}

export function emailMetrics(metrics) {
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="table-layout:fixed;"><tr>${metrics.map(({ label, value, tone = 'blue' }, i) => {
    const muted = tone === 'red';
    return `${i ? '<td width="12" aria-hidden="true"></td>' : ''}<td class="mail-metric" valign="top" bgcolor="${muted ? '#fff2ef' : '#eef4ff'}" style="padding:16px 17px;border:1px solid ${muted ? '#f6ded7' : '#e1eafc'};border-radius:10px;"><p style="margin:0;color:#43516a;font-size:13px;line-height:20px;">${escapeEmail(label)}</p><p class="mail-metric-value" style="margin:5px 0 0;color:${muted ? '#a1392c' : '#1f4ea8'};font-size:31px;line-height:37px;font-weight:700;">${escapeEmail(value)}</p></td>`;
  }).join('')}</tr></table>`;
}

export function inlineEmailImages({ html, attachments = [] }) {
  return attachments.reduce((value, attachment) => {
    const data = `data:${attachment.contentType};base64,${attachment.content.toString('base64')}`;
    return value.replaceAll(`cid:${attachment.cid}`, data);
  }, html);
}
