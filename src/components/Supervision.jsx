import { ArrowLeft, Eye, UserRound } from 'lucide-react';
import { regionLabel } from '../lib/region-catalog';
import { supervisedStudentId } from '../lib/supervision';

export function SupervisionBar({ user, language }) {
  const en = language === 'eng';
  const returnTo = supervisedStudentId ? `/admin.html#users?student=${supervisedStudentId}` : '/admin.html#users';
  return <aside className="supervision-bar" aria-label={en ? 'Student supervision' : '学生监督视图'}>
    <div><Eye aria-hidden="true"/><strong>{en ? 'Student view' : '学生视角'}</strong>
      <span className="supervision-badge">{en ? 'Read-only' : '只读'}</span>
      {user && <span className="supervision-name">{user.nickname || user.email}</span>}
    </div>
    <a href={returnTo}><ArrowLeft aria-hidden="true"/>{en ? 'Back to admin' : '返回后台'}</a>
  </aside>;
}

export function SupervisedProfile({ user, focusMinutes, language }) {
  const en = language === 'eng';
  const items = [
    [en ? 'Email' : '邮箱', user.email],
    [en ? 'Grade' : '年级', user.grade],
    [en ? 'Region' : '地区', user.region && regionLabel(user.region, language)],
    [en ? 'Target grade' : '目标等级', user.target],
    [en ? 'Target subject' : '目标专业', user.targetMajor],
    [en ? 'Focus time' : '累计专注', en ? `${focusMinutes} min` : `${focusMinutes} 分钟`],
  ];
  return <section className="supervised-profile">
    <div className="view-heading"><h1>{en ? 'Student profile' : '学生资料'}</h1></div>
    <div className="supervised-profile-card">
      <div className="supervised-profile-name">
        {user.avatarUrl ? <img src={user.avatarUrl} alt=""/> : <UserRound aria-hidden="true"/>}
        <div><h2>{user.nickname || user.email}</h2>
        {!user.profileComplete && <p>{en ? 'Registration profile incomplete' : '注册资料待完善'}</p>}</div>
      </div>
      <dl>{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value || '—'}</dd></div>)}</dl>
    </div>
  </section>;
}
