import { mkdirSync, writeFileSync } from 'node:fs';
import { inlineEmailImages } from '../server/email/layout.mjs';
import { securityAlertEmail } from '../server/security-alert-email.mjs';

const alert = {
  id: '00000000-0000-4000-8000-000000000001',
  user_id: 42,
  email: 'student@example.invalid',
  scope: 'account',
  reason: 'rate',
  created_at: Date.parse('2026-11-29T19:15:00+08:00'),
  evidence: {
    path: '/api/content/question', count: 91, maximum: 90, windowMs: 60000,
    retryAfter: 30, ip: '198.51.100.10',
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  },
};
const output = new URL('../dist/', import.meta.url);
mkdirSync(output, { recursive: true });
const email = securityAlertEmail(alert, 'http://127.0.0.1:5178', 'preview@example.invalid');
writeFileSync(new URL('security-alert-preview.html', output), inlineEmailImages(email));
console.log('http://127.0.0.1:5178/security-alert-preview.html');
