import { isSupervision } from '../lib/supervision';
import { MEMBERSHIP_ENABLED } from '../lib/access-policy';
import { useEffect, useRef, useState } from 'react';
import { Atom, Sigma, Home, FileQuestion, BookOpen, CircleAlert, MoreHorizontal, Crown, MessageCircle, Clock3 } from "lucide-react";
import { useMembership } from './Membership';
export function MobileNavigation({math,page,language,navigate,focusTime}) {
  const [open,setOpen]=useState(false),root=useRef(null),moreToggle=useRef(null),membership=useMembership();const en=language==='eng';
  useEffect(()=>{setOpen(false);},[page]);
  useEffect(()=>{if(!open)return;const dismiss=e=>{const keyboard=e.type==='keydown';if(keyboard?e.key==='Escape':!root.current?.contains(e.target)){setOpen(false);if(keyboard)moreToggle.current?.focus();}};document.addEventListener('pointerdown',dismiss);document.addEventListener('keydown',dismiss);return()=>{document.removeEventListener('pointerdown',dismiss);document.removeEventListener('keydown',dismiss);};},[open]);
  const entries=math ? [['math',en?'Home':'主页',Home],['home',en?'Physics':'切换物理',Atom],['focus',en?'Timer':'计时',Clock3]] : [['home',en?'Home':'主页',Home],['bank',en?'Questions':'题库',FileQuestion],['textbook',en?'Library':'知识库',BookOpen],['mistakes',en?'Mistakes':'错题库',CircleAlert]];
  const more=[['membership',membership.active?(en?'My membership':'我的会员'):(en?'Membership':'开通会员'),Crown],['ask',isSupervision ? (en ? 'Question history' : '提问记录') : (en ? 'Ask a teacher' : '问老师'),MessageCircle]].filter(([id])=>id !== 'membership' || (MEMBERSHIP_ENABLED && !isSupervision));
  if (math) more.splice(0,more.length,['support',en?'Support':'技术支持',MessageCircle]);
  else if (!isSupervision) more.push(['math',en?'Switch to maths':'切换数学',Sigma],['focus',en?'Focus timer':'专注计时',Clock3]);
  return <nav ref={root} className="mobile-nav compact-mobile-nav" data-math={math} aria-label={en?'Main navigation':'主导航'}>{entries.map(([id,label,Icon])=><button key={id} aria-current={page===id?'page':undefined} className={page===id?'active':''} onClick={()=>navigate(id)}><Icon/><span>{label}</span></button>)}<button ref={moreToggle} aria-expanded={open} aria-controls="mobile-more-menu" className={more.some(([id])=>id===page)?'active':''} onClick={()=>setOpen(v=>!v)}><MoreHorizontal/><span>{en?'More':'更多'}</span></button>{open&&<div id="mobile-more-menu" className="mobile-more-menu">{more.map(([id,label,Icon])=><button key={id} aria-current={page===id?'page':undefined} onClick={()=>{setOpen(false);navigate(id);}}><Icon/><span>{label}</span>{id==='focus' && <span className="mobile-focus-time">{focusTime}</span>}</button>)}</div>}</nav>;
}
