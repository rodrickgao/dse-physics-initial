import { isSupervision } from '../lib/supervision';
import { useMembership } from '../components/Membership';
import { teacherQuestionLocation } from '../lib/teacher-question-location';
import { exerciseNumber } from '../lib/exercise-numbering';
import { useDraft } from '../lib/use-draft';
import { readDraft, writeDraft } from '../lib/draft-store';
import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Link2 } from 'lucide-react';
import { api } from '../lib/api';
import { entriesByLanguage, pointsByLanguage, cardsByLanguage, booksFor, knowledgeTitle, knowledgeNumber, questionLabelFromKey } from '../lib/data';
import { Button } from '../components/ui/button';

export function AskTeacherView(props) {
  const membership = useMembership();
  if (!membership.active) return <section className="tutoring-view"><h1>{props.language === 'eng' ? 'Ask a teacher' : '问老师'}</h1><p>{props.language === 'eng' ? 'Ask a teacher is a members-only benefit. Subscribe to ask about questions, knowledge points, or study methods.' : '问老师是会员专享功能。开通会员后，可以就题目、知识点或学习方法向老师提问。'}</p>{!isSupervision && <Button asChild><a href="#membership">{props.language === 'eng' ? 'View membership' : '查看会员权益'}</a></Button>}</section>;
  return <MemberAskTeacherView {...props} />;
}
function draftTargetFor(selection, saved) {
  if (saved?.kind === selection.kind && saved.reference === selection.reference && saved.draftTarget) {
    return saved.draftTarget;
  }
  return { kind: selection.kind, reference: selection.reference };
}

