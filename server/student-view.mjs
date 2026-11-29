import { publicProfile } from './profile.mjs';

const studentRoute = /^\/api\/admin\/student-view\/([1-9]\d*)\/(.+)$/;
const contentRoute = /^content\/(?:report|question|directory|search|links|related|mistake-summary|recommendations)$/;

export function createStudentView({ get, fail, progress, content, learning, tutoring, management, membershipEnabled, questions }) {
  return function studentView(req, res, url, admin) {
    if (!admin) fail(401, '请先登录管理后台。');
    if (admin.role !== 'admin') fail(403, '仅管理员可以查看学生视角。');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      fail(405, '学生视角只允许读取。');
    }
    const match = studentRoute.exec(url.pathname);
    const id = Number(match?.[1]);
    if (!Number.isSafeInteger(id)) fail(404, '找不到学生。');
    const student = get("SELECT id,email,role,nickname,grade,region,target,target_major,avatar,avatar_version FROM users WHERE id=? AND role='student'", id);
    if (!student) fail(404, '找不到学生。');

    const send = value => res.end(JSON.stringify(value));
    const route = match[2];
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Vary', 'Cookie');
    if (contentRoute.test(route)) {
      url.pathname = '/api/' + route;
      return content.handle(req, res, url, student, admin);
    }
    for (const name of url.searchParams.keys()) {
      if (route !== 'weak-topics' || name !== 'language' || url.searchParams.getAll(name).length !== 1) {
        fail(400, '请求参数不正确。');
      }
    }
    switch (route) {
      case 'auth/session': {
        const { hasPassword, ...user } = publicProfile(student);
        if (student.avatar === 'upload') user.avatarUrl = `/api/admin/student-view/${id}/avatar`;
        const recent = get("SELECT target,at FROM learning_activity WHERE user_id=? AND action IN ('question_view','answer_view','reasoning_view') ORDER BY at DESC, id DESC LIMIT 1", id);
        const visit = get(`SELECT target,started_at FROM page_visits WHERE user_id=?
          AND (target LIKE 'papers?question=%' OR target LIKE 'examples?question=%' OR target LIKE 'exercises?question=%')
          ORDER BY started_at DESC, rowid DESC LIMIT 1`, id);
        const visitedQuestion = new URLSearchParams(visit?.target.split('?')[1]).get('question');
        const latest = questions.has(visitedQuestion) && visit.started_at >= (recent?.at ?? 0) ? visitedQuestion : recent?.target;
        const focus = get('SELECT COALESCE(SUM(elapsed_ms),0) AS total FROM focus_sessions WHERE user_id=?', id);
        return send({ user, lastQuestion: questions.has(latest) ? latest : '', focusMinutes: Math.round(focus.total / 60000) });
      }
      case 'avatar': {
        const avatar = get('SELECT avatar_data FROM users WHERE id=?', id)?.avatar_data;
        if (!avatar) fail(404, '找不到头像。');
        res.setHeader('Content-Type', 'image/webp');
        return res.end(Buffer.from(avatar));
      }
      case 'mistakes':
        return send(progress.read(id));
      case 'mistakes/trash':
        return send({ trash: progress.listTrash(id) });
      case 'weak-topics': {
        const language = url.searchParams.get('language') || 'chn';
        if (!['chn', 'eng'].includes(language)) fail(400, '语言不正确。');
        return send(learning.homeTopics.list(id, language));
      }
      case 'membership':
        return send({ membership: management.membership(id), accessMode: membershipEnabled ? 'links-reasoning-tutoring' : 'free' });
      case 'tutoring':
        if (membershipEnabled && !management.membership(id).active) fail(403, '问老师需要有效会员。');
        return send({ rows: tutoring.list(id) });
      default:
        fail(404, '找不到此操作。');
    }
  };
}
