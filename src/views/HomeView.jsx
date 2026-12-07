import { ArrowRight, BookOpen, CircleAlert, ExternalLink, FileQuestion, MessageCircle, Sigma } from 'lucide-react';
import { StudyDashboard } from '../components/StudyDashboard';
import { cardsByLanguage } from '../lib/data';
import { isSupervision } from '../lib/supervision';

const mathTextbooksUrl = 'https://github.com/rodrickgao/dse-math-textbooks';

export function HomeView({ language, navigate, lastQuestion, mistakeCount, userId, mistakes, mastered, openQuestion, openKnowledge }) {
  const en = language === 'eng';
  const physicsSections = [
    ['bank', FileQuestion, en ? 'Question bank' : '题库', en ? 'Past papers, exercises and examples' : '真题、习题与例题'],
    ['textbook', BookOpen, en ? 'Knowledge library' : '课本知识库', en ? `${cardsByLanguage[language].length} knowledge points` : `${cardsByLanguage[language].length} 个知识点`],
    ['mistakes', CircleAlert, en ? 'Mistake notebook' : '错题库', en ? `${mistakeCount} to review` : `${mistakeCount} 道待复习`],
    ['ask', MessageCircle, isSupervision ? (en ? 'Question history' : '提问记录') : (en ? 'Ask a teacher' : '问老师'),
      isSupervision ? (en ? 'Questions and replies' : '提问与老师回复') : (en ? 'My questions' : '我的提问')],
  ];
  return <div className="home-view page-enter">
    <section className="welcome-row"><h1>{en ? 'My study desk' : '我的学习'}</h1></section>
    <StudyDashboard lastQuestion={lastQuestion} mastered={mastered} userId={userId} language={language} mistakes={mistakes} openQuestion={openQuestion} openKnowledge={openKnowledge} navigate={navigate}>
      <div className="home-subjects">
        {!isSupervision && <section className="home-subject" aria-labelledby="home-mathematics">
          <h2 id="home-mathematics">{en ? 'Mathematics' : '数学'}</h2>
          <div className="home-subject-cards">
            <a className="library-card math-library-card" href={mathTextbooksUrl} target="_blank" rel="noopener">
              <span className="library-icon"><BookOpen aria-hidden="true" strokeWidth={1.7}/></span>
              <span className="math-library-label">
                <strong>{en ? 'Textbook self-study resources' : '課本自學資源'}</strong>
                <span className="library-detail">{en ? 'Six book volumes · PDF' : '4A 至 6B · 六冊 PDF'}</span>
              </span>
              <ExternalLink className="math-library-arrow" aria-hidden="true" strokeWidth={1.7}/>
            </a>
            <a className="library-card math-library-card" href={en ? '/math/past-papers/#en' : '/math/past-papers/#zh'}>
              <span className="library-icon"><Sigma aria-hidden="true" strokeWidth={1.7}/></span>
              <span className="math-library-label">
                <strong>{en ? 'DSE Mathematics past papers' : 'DSE 數學真題'}</strong>
                <span className="library-detail">{en ? 'Browse by year and paper' : '按年份及試卷練習'}</span>
              </span>
              <ArrowRight className="math-library-arrow" aria-hidden="true" strokeWidth={1.7}/>
            </a>
          </div>
        </section>}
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
