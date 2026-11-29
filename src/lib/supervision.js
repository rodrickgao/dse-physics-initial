const params = new URLSearchParams(globalThis.location?.search);
export const isSupervision = ['/', '/index.html'].includes(globalThis.location?.pathname) && params.has('supervise');
const requestedId = params.get('supervise') || '';
export const supervisedStudentId = params.getAll('supervise').length === 1 && /^[1-9]\d*$/.test(requestedId)
  && Number.isSafeInteger(Number(requestedId)) ? Number(requestedId) : null;

export const studyApiUrl = path => isSupervision
  ? `/api/admin/student-view/${supervisedStudentId ?? 'invalid'}/${path}`
  : `/api/${path}`;
