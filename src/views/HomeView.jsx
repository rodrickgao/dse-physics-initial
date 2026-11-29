import { BookOpen, CircleAlert, FileQuestion, MessageCircle } from 'lucide-react';
import { StudyDashboard } from '../components/StudyDashboard';
import { cardsByLanguage } from '../lib/data';
import { isSupervision } from '../lib/supervision';

export function HomeView({ language, navigate, lastQuestion, mistakeCount, userId, mistakes, mastered, openQuestion, openKnowledge }) {
  const en = language === 'eng';
  const sections = [
    ['bank', FileQuestion, en ? 'Question bank' : '题库', en ? 'Past papers, exercises and examples' : '真题、习题与例题'],
    ['textbook', BookOpen, en ? 'Knowledge library' : '课本知识库', en ? `${cardsByLanguage[language].length} knowledge points` : `${cardsByLanguage[language].length} 个知识点`],
    ['mistakes', CircleAlert, en ? 'Mistake notebook' : '错题库', en ? `${mistakeCount} to review` : `${mistakeCount} 道待复习`],
    ['ask', MessageCircle, isSupervision ? (en ? 'Question history' : '提问记录') : (en ? 'Ask a teacher' : '问老师'),
      isSupervision ? (en ? 'Questions and replies' : '提问与老师回复') : (en ? 'My questions' : '我的提问')],
  ];
  return <div className="home-view page-enter">
    <section className="welcome-row"><h1>{en ? 'My study desk' : '我的学习'}</h1></section>
    <StudyDashboard lastQuestion={lastQuestion} mastered={mastered} userId={userId} language={language} mistakes={mistakes} openQuestion={openQuestion} openKnowledge={openKnowledge} navigate={navigate}>
      <section className="section-grid" aria-label={en ? 'Study tools' : '学习工具'}>
        {sections.map(([id, Icon, title, detail]) =>
          <button type="button" key={id} className="library-card" onClick={() => navigate(id)}>
            <span className="library-icon"><Icon aria-hidden="true" strokeWidth={1.7}/></span>
            <strong>{title}</strong>
            <span className="library-detail">{detail}</span>
          </button>
        )}
      </section>
    </StudyDashboard>
  </div>;
}
