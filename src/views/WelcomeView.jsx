import { Atom, BookOpen, NotebookPen } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { MEMBERSHIP_ENABLED } from '../lib/access-policy';

const promotion = [
  ['Built by a top BBA (IBGM) student', '由神科 BBA（IBGM）学霸打造'],
  MEMBERSHIP_ENABLED
    ? ['Focused on learning', '纯干货，不卖焦虑']
    : ['All features are free, with a focus on learning', '全部功能免费，纯干货，不卖焦虑'],
  ['2,400 questions and 281 knowledge points, down to the details', '2400 道题，281 个知识点，不漏每一个细节'],
  ['Save mistakes automatically and practise them anytime', '错题自动整理到错题本，随时练习'],
];

const highlights = [
  [Atom, 'Learn the concept', '学懂概念', 'Review the key ideas and equations.', '重温重点概念与公式。'],
  [BookOpen, 'Work through the method', '掌握解题方法', 'Practise with worked examples and past papers.', '用课本例题与历届真题练习。'],
  [NotebookPen, 'Review your mistakes', '重温错题', 'Save questions to revisit in your own time.', '把做错的题目留待重练。'],
];

export function WelcomeView({ language, onAuth, loginButton }) {
  const en = language === 'eng';
  return <main className="physics-welcome" lang={en ? 'en' : 'zh-CN'}>
    <header className="physics-welcome-header">
      <BrandLogo language="eng" />
      <button ref={loginButton} type="button" onClick={() => onAuth('login')}>{en ? 'Log in' : '登录'}</button>
    </header>
    <section className="physics-hero">
      <div className="physics-hero-copy">
        <h1>{en ? 'DSE Physics' : 'DSE物理'}{' '}<span>{en ? 'Understand every step' : '每一步都弄懂'}</span></h1>
        <p>{en ? 'Build understanding with worked solutions, then put it to the test with past papers.' : '跟着详解学会推导，再用历届真题检验所学。'}</p>
        <ul className="physics-promotion" role="list">
          {promotion.map(([english, chinese]) => <li key={chinese}>{en ? english : chinese}</li>)}
        </ul>
        <div className="physics-hero-actions">
          <button type="button" onClick={() => onAuth('register')}>{en ? 'Get started' : '开始学习'}</button>
        </div>
      </div>
      <div className="physics-orbit" aria-hidden="true">
        <div className="physics-orbit-visual">
          <span className="orbit-axis orbit-axis-horizontal"/><span className="orbit-axis orbit-axis-vertical"/>
          <span className="orbit-track orbit-track-outer"/><span className="orbit-track orbit-track-inner"/>
          <span className="orbit-path orbit-path-first"><i/></span>
          <span className="orbit-path orbit-path-second"><i/></span>
          <span className="orbit-path orbit-path-third"><i/></span>
          <span className="orbit-core"/>
        </div>
      </div>
    </section>
    <ul className="physics-highlights">
      {highlights.map(([Icon, titleEn, titleZh, detailEn, detailZh]) => <li key={titleEn}>
        <Icon aria-hidden="true" strokeWidth={1.7}/>
        <div><h2>{en ? titleEn : titleZh}</h2><p>{en ? detailEn : detailZh}</p></div>
      </li>)}
    </ul>
  </main>;
}
