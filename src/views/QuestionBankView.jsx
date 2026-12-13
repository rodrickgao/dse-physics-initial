import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMembership } from '../components/Membership';
import { searchQuestions } from '../lib/question-search-loader';
import { useContentMotion } from '../lib/use-content-motion';
import { paperYearsFor,networkKey,questionIdentity,questionLabelFromKey } from '../lib/data';
import { readSaved } from '../lib/study-state';
import { readSearchSession, saveSearchSession } from '../lib/search-session';
import { ArrowLeft, ArrowRight, Search } from 'lucide-react';

export function QuestionBankView({ language, navigate, initialQuery = '', lastQuestion, openQuestion, openKnowledge }) {
  const en=language==='eng', membership=useMembership();
  const years=paperYearsFor(language).reverse();
  const [pickedYear,setYear]=useState(0),[pickedPaper,setPaper]=useState(0),[pickedItem,setItem]=useState(0);
  const year=years[pickedYear]||years[0], paper=year?.papers[pickedPaper]||year?.papers[0];
  const questions=paper?.questions||[], item=questions[pickedItem]||questions[0];
  const params=new URLSearchParams(location.hash.split('?')[1]||'');
  const [source,setSource]=useState(()=>params.get('source')||'all');
  const [query,setQuery]=useState(()=>params.get('q')??initialQuery);
  const [data,setData]=useState(null), [error,setError]=useState(null), [retry,setRetry]=useState(0);
  const [limit,setLimit]=useState(()=>readSearchSession(membership.userId)?.hash===location.hash?readSearchSession(membership.userId).limit:30);
  const [search,setSearch]=useState(query);
  const restored=useRef(false);
  useEffect(()=>{const timer=setTimeout(()=>setSearch(query),180);return()=>clearTimeout(timer);},[query]);
  useEffect(()=>{const handler=()=>{if(location.hash.startsWith('#bank')){const p=new URLSearchParams(location.hash.split('?')[1]);setQuery(p.get('q')||'');setSource(p.get('source')||'all');setLimit(30);}};addEventListener('popstate',handler);addEventListener('hashchange',handler);return()=>{removeEventListener('popstate',handler);removeEventListener('hashchange',handler);};},[]);
  useEffect(()=>{const p=new URLSearchParams({q:query});if(source!=='all')p.set('source',source);history.replaceState(history.state,'',`#bank?${p}`);},[source,query]);
  const currentKey=JSON.stringify([source,language,query,limit,membership.revision]);
  useEffect(()=>{
    if(!search.trim())return;
    const controller=new AbortController(),key=JSON.stringify([source,language,search,limit,membership.revision]);
    setError(null);
    searchQuestions(language,search,{source,offset:Math.max(0,limit-30),limit:30,signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted){setData({...result,key});setError(null);}})
      .catch(()=>{if(!controller.signal.aborted)setError(key);});
    return()=>controller.abort();
  },[source,language,membership.revision,retry,search,limit]);
  const ready=data?.key===currentKey, failed=error===currentKey;
  const ranked=ready?data.results:[];
  const results=ranked;
  const resultsRef=useRef(null);
  const resultsHeight=useRef(0);
  useLayoutEffect(()=>{if(ready&&resultsRef.current)resultsHeight.current=resultsRef.current.offsetHeight;},[ready,data]);
  useContentMotion(resultsRef,`${search}:${limit}:${language}`,'',{initial:true,ready});
  const intent={concepts:[]};
  useEffect(()=>{if(!ready||restored.current)return;restored.current=true;const saved=readSearchSession(membership.userId);if(saved?.hash===location.hash)requestAnimationFrame(()=>window.scrollTo({top:saved.scroll,behavior:'instant'}));},[ready,data,membership.userId]);
  const updateQuery=value=>{if(!value)setSource('all');setQuery(value);setLimit(30);restored.current=true;};
  const sources=[['all',en?'All':'全部'],['past-paper',en?'Past papers':'真题'],['textbook',en?'Exercises':'课本习题'],['examples',en?'Examples':'课本例题'],['knowledge',en?'Knowledge':'知识点']];
  const sourceLabel=id=>sources.find(s=>s[0]===id)?.[1]||'';
  const open=entry=>{saveSearchSession(membership.userId,{key:entry.key,hash:location.hash,scroll:scrollY,limit});entry.source==='knowledge'?openKnowledge(entry.sequence):openQuestion(entry.key);};
  const last=lastQuestion ? { key: lastQuestion } : readSaved(`dse-last-study-${membership.userId}`,null);
  return <div className="question-bank-view page-enter">
    <div className="view-heading"><h1>{en?'Question bank':'题库'}</h1></div>
    <form className="bank-search" onSubmit={event=>{event.preventDefault();setSearch(query);}}><Search aria-hidden="true" strokeWidth={1.8}/><input data-tour="bank-search" type="search" id="bank-search" aria-label={en?'Describe what you want to practise':'描述你想练习的内容'} placeholder={en?'Search by topic, situation or method':'搜索知识点、情境或解题方法'} value={query} onChange={event=>updateQuery(event.target.value)}/>{query&&<button type="button" onClick={()=>updateQuery('')} aria-label={en?'Clear search':'清空搜索'}>×</button>}</form>
    {query.trim()&&<div className="studio-tabs">{sources.map(([id,label])=><button key={id} aria-pressed={id===source} onClick={()=>{setLimit(30);setSource(id)}}>{label}{ready&&data.counts?' · '+data.counts[id]:''}</button>)}</div>}
    {query.trim()?<section ref={resultsRef} className="bank-search-results" aria-live="polite" aria-busy={!failed&&!ready} style={{minHeight:!failed&&!ready?resultsHeight.current||undefined:undefined}}>
      {failed?<p role="alert">{en?'Search could not be loaded.':'搜索加载失败。'}<button onClick={()=>setRetry(v=>v+1)}>{en?'Retry':'重试'}</button></p>:!ready?<p className="search-loading" role="status">{en?'Searching…':'正在搜索…'}</p>:<>
        <p className="search-summary">{en?'Sorted by relevance':'按相关程度排序'} · {data?.total || 0} {en?'results':'条结果'}</p>
        {!!intent.concepts.length&&<p className="search-understood">{en?'Topics recognised: ':'识别到：'}{intent.concepts.map(c=>en?c.aliases.find(a=>/^[a-z]/.test(a)):c.label).join(' · ')}</p>}
        {results.slice(0,limit).map(entry=><button className="bank-search-result" key={entry.key} onClick={()=>open(entry)}><small className="search-source">{sourceLabel(entry.source)}</small><strong>{entry.label||questionLabelFromKey(entry.key)}</strong><span>{entry.source==='knowledge'&&!membership.active?entry.chapter:entry.excerpt}</span>{!!entry.matchLabels?.length&&<small className="search-match">{en?'Related concepts':'匹配概念'} · {(en?entry.matchLabelsEn||entry.matchLabels:entry.matchLabels).slice(0,3).join(' · ')}</small>}</button>)}
        {!results.length&&<p>{en?'No matching questions. Try another keyword.':'没有找到相关题目，请换个关键词。'}</p>}
        {limit>30&&<button className="search-more" onClick={()=>setLimit(v=>Math.max(30,v-30))}>{en?'Previous page':'上一页'}</button>}{data?.hasMore&&<button className="search-more" onClick={()=>setLimit(v=>v+30)}>{en?'Next page':'下一页'}</button>}
      </>}
    </section>:<>
      {item&&<form className="studio-jump" onSubmit={e=>{e.preventDefault();openQuestion(networkKey(year.year,pickedPaper,questionIdentity(item,questions.indexOf(item))))}}>
        <label>{en?'Year':'年份'}<select value={years.indexOf(year)} onChange={e=>{setYear(+e.target.value);setPaper(0);setItem(0)}}>{years.map((y,i)=><option key={i} value={i}>{y.year}</option>)}</select></label>
        <label>{en?'Paper':'试卷'}<select value={pickedPaper} onChange={e=>{setPaper(+e.target.value);setItem(0)}}>{year.papers.slice(0,3).map((paper,i)=><option key={i} value={i}>{en?paper.title:['卷一甲部','卷一乙部','卷二'][i]}</option>)}</select></label>
        <label>{en?'Question':'题号'}<select value={questions.indexOf(item)} onChange={e=>setItem(+e.target.value)}>{questions.map((q,i)=><option key={i} value={i}>{q.label}</option>)}</select></label>
        <button>{en?'Open question':'开始练习'} <ArrowRight size={17}/></button>
      </form>}
      {last?.key&&<button className="bank-continue" onClick={()=>openQuestion(last.key)}><span>{en?'Continue learning':'继续上次学习'} · {questionLabelFromKey(last.key)}</span><ArrowRight/></button>}
      <ol className="question-bank-options bank-learning-path" aria-label={en?'Learning sequence':'学习顺序'}>{[
        {id:'examples',title:en?'Textbook examples':'课本例题',detail:en?'Learn the method.':'学习解题方法。'},
        {id:'exercises',title:en?'Textbook exercises':'课本习题',detail:en?'Practise by topic.':'按章节练习。'},
        {id:'papers',title:en?'Past papers':'真题',detail:en?'Apply what you know.':'用历届真题检验所学。'}
      ].map(({id,title,detail},index)=><li key={id}><button data-tour={`bank-${id}`} className="question-bank-option" onClick={()=>navigate(id)}><span className="bank-step-number" aria-hidden="true">{index+1}</span><span className="bank-step-copy"><strong>{title}</strong><span>{detail}</span></span></button></li>)}</ol>
    </>}
  </div>;
}
export function QuestionBankBack({language,navigate}) {return <button className="question-bank-back" onClick={()=>navigate('bank')}><ArrowLeft/>{language==='eng'?'Question bank':'题库'}</button>;}
