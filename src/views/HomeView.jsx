import { ArrowRight, BookOpen, CircleAlert, ExternalLink, FileQuestion, MessageCircle } from 'lucide-react';
import { StudyDashboard } from '../components/StudyDashboard';
import { cardsByLanguage } from '../lib/data';
import { isSupervision } from '../lib/supervision';

const mathTextbooksUrl = 'https://github.com/rodrickgao/dse-math-textbooks';

export function MathHome({ language }) {
  const en = language === 'eng';
  return <div className="home-view page-enter" lang={en ? 'en' : 'zh'}>
    <section className="welcome-row"><h1>{en ? 'Mathematics' : '数学'}</h1></section>
    <div className="study-dashboard">
      <section className="continue-study">
        <div>
          <h2>{en ? 'DSE past papers' : 'DSE 数学真题'}</h2>
          <p>{en ? 'Practise by year and paper' : '按年份和试卷练习'}</p>
        </div>
        <a data-tour="math-paper" className="math-start" href={en ? '/math/past-papers/#en' : '/math/past-papers/#zh'}>
          {en ? 'Open past papers' : '进入真题'} <ArrowRight size={18}/>
        </a>
      </section>
      <details className="studio-books"><summary data-tour="math-books" className="library-card math-library-card">
        <span className="library-icon"><BookOpen aria-hidden="true" strokeWidth={1.7}/></span>
        <span className="math-library-label">
          <strong>{en ? 'Textbook self-study resources' : '课本自学资源'}</strong>
          <span className="library-detail">{en ? 'Six book volumes · PDF' : '4A 至 6B · 六册 PDF'}</span>
        </span>
        <ArrowRight className="math-library-arrow" aria-hidden="true" strokeWidth={1.7}/>
      </summary><div>{[369,360,449,390,307,399].map((size,i)=>{const book=['4A','4B','5A','5B','6A','6B'][i];return <a data-tour={i===0?"math-volume":undefined} key={book} href={mathTextbooksUrl+'/releases/latest/download/'+book+'.pdf'}>{book} · {size} MB <ExternalLink size={14}/></a>})}</div></details>
    </div>
  </div>;
}

export function HomeView({ language, navigate, lastQuestion, mistakeCount, userId, mistakes, mastered, openQuestion, openKnowledge }) {
  const en = language === 'eng';
  const physicsSections = [
    ['bank', FileQuestion, en ? 'Question bank' : '题库', en ? 'Past papers, exercises and examples' : '真题、习题与例题'],
    ['textbook', BookOpen, en ? 'Knowledge library' : '课本知识库', en ? `${cardsByLanguage[language].length} knowledge points` : `${cardsByLanguage[language].length} 个知识点`],
    ['mistakes', CircleAlert, en ? 'Mistake notebook' : '错题库', en ? `${mistakeCount} to review` : `${mistakeCount} 道待复习`],
    ['ask', MessageCircle, isSupervision ? (en ? 'Question history' : '提问记录') : (en ? 'Ask a teacher' : '问老师'),
      isSupervision ? (en ? 'Questions and replies' : '提问与老师回复') : (en ? 'My questions' : '我的提问')],
  ];
  return <div className="home-view page-enter" lang={en?"en":"zh-CN"}>
    <section className="welcome-row"><h1>{en ? 'My study desk' : '我的学习'}</h1></section>
    <StudyDashboard lastQuestion={lastQuestion} mastered={mastered} userId={userId} language={language} mistakes={mistakes} openQuestion={openQuestion} openKnowledge={openKnowledge} navigate={navigate}>
      <div className="home-subjects">
        <section className="home-subject" aria-labelledby="home-physics">
          <h2 id="home-physics">{en ? 'Physics' : '物理'}</h2>
          <div className="home-subject-cards home-physics-cards">
            {physicsSections.map(([id, Icon, title, detail]) =>
              <button type="button" key={id} className="library-card" onClick={() => navigate(id)}>
                <span className="library-icon"><Icon aria-hidden="true" strokeWidth={1.7}/></span>
                <strong>{title}</strong>
                <span className="library-detail">{detail}</span>
              </button>
            )}
          </div>
        </section>
      </div>
    </StudyDashboard>
  </div>;
}
