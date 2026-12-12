import { isSupervision } from '../lib/supervision';
import { track } from '../lib/activity';
import manifest from '../../downloads/catalog.json';

export function SourceDownload({ language, year, paper }) {
  if (!year || !paper || isSupervision) return null;
  const file = manifest.files.find(item => item.language === language && item.kind === 'paper' && item.edition === 'original' && item.year === Number(year) && item.paper === paper);
  if (!file) return null;
  return <a data-tour="source-download" onClick={() => track('download', file.url)} className="source-download" href={file.url} download={file.name}>
    {'下载原卷 PDF'}
  </a>;
}
