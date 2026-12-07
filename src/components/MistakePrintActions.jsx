import { useState } from 'react';
import { Printer } from 'lucide-react';
import { MISTAKE_PRINT_BATCH_SIZE } from '../lib/access-policy';

export function MistakePrintActions({ studentId, language, count }) {
  const en = language === 'eng';
  const [selectedBatch, setBatch] = useState(1);
  const batches = Math.ceil(count / MISTAKE_PRINT_BATCH_SIZE);
  const batch = Math.min(selectedBatch, batches);
  const printUrl = mode => '/api/admin/student-mistakes/print?' + new URLSearchParams({ studentId, language, mode, batch });
  return <div className="mistake-print-actions" role="group" aria-labelledby="mistake-print-label">
    <span id="mistake-print-label"><Printer size={17} aria-hidden="true"/>{en ? 'Print mistakes' : '打印错题'}</span>
    {batches > 1 && <select aria-label={en ? 'Print batch' : '打印批次'} value={batch} onChange={event => setBatch(Number(event.target.value))}>
      {Array.from({ length: batches }, (_, i) => {
        const range = (i * MISTAKE_PRINT_BATCH_SIZE + 1) + '–' + Math.min((i + 1) * MISTAKE_PRINT_BATCH_SIZE, count);
        return <option key={i} value={i + 1}>{en ? 'Questions ' + range : '第 ' + range + ' 题'}</option>;
      })}
    </select>}
    <a href={printUrl('questions')} target="_blank" rel="noopener noreferrer">{en ? 'Questions only' : '原题版'}</a>
    <a href={printUrl('detailed')} target="_blank" rel="noopener noreferrer">{en ? 'With solutions' : '详解版'}</a>
  </div>;
}
