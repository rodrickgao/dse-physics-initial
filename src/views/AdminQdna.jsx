import {useEffect,useRef,useState} from 'react';
import {adminApi as api} from '../lib/admin-api';

export function AdminWeeklyPreview({ studentId, language, revision }) {
  const en = language === 'eng';
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const sequence = useRef(0);
  useEffect(() => {
    setData(null);
    setBusy(false);
    setError('');
    return () => { sequence.current += 1; };
  }, [studentId, language, revision]);

  async function load() {
    const request = ++sequence.current;
    setBusy(true);
    setError('');
    try {
      const result = await api(`admin/learning/weekly?${new URLSearchParams({ studentId, language })}`);
      if (request === sequence.current) setData(result);
    } catch (err) {
      if (request === sequence.current) setError(err.message);
    } finally {
      if (request === sequence.current) setBusy(false);
    }
  }

  return <section className="admin-weekly-mail">
    <button disabled={busy} onClick={load}>{busy ? (en ? 'Loading…' : '加载中…') : (en ? 'Preview weekly report' : '预览本周周报')}</button>
    {error && <p role="alert">{error}</p>}
    {data && <details open>
      <summary>{data.email.subject}</summary>
      <iframe className="admin-email-frame" title={en ? 'Weekly report email preview' : '周报邮件排版预览'} sandbox="" srcDoc={data.email.html}/>
      <details className="admin-email-plain"><summary>{en ? 'Plain text' : '纯文本版本'}</summary><div className="qdna-weekly-preview">{data.email.text}</div></details>
    </details>}
  </section>;
}

export function AdminQdnaOverview({language='chn',revision}) {
 const en=language==='eng',[type,setType]=useState('questions'),[offset,setOffset]=useState(0),[data,setData]=useState(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{let live=true;setData(null);setError('');api(`admin/learning/overview?${new URLSearchParams({language,type,offset,limit:20})}`).then(r=>{if(live)setData(r);}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[language,type,offset,revision,retry]);
 return <section className="qdna-profile qdna-admin"><h2>{en?'Question & knowledge analytics':'题目与知识点分析'}</h2><div className="qdna-filters">{['questions','knowledge'].map(t=><button key={t} aria-pressed={type===t} onClick={()=>{setType(t);setOffset(0);}}>{t==='questions'?(en?'Questions':'题目'):(en?'Knowledge':'知识点')}</button>)}</div>{error?<p role="alert">{error} <button onClick={()=>setRetry(n=>n+1)}>{en?'Retry':'重试'}</button></p>:!data?<p role="status">{en?'Loading…':'加载中…'}</p>:<><div className="qdna-table"><table><thead><tr>{(type==='questions'?[en?'Question':'题目',en?'Wrong students':'错题人数',en?'Mastered students':'掌握人数',en?'Marked students':'覆盖人数','QDNA']:[en?'Knowledge':'知识点',en?'Questions':'关联题目',en?'Wrong students':'错题人数',en?'Mastered students':'掌握人数',en?'Needs Review students':'需要复习人数']).map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{data.rows.map(r=><tr key={r.question_id||r.knowledge_id}>{type==='questions'?<><td><a href={r.question_url} target="_blank" rel="noreferrer">{r.question_title}</a></td><td>{r.wrong_students}</td><td>{r.mastered_students}</td><td>{r.marked_students}</td><td>{r.qdna.length?<details><summary>{r.qdna.length} {en?'knowledge points':'个知识点'}</summary>{r.qdna.map(w=><p key={w.knowledge_id}><a href={`/#textbook?knowledge=${w.knowledge_id}`} target="_blank" rel="noreferrer">#{w.knowledge_id}</a> · {w.weight}</p>)}</details>:(en?'No QDNA':'暂无 QDNA')}</td></>:<><td><a href={`/#textbook?knowledge=${r.knowledge_id}`} target="_blank" rel="noreferrer">{r.number} · {r.name}</a></td><td>{r.question_count}</td><td>{r.wrong_students}</td><td>{r.mastered_students}</td><td>{r.needs_review_students}</td></>}</tr>)}</tbody></table></div><div className="qdna-pages"><button disabled={!offset} onClick={()=>setOffset(n=>n-20)}>{en?'Previous':'上一页'}</button><span>{offset/20+1} / {Math.max(1,Math.ceil(data.total/20))}</span><button disabled={offset+20>=data.total} onClick={()=>setOffset(n=>n+20)}>{en?'Next':'下一页'}</button></div></>}</section>;
}
