import { useMemo } from 'react';
import { readSaved } from '../lib/study-state';
import { questionLabelFromKey } from '../lib/data';
import { HomeWeakTopics } from './HomeWeakTopics';

export function StudyDashboard({ userId, language, lastQuestion, mistakes, mastered, openQuestion, openKnowledge, navigate, children }) {
  const en = language === 'eng';
  const last = lastQuestion ? { key: lastQuestion } : readSaved(`dse-last-study-${userId}`, null);
  // Parent updates these only after the server has committed a status change.
  const revision = useMemo(() => ({ userId, mistakes, mastered }), [userId, mistakes, mastered]);
  return <div className="study-dashboard">
    <section className="continue-study">
      <div>
        <h2>{last?.key ? (en ? 'Continue learning' : '继续上次学习') : (en ? 'Start learning' : '开始学习')}</h2>
        <p>{en?'Physics':'物理'} · {last?.key ? questionLabelFromKey(last.key) : (en?'Choose a paper or practise by chapter':'按年份选真题，或按章节练习')}</p>
      </div>
      <button onClick={() => last?.key ? openQuestion(last.key) : navigate('bank')}>
        {last?.key ? (en ? 'Continue' : '继续学习') : (en ? 'Open question bank' : '进入题库')}
      </button>
    </section>
    <HomeWeakTopics key={userId} language={language} revision={revision} openKnowledge={openKnowledge}/>
    {children}
  </div>;
}