function MemberAskTeacherView({ language, target, openPaper, openKnowledge, userId }) {
  const en = language === 'eng';
  const contextKey = `student:${userId}:context`;
  const savedContext = readDraft(contextKey, { kind: 'general', reference: '' });
  const initialTarget = target || savedContext;
  const initialKnowledge=initialTarget.kind==='knowledge' ? pointsByLanguage[language].find(point=>String(point.sequence)===initialTarget.reference) : null;
  const initialQuestion=initialTarget.kind==='question'?teacherQuestionLocation(initialTarget.reference):null;
  const [changing,setChanging] = useState(initialTarget?.kind !== 'general' && !initialTarget?.reference);
  const contextId = useId();
  const contextToggle = useRef(null);
  const [kind,setKind]=useState(initialTarget?.kind || 'general');
  const [reference,setReference]=useState(initialTarget?.reference || '');
  const [bookKey,setBookKey]=useState(initialKnowledge?.book_key || initialQuestion?.bookKey || initialTarget?.bookKey || '');
  const [chapterCode,setChapterCode]=useState(initialKnowledge?.code || initialQuestion?.chapterCode || initialTarget?.chapterCode || '');
  const [questionSource,setQuestionSource]=useState(initialQuestion?.source || initialTarget?.questionSource || '');
  const [questionYear,setQuestionYear]=useState(initialQuestion?.year || initialTarget?.questionYear || '');
  const [questionPaper,setQuestionPaper]=useState(initialQuestion?.paper || initialTarget?.questionPaper || '');
  const [directory,setDirectory]=useState(null);
  const [directoryError,setDirectoryError]=useState('');
  const [directoryRetry,setDirectoryRetry]=useState(0);
  const [draftTarget, setDraftTarget] = useState(() => draftTargetFor(initialTarget, savedContext));
  const [message, setMessage, clearMessage] = useDraft(`student:${userId}:${draftTarget.kind}:${draftTarget.reference}`);
  const [rows,setRows]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [historyError, setHistoryError] = useState('');
  const historyRequest = useRef(0);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const selectedPoint=kind==='knowledge' ? pointsByLanguage[language].find(point=>String(point.sequence)===reference) : null;
  const selectedQuestion=kind==='question'?teacherQuestionLocation(reference):null;
  const selectedSource=selectedQuestion?.source || questionSource;
  const selectedYear=selectedQuestion?.year || questionYear;
  const selectedPaper=selectedQuestion?.paper || questionPaper;
  const selectedBook=selectedPoint?.book_key || selectedQuestion?.bookKey || bookKey;
  const selectedChapter=selectedPoint?.code || selectedQuestion?.chapterCode || chapterCode;
  const books=booksFor(language);
  const book=books.find(book=>book.key===selectedBook);
  const chapters=[...new Map((book?.points || []).map(point=>[point.code,point.chapter])).entries()];
  const knowledgeChoices=cardsByLanguage[language].filter(card=>card.book_key===selectedBook&&card.code===selectedChapter);
  const pastEntries=entriesByLanguage[language];
  const years=[...new Set(pastEntries.map(entry=>String(entry.year.year)))].sort((a,b)=>Number(a)-Number(b));
  const papers=['paper-1a','paper-1b','paper-2'].filter(paper=>pastEntries.some(entry=>String(entry.year.year)===selectedYear&&entry.key.split('|')[1]===paper));
  const directoryKey=`${language}:${selectedSource}:${selectedChapter}`;
  useEffect(()=>{
    if(kind!=='question'||!['examples','textbook'].includes(selectedSource)||!selectedChapter){setDirectory(null);setDirectoryError('');return;}
    const controller=new AbortController();setDirectory(null);setDirectoryError('');
    (async()=>{const questions=[];let offset=0,more;
      do{const response=await fetch(`/api/content/directory?${new URLSearchParams({source:selectedSource,language,chapter:selectedChapter,offset,limit:50})}`,{signal:controller.signal,cache:'no-store'});if(!response.ok)throw new Error();const data=await response.json();questions.push(...data.questions);offset+=data.questions.length;more=data.hasMore;if(more&&!data.questions.length)throw new Error();}while(more);
      if(!controller.signal.aborted)setDirectory({key:directoryKey,questions});
    })().catch(error=>{if(error.name!=='AbortError')setDirectoryError(directoryKey);});
    return()=>controller.abort();
  },[kind,language,selectedSource,selectedChapter,directoryRetry]);
  const [numberFilter,setNumberFilter]=useState('');
  useEffect(()=>setNumberFilter(''),[selectedSource,selectedYear,selectedPaper,selectedChapter]);
  const questionChoices=selectedSource==='past-paper'?pastEntries.filter(entry=>String(entry.year.year)===selectedYear&&entry.key.split('|')[1]===selectedPaper).map(entry=>({id:entry.key,number:entry.key.split('|')[2]})):directory?.key===directoryKey?directory.questions.map(question=>({id:question.id,number:selectedSource==='textbook'?exerciseNumber(question.id):question.number})):[];
  useEffect(()=>{if(isSupervision)return;writeDraft(contextKey,{kind,reference,draftTarget,...(['knowledge','question'].includes(kind)?{bookKey:selectedBook,chapterCode:selectedChapter}:{}),...(kind==='question'?{questionSource:selectedSource,questionYear:selectedYear,questionPaper:selectedPaper}:{})});},[contextKey,kind,reference,draftTarget,selectedBook,selectedChapter,selectedSource,selectedYear,selectedPaper]);
  useEffect(()=>{ if(target){const point=target.kind==='knowledge'?pointsByLanguage[language].find(point=>String(point.sequence)===target.reference):null,question=target.kind==='question'?teacherQuestionLocation(target.reference):null;setKind(target.kind);setReference(target.reference);setBookKey(point?.book_key || question?.bookKey || '');setChapterCode(point?.code || question?.chapterCode || '');setQuestionSource(question?.source || '');setQuestionYear(question?.year || '');setQuestionPaper(question?.paper || '');setChanging(target.kind !== 'general' && !target.reference);setDraftTarget(draftTargetFor(target, savedContext));} },[target]);
  useEffect(()=>{
    let live=true;
    async function refresh() {
      const request = ++historyRequest.current;
      try {
        const data = await api('tutoring');
        if (live && request === historyRequest.current) { setRows(data.rows); setHistoryError(''); }
      } catch (error) {
        if (live && request === historyRequest.current) setHistoryError(error.message);
      } finally {
        if (live) setLoading(false);
      }
    }
    refresh(); const timer=setInterval(refresh,30000); window.addEventListener('focus',refresh);
    return ()=>{live=false;clearInterval(timer);window.removeEventListener('focus',refresh);};
  },[]);
  const label=row=>row.kind==='question' ? (row.reference.startsWith('tb-')?(en?'Textbook · ':'课本习题 · '):'')+questionLabelFromKey(row.reference) : row.kind==='knowledge' ? `${knowledgeNumber(row.reference,language)}：${knowledgeTitle(row.reference,language)}` : en ? 'General study question' : '通用学习问题';
  function changeKind(next) {
    setKind(next); setReference(''); setBookKey(''); setChapterCode('');
    setQuestionSource(''); setQuestionYear(''); setQuestionPaper('');
    if (next === 'general') finishContext(next, '');
  }
  function finishContext(nextKind, nextReference) {
    setReference(nextReference);
    if (!nextReference && nextKind !== 'general') return;
    // An in-progress question keeps its draft while the student attaches or changes a reference.
    if (!message) setDraftTarget({ kind: nextKind, reference: nextReference });
    setChanging(false);
    requestAnimationFrame(() => contextToggle.current?.focus({ preventScroll: true }));
  }
  function openReference(itemKind, itemReference) {
    if (itemKind === 'question') openPaper(itemReference);
    else openKnowledge(itemReference);
  }
  async function submit(event){
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try{const result=await api('tutoring',{kind,reference,message});historyRequest.current++;setLoading(false);setRows(result.rows);setHistoryError('');clearMessage();setDraftTarget({kind,reference});setNotice(en?'Question sent.':'问题已发送。');}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <section className="tutoring-view ask-view">
    <h1>{isSupervision ? (en ? 'Question history' : '提问记录') : (en ? 'Ask a teacher' : '问老师')}</h1>
    {!isSupervision && <form data-tour="teacher-form" className="tutoring-form" onSubmit={submit}>
      <fieldset className="ask-composer-fields" disabled={busy}>
        <label className="ask-message">{en ? 'Your question' : '你的问题'}
          <textarea data-tour="teacher-message" required maxLength={5000} rows={4} value={message}
            onChange={event => setMessage(event.target.value)}
            placeholder={en ? 'Where are you stuck?' : '你卡在哪一步？'}/>
        </label>
        <div className={reference && !changing ? 'ask-context' : undefined}>
          {reference && !changing && <><Link2 aria-hidden="true"/><strong>{label({kind,reference})}</strong></>}
          <button ref={contextToggle} className="ask-context-toggle" type="button" aria-expanded={changing} aria-controls={contextId}
            onClick={() => setChanging(value => !value)}>
            {reference && !changing ? (en ? 'Change' : '更换') : <>
              <Link2 aria-hidden="true"/>
              {changing ? (en ? 'Hide link options' : '收起关联选项')
                : kind === 'general' ? (en ? 'Link a question or topic' : '关联题目或知识点')
                : (en ? 'Continue choosing a link' : '继续选择关联')}
              <ChevronDown className="ask-context-chevron" aria-hidden="true"/>
            </>}
          </button>
        </div>
        <div id={contextId} hidden={!changing}>
          {changing && <div className="ask-context-fields">
            <label>{en ? 'Link type' : '关联类型'}<select value={kind} onChange={event => changeKind(event.target.value)}>
              <option value="general">{en ? 'No link' : '不关联'}</option>
              <option value="question">{en ? 'Question' : '题目'}</option>
              <option value="knowledge">{en ? 'Knowledge point' : '知识点'}</option>
            </select></label>
            {kind==='knowledge' && <><label>{en?'Textbook':'课本'}<select data-teacher="book" required value={selectedBook} onChange={e=>{setBookKey(e.target.value);setChapterCode('');setReference('');}}><option value="">{en?'Choose a textbook':'选择课本'}</option>{books.map(book=><option key={book.key} value={book.key}>{book.name}</option>)}</select></label>{selectedBook && <label>{en?'Chapter':'章节'}<select data-teacher="chapter" required value={selectedChapter} onChange={e=>{setChapterCode(e.target.value);setReference('');}}><option value="">{en?'Choose a chapter':'选择章节'}</option>{chapters.map(([code,name])=><option key={code} value={code}>{code} · {name}</option>)}</select></label>}{selectedChapter && <label>{en?'Knowledge point':'知识点'}<select data-teacher="knowledge" required value={reference} onChange={e=>finishContext(kind,e.target.value)}><option value="">{en?'Choose a knowledge point':'选择知识点'}</option>{knowledgeChoices.map(card=>{const id=String(selectedPoint?.card_sequence===card.sequence?selectedPoint.sequence:card.sequence);return <option key={card.sequence} value={id}>{card.number}：{knowledgeTitle(card.sequence,language)}</option>;})}</select></label>}</>}
            {kind==='question' && <>
              <label>{en?'Question source':'题目来源'}<select data-teacher="source" required value={selectedSource} onChange={e=>{setQuestionSource(e.target.value);setQuestionYear('');setQuestionPaper('');setBookKey('');setChapterCode('');setReference('');}}><option value="">{en?'Choose a question source':'选择题目来源'}</option><option value="past-paper">{en?'Past papers':'真题'}</option><option value="examples">{en?'Textbook examples':'课本例题'}</option><option value="textbook">{en?'Textbook exercises':'课本习题'}</option></select></label>
              {selectedSource==='past-paper' && <>
                <label>{en?'Year':'年份'}<select data-teacher="year" required value={selectedYear} onChange={e=>{setQuestionYear(e.target.value);setQuestionPaper('');setReference('');}}><option value="">{en?'Choose a year':'选择年份'}</option>{years.map(year=><option key={year} value={year}>{year}</option>)}</select></label>
                {selectedYear && <label>{en?'Paper':'试卷'}<select data-teacher="paper" required value={selectedPaper} onChange={e=>{setQuestionPaper(e.target.value);setReference('');}}><option value="">{en?'Choose a paper':'选择试卷'}</option>{papers.map(paper=><option key={paper} value={paper}>{(en?{'paper-1a':'Paper 1A','paper-1b':'Paper 1B','paper-2':'Paper 2'}:{'paper-1a':'卷一甲部','paper-1b':'卷一乙部','paper-2':'卷二'})[paper]}</option>)}</select></label>}
              </>}
              {['examples','textbook'].includes(selectedSource) && <>
                <label>{en?'Textbook':'课本'}<select data-teacher="question-book" required value={selectedBook} onChange={e=>{setBookKey(e.target.value);setChapterCode('');setReference('');}}><option value="">{en?'Choose a textbook':'选择课本'}</option>{books.map(book=><option key={book.key} value={book.key}>{book.name}</option>)}</select></label>
                {selectedBook && <label>{en?'Chapter':'章节'}<select data-teacher="question-chapter" required value={selectedChapter} onChange={e=>{setChapterCode(e.target.value);setReference('');}}><option value="">{en?'Choose a chapter':'选择章节'}</option>{chapters.map(([code,name])=><option key={code} value={code}>{code} · {name}</option>)}</select></label>}
              </>}
              {(selectedSource==='past-paper'?selectedYear&&selectedPaper:['examples','textbook'].includes(selectedSource)&&selectedBook&&selectedChapter) && <label>{en?'Question number':'题号'}<input type="search" aria-label={en?'Filter question numbers':'搜索题号'} placeholder={en?'Filter by number':'输入题号筛选'} value={numberFilter} onChange={e=>{setNumberFilter(e.target.value);setReference('')}}/><select data-teacher="question"  required disabled={selectedSource!=='past-paper'&&directory?.key!==directoryKey} value={reference} onChange={e=>finishContext(kind,e.target.value)}><option value="">{en?'Choose a question':'选择题号'}</option>{questionChoices.filter(item=>String(item.number).includes(numberFilter.trim())).map(item=><option key={item.id} value={item.id}>{en?`${selectedSource==='examples'?'Example':'Q'} ${item.number}`:`${selectedSource==='examples'?'例题':'第'} ${item.number}${selectedSource==='examples'?'':' 题'}`}</option>)}</select>{selectedSource!=='past-paper'&&directory?.key!==directoryKey&&(directoryError===directoryKey?<span role="alert">{en?'Could not load questions.':'题目列表加载失败。'} <Button type="button" variant="ghost" onClick={()=>setDirectoryRetry(value=>value+1)}>{en?'Retry':'重试'}</Button></span>:<span role="status">{en?'Loading…':'加载中…'}</span>)}</label>}
            </>}{reference && <Button type="button" variant="ghost" className="ask-preview" onClick={()=>openReference(kind,reference)}>{en?'View selected content':'查看所选内容'}</Button>}

          </div>}
        </div>
      </fieldset>
      <div className="ask-form-footer">
        <Button type="submit" disabled={busy || !message.trim() || (kind !== 'general' && !reference)}>
          {busy ? (en ? 'Sending…' : '发送中…') : (en ? 'Send question' : '发送问题')}
        </Button>
        {notice && <p className="ask-status" role="status">{notice}</p>}
        {error && <p className="ask-status" role="alert">{error}</p>}
      </div>
    </form>}
    <section className="ask-history" aria-label={en ? 'Question history' : '提问记录'}>
      {!isSupervision && <h2>{en ? 'Question history' : '提问记录'}</h2>}
      {loading && <p role="status">{en ? 'Loading…' : '正在加载…'}</p>}
      {historyError && <p role="alert">{historyError}</p>}
      {!loading && !historyError && !rows.length && <p>{en ? 'No questions yet.' : '暂无提问。'}</p>}
      {rows.map(row => <article className="tutoring-thread" key={row.id}>
        <div className="tutoring-thread-heading">
          {row.kind === 'general' ? <strong>{en ? 'General question' : '通用问题'}</strong> :
            <button type="button" onClick={() => openReference(row.kind, row.reference)}>{label(row)}</button>}
          <span>{row.reply ? (en ? 'Answered' : '已回复') : (en ? 'Awaiting reply' : '待回复')}</span>
        </div>
        <time dateTime={new Date(row.created_at).toISOString()}>{new Date(row.created_at).toLocaleString(en ? 'en-HK' : 'zh-CN')}</time>
        <p className="tutoring-message">{row.message}</p>
        {row.reply && <div className="teacher-reply">
          <strong>{en ? 'Teacher reply' : '老师回复'}</strong>
          <p className="tutoring-message">{row.reply}</p>
          <time dateTime={new Date(row.replied_at).toISOString()}>{new Date(row.replied_at).toLocaleString(en ? 'en-HK' : 'zh-CN')}</time>
        </div>}
      </article>)}
    </section>
  </section>;
}
