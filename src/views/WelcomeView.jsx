import { Atom, BookOpen, NotebookPen } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { MEMBERSHIP_ENABLED } from '../lib/access-policy';

const highlights = [
  [Atom, 'Learn the concept', '学懂概念', 'Review the key ideas and equations.', '重温重点概念与公式。'],
  [BookOpen, 'Work through the method', '掌握解题方法', 'Practise with worked examples and past papers.', '用课本例题与历届真题练习。'],
  [NotebookPen, 'Review your mistakes', '重温错题', 'Save questions to revisit in your own time.', '把做错的题目留待重练。'],
];

export function WelcomeView({ language, onAuth, loginButton }) {
  const en = language === 'eng';
  return <main className="physics-welcome" lang={en ? 'en' : 'zh-CN'}>
    <header className="physics-welcome-header">
      <BrandLogo language={language} />
      <button ref={loginButton} type="button" onClick={() => onAuth('login')}>{en ? 'Sign in' : '登录'}</button>
    </header>
    <section className="physics-hero">
      <div className="physics-hero-copy">
        <h1>{en ? 'DSE Physics / Mathematics' : 'DSE 物理与数学'}{' '}<span>{en ? 'Make every mark count' : '吃透每一分'}</span></h1>
        <ul className="physics-promotion" role="list">
          <li>{en ? 'Built by a top IBGM student' : '神科 IBGM 学霸打造'}</li>
          {!MEMBERSHIP_ENABLED && <li>{en ? 'All features are free' : '全部功能免费'}</li>}
          <li>{en ? 'Topic exercises for every DSE Physics chapter' : 'DSE 物理所有章节练习'}</li>
          <li>{en ? '2012–2026 maths and physics papers, with answers and selected worked solutions' : '2012–2026 数学与物理真题、答案及部分详解'}</li>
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
    <ul className="physics-highlights" role="list">
      {highlights.map(([Icon, titleEn, titleZh, detailEn, detailZh]) => <li key={titleEn}>
        <Icon aria-hidden="true" strokeWidth={1.7}/>
        <div><h2>{en ? titleEn : titleZh}</h2><p>{en ? detailEn : detailZh}</p></div>
      </li>)}
    </ul>
  </main>;
}
