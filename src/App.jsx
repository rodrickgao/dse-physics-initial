import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { StudyPages } from './views/StudyPages';
import { useContentMotion } from './lib/use-content-motion';
import { startPageVisits } from './lib/page-visits';
import { CircleHelp } from 'lucide-react';
import { LearningTour } from './components/LearningTour';
import { MobileNavigation } from './components/MobileNavigation';
import { LanguageSwitch } from './components/LanguageSwitch';
import { setUiLanguage, translate } from './lib/ui-translations';
import { rememberReader, useReaderReturn } from "./lib/reader-return";
import { currentTeacherContext } from './lib/teacher-context';
import { MembershipProvider, MembershipStatus } from "./components/Membership";
import { enableActivity, track } from './lib/activity';
import { useFocusTimer } from './lib/use-focus-timer';
import { PomodoroView } from './views/PomodoroView';
import { rememberAccount } from './lib/remembered-accounts';
import { useCallback, useEffect, useRef, useState } from "react";
import { Settings } from "lucide-react";
import { Button } from "./components/ui/button";
import { cn } from "./lib/utils";
import { entriesByLanguage } from "./lib/data";
import { pageHash, readRoute, exerciseBookFromHash, readSaved, writeSaved } from "./lib/study-state";
import { api } from "./lib/api";
import { LoginView } from "./views/LoginView";
import { SupervisionBar, SupervisedProfile } from './components/Supervision';
import { isSupervision } from './lib/supervision';
import { ProfileView } from "./views/ProfileView";


const MISTAKE_STORAGE_KEY = "dse-physics-mistakes-v1";
const THEME_STORAGE_KEY = "dse-physics-theme-v1";
const studentViewPages = new Set(['home', 'bank', 'ask', 'papers', 'textbook', 'exercises', 'examples', 'mistakes']);
const activeRoute = hash => {
  const route = readRoute(hash);
  return isSupervision && !studentViewPages.has(route.page) ? { page: 'home', question: '' } : route;
};

export function App() {
  const [sidebarCollapsed,setSidebarCollapsed]=useState(()=>readSaved('dse-sidebar-collapsed-v1',false)===true);
  const toggleSidebar=()=>setSidebarCollapsed(previous=>{const next=!previous;writeSaved('dse-sidebar-collapsed-v1',next);return next;});
  const [user, setUser] = useState(null);
  const focusTimer = useFocusTimer(isSupervision ? null : user?.id);
  const [supervision, setSupervision] = useState(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [saving, setSaving] = useState(false);
  const mutation = useRef(0);
  const progressRevision = useRef(0);
  const saveQueue = useRef(Promise.resolve());
  const [legacy, setLegacy] = useState(() => {
    const saved = readSaved(MISTAKE_STORAGE_KEY, {});
    const valid = new Set(entriesByLanguage.chn.map(e => e.key));
    return saved && typeof saved === 'object' ? Object.keys(saved).filter(key => valid.has(key)) : [];
  });
  async function initialize() {
    setAuthError('');
    try {
      const result = await api('auth/session');
      if (result.user) { const saved = await api('mistakes'); setMistakes(saved.mistakes); setMastered(saved.mastered || {}); }
      if (isSupervision) setSupervision({ lastQuestion: result.lastQuestion, focusMinutes: result.focusMinutes });
      else rememberAccount(result.user);
      setUser(result.user); setAuthReady(true);
    } catch (e) { setAuthError(e.message); }
  }
  useEffect(() => { initialize(); }, []);
  async function loggedIn(nextUser) {
    rememberAccount(nextUser);
    const saved = await api('mistakes'); setMistakes(saved.mistakes); setMastered(saved.mastered || {}); setUser(nextUser); setSyncError('');
    setEditingProfile(false);
    if (nextUser.role === 'admin') navigate('admin'); else navigate('home');
  }
  async function logout() {
    if (mutation.current || !window.confirm(translate("确认退登"))) return;
    try { await api('auth/logout', {}); setUser(null); setMistakes({}); setMastered({}); setSyncError(''); setEditingProfile(false); }
    catch (e) { setSyncError(e.message); }
  }
  async function saveMistakes(path, body, method) {
    if (isSupervision) return false;
    mutation.current++; progressRevision.current++; setSaving(true); setSyncError('');
    const operation = saveQueue.current.then(async () => {
      try { const result = await api(path, body, method); setMistakes(result.mistakes); setMastered(result.mastered || {}); return result; }
      catch (e) { setSyncError(e.message); if (e.status === 401) { setUser(null); setMistakes({}); setMastered({}); } return false; }
      finally { mutation.current--; setSaving(mutation.current > 0); }
    });
    saveQueue.current = operation;
    return operation;
  }
  async function importLegacy() {
    if (await saveMistakes('mistakes/import', { keys: legacy })) {
      writeSaved(MISTAKE_STORAGE_KEY, {}); setLegacy([]);
    }
  }
  useEffect(() => { if(!isSupervision && user?.role === 'student' && user.profileComplete) return startPageVisits(editingProfile ? 'profile' : undefined); }, [user?.id,user?.profileComplete,editingProfile]);
  useEffect(() => { enableActivity(!isSupervision && user?.role === 'student' && user.profileComplete); return () => enableActivity(false); }, [user?.id, user?.profileComplete]);
  const [page, setPage] = useState(() => activeRoute(location.hash).page);
  const [language, setLanguage] = useState(() => {
    const requested = new URLSearchParams(location.search).get('language');
    if (['eng', 'chn'].includes(requested)) return requested;
    try {
      const saved = localStorage.getItem('dse-physics-language-v1');
      return ['eng', 'chn'].includes(saved) ? saved : 'chn';
    } catch { return 'chn'; }
  });
  setUiLanguage(language);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  const [mistakes, setMistakes] = useState({});
  const [mastered, setMastered] = useState({});
  useEffect(() => {
    if (!authReady) return;
    let live=true,busy=false,pending=false;
    async function refreshProgress() {
      if (!live || mutation.current) return;
      if (busy) {pending=true;return;}
      busy=true;const revision=progressRevision.current;
      try {
        const session=await api('auth/session');
        if (!live || mutation.current || progressRevision.current!==revision) return;
        if (!session.user) {
          if(user){progressRevision.current++;setUser(null);setMistakes({});setMastered({});setEditingProfile(false);}
          return;
        }
        if(session.user.id!==user?.id){progressRevision.current++;location.reload();return;}
        const saved=await api('mistakes');
        if (isSupervision && live) setSupervision(previous => previous?.lastQuestion === session.lastQuestion && previous?.focusMinutes === session.focusMinutes
          ? previous : { lastQuestion: session.lastQuestion, focusMinutes: session.focusMinutes });
        if (!live || mutation.current || progressRevision.current!==revision) return;
        setMistakes(previous=>JSON.stringify(previous)===JSON.stringify(saved.mistakes)?previous:saved.mistakes);
        setMastered(previous=>JSON.stringify(previous)===JSON.stringify(saved.mastered||{})?previous:saved.mastered||{});
      } catch(error) {
        if(live&&[401,403,404].includes(error.status)&&(isSupervision||error.status===401)&&progressRevision.current===revision&&!mutation.current){
          if (isSupervision) setAuthError(error.message);
          progressRevision.current++;setUser(null);setMistakes({});setMastered({});setEditingProfile(false);
        }
        // Keep cached progress during a temporary connection failure.
      }
      finally { busy=false;if(live&&pending){pending=false;void refreshProgress();} }
    }
    const visible=()=>{if(document.visibilityState==='visible')void refreshProgress();};
    void refreshProgress();
    window.addEventListener('focus',refreshProgress);window.addEventListener('pageshow',refreshProgress);document.addEventListener('visibilitychange',visible);
    return ()=>{live=false;window.removeEventListener('focus',refreshProgress);window.removeEventListener('pageshow',refreshProgress);document.removeEventListener('visibilitychange',visible);};
  }, [authReady,user?.id,user?.profileComplete,page,editingProfile]);
  const [askTarget, setAskTarget] = useState(null);
  const setProgress = (keys,status) => saveMistakes('progress',{keys,status},'PUT');
  const lastPaper = useRef((readRoute(location.hash).page === 'papers' ? readRoute(location.hash).question : '') || readSaved('dse-physics-last-question-v1', ''));
  const [paperTarget, setPaperTarget] = useState(() => readRoute(location.hash).question || '');
  const [exerciseBook,setExerciseBook] = useState(()=>exerciseBookFromHash(location.hash));
  const [exerciseTarget, setExerciseTarget] = useState(() => ["exercises", "examples"].includes(readRoute(location.hash).page) ? readRoute(location.hash).question : "");
  const [paperDirectoryVersion, setPaperDirectoryVersion] = useState(0);
  const [knowledgeTarget, setKnowledgeTarget] = useState(() => Number(new URLSearchParams(location.hash.split("?")[1]).get("knowledge")) || null);
  const [paperQuery, setPaperQuery] = useState("");
  const [bankQuery, setBankQuery] = useState('');
  useEffect(() => { if (user?.profileComplete) track('page_view', editingProfile ? 'profile' : page); }, [page, editingProfile, user?.id, user?.profileComplete]);
  const dataReady = Boolean(window.DSE_SITE_DATA && window.DSE_TEXTBOOK_DATA && window.DSE_STATISTICS);
  const pageMotion = useRef(null);
  useContentMotion(pageMotion, `${editingProfile ? 'profile' : page}:${language}`, '', { initial: true, ready: Boolean(authReady && user?.profileComplete && dataReady) });
  const navigate = useCallback((next, question = '', options = {}) => { if (isSupervision && !studentViewPages.has(next)) return; setEditingProfile(false); if(next==='textbook'&&options.knowledge)setKnowledgeTarget(Number(options.knowledge)); if (!isSupervision && next === 'ask' && readRoute(location.hash).page !== 'ask') setAskTarget(currentTeacherContext(readRoute(location.hash).page)); setPage(next); if(next==="bank")setBankQuery(""); if (["exercises", "examples"].includes(next)) {setExerciseTarget(question);setExerciseBook(options.book || '');} if (next !== "papers") setPaperQuery(""); if (next === 'papers') { setPaperTarget(question); if (!question) setPaperDirectoryVersion(v => v + 1); } const keepMath = ['focus','support','membership'].includes(next) && (location.hash === '#math' || location.hash.endsWith('?subject=math')); const hash = pageHash(next, question, options) + (keepMath ? '?subject=math' : ''); if (location.hash !== hash) history.pushState({ page: next }, "", hash); if (!question) window.scrollTo({ top: 0, behavior: "instant" }); }, []);
  useEffect(() => { const handler = () => { const route = activeRoute(location.hash); setEditingProfile(false); setPage(route.page); if (route.page === "ask") setAskTarget(null); if(route.page === "textbook") setKnowledgeTarget(Number(new URLSearchParams(location.hash.split("?")[1]).get("knowledge")) || null); if (["exercises", "examples"].includes(route.page)) {setExerciseTarget(route.question);setExerciseBook(exerciseBookFromHash(location.hash));} if (route.page === 'papers') { setPaperTarget(route.question || ''); if (!route.question) setPaperDirectoryVersion(v => v + 1); } }; addEventListener("popstate", handler); addEventListener('hashchange', handler); return () => { removeEventListener("popstate", handler); removeEventListener('hashchange', handler); }; }, []);
  useEffect(() => { try { if (!isSupervision) localStorage.setItem("dse-physics-language-v1", language); } catch { /* Reading remains available in private browsers. */ } document.documentElement.lang = language === "eng" ? "en" : "zh-CN"; }, [language]);
  const toggleDark = () => { const next = !dark; setDark(next); document.documentElement.classList.toggle("dark", next); try { if (!isSupervision) localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light"); } catch { /* Session-only preference. */ } };
  const setMistake = (key, marked) => saveMistakes('mistakes', { key, marked }, 'PUT');
  const openPaper = (key) => { if(key.startsWith('knowledge-')){openKnowledge(Number(key.slice(10)));return;} if(key.startsWith('ex-')){navigate('examples',key);return;} if (key.startsWith('tb-')) { navigate('exercises', key); return; } lastPaper.current = key; navigate("papers", key); };
  const rememberQuestion = useCallback((key) => { track('question_view', key); lastPaper.current = key; writeSaved('dse-physics-last-question-v1', key); if(user?.id)writeSaved(`dse-last-study-${user.id}`,{key}); if (readRoute(location.hash).page === 'papers') history.replaceState({}, '', pageHash('papers', key)); }, [user?.id]);
  const openExercise = (key, book = '') => navigate("exercises", key, {book});
  useEffect(()=>{
    if (isSupervision || !user?.id) return;
    const key=['exercises','examples'].includes(page)?exerciseTarget:page==='papers'?paperTarget:'';
    if(key) writeSaved(`dse-last-study-${user.id}`,{key});
  },[user?.id,page,exerciseTarget,paperTarget]);
  useReaderReturn(page,user?.id);
  const openKnowledge = (sequence, review = {}) => { rememberReader(user?.id); track('knowledge_view', String(sequence)); setKnowledgeTarget(Number(sequence)); navigate("textbook", '', {knowledge:Number(sequence),weakRevision:review.weakRevision}); };
  const submitSearch = (query) => { track('search', query); navigate("bank"); setBankQuery(query); history.replaceState(history.state,'','#bank?'+new URLSearchParams({q:query})); };
  const clearPaperTarget = useCallback(() => setPaperTarget(""), []);
  const clearKnowledgeTarget = useCallback(() => setKnowledgeTarget(null), []);
  const math = !isSupervision && (page === 'math' || (['focus','support','membership'].includes(page) && location.hash.endsWith('?subject=math')));
  useEffect(() => {
    if (!math || !user) return;
    const root = document.documentElement;
    const icon = document.querySelector('link[rel="icon"]');
    const theme = document.querySelector('meta[name="theme-color"]');
    const previous = {icon:icon.href, color:theme.content, title:document.title};
    root.dataset.subject = 'math';
    icon.href = '/math-icon.svg';
    theme.content = '#0b7254';
    document.title = language === 'eng' ? 'DDMath · DSE Mathematics' : '高多多数学 · DSE 数学';
    return () => {
      delete root.dataset.subject;
      icon.href = previous.icon;
      theme.content = previous.color;
      document.title = previous.title;
    };
  }, [math, language, user?.id]);
  const navigationPage = ['papers', 'exercises', 'examples'].includes(page) ? 'bank' : page;
  const supportControl = user && !isSupervision && <button className="top-support" type="button" onClick={()=>navigate('support')} aria-label={language==='eng'?'Technical support':'技术支持'} title={language==='eng'?'Technical support':'技术支持'}><CircleHelp aria-hidden="true" strokeWidth={1.75}/></button>;
  const withLanguage = content => <>{supportControl}<LanguageSwitch language={language} setLanguage={setLanguage}/>{content}</>;
  if (page === 'admin') { location.replace('/admin.html'); return null; }
  if (isSupervision && !user) {
    const en = language === 'eng';
    return withLanguage(<><SupervisionBar language={language}/><main className="supervision-unavailable">
      {authError ? <><p role="alert">{authError}</p><Button onClick={initialize}>{en ? 'Retry' : '重试'}</Button></> :
        <p role="status">{en ? 'Loading student view…' : '正在加载学生视角…'}</p>}
    </main></>);
  }
  if (!authReady) return withLanguage(<div className="account-loading"><p role={authError ? 'alert' : 'status'}>{authError || '正在加载账号…'}</p>{authError && <Button onClick={initialize}>重试连线</Button>}</div>);
  if (!user) return withLanguage(<LoginView language={language} onLogin={loggedIn} />);
  if (!isSupervision && user.role === 'student' && !user.profileComplete) return withLanguage(<MembershipProvider userId={user.id}><ProfileView logoutError={syncError} key={user.id} user={user} mistakes={mistakes} language={language} openPaper={key => { setEditingProfile(false); openPaper(key); }} openKnowledge={sequence => { setEditingProfile(false); openKnowledge(sequence); }} onSaved={next => { setUser(next); setEditingProfile(false); }} onLogout={logout} onCancel={user.profileComplete ? () => { setEditingProfile(false); navigate("home"); } : undefined} /></MembershipProvider>);
  if (isSupervision && !user.profileComplete) {
    return withLanguage(<><SupervisionBar user={user} language={language}/><main className="supervision-unavailable">
      <SupervisedProfile user={user} language={language} focusMinutes={supervision?.focusMinutes ?? 0}/>
    </main></>);
  }
  if (!dataReady) return withLanguage(<div className="fatal-state">Study data could not be loaded.</div>);
  return <MembershipProvider userId={user.id}>
    <div className={cn('app-shell', 'active-interface', sidebarCollapsed && 'sidebar-collapsed', isSupervision && 'supervision-view')}>
      <a className="skip-link" href="#main-content" onClick={e => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}>跳至主要内容</a>
      <Sidebar math={math} collapsed={sidebarCollapsed} toggleCollapsed={toggleSidebar} focusTimer={focusTimer} page={navigationPage}
        navigate={navigate} dark={dark} toggleDark={toggleDark} language={language} mistakeCount={Object.keys(mistakes).length}/>
      <div className="app-main">
        {isSupervision && <SupervisionBar user={user} language={language}/>}
        <Topbar math={math} user={user} onSelectQuestion={openPaper} language={language} submitSearch={submitSearch} page={page}>
          {supportControl}<LanguageSwitch inline language={language} setLanguage={setLanguage}/>
        <div className="account-bar">
          <MembershipStatus/>
          {!isSupervision && <LearningTour key={user.id} userId={user.id} page={editingProfile ? 'profile' : page} language={language} navigate={navigate}/>}
          {user.avatarUrl && <img className="account-avatar" src={user.avatarUrl} alt={isSupervision ? '' : '我的头像'}/>}
          {!isSupervision && <span>{user.role === 'admin' ? '开发者' : user.nickname || user.email}</span>}
          {user.role === 'student' && <button data-tour="profile-settings" className="account-settings" title={language==="eng"?"Profile settings":"个人设置"} disabled={saving}
            onClick={() => setEditingProfile(value => isSupervision ? !value : true)}>
            <Settings aria-hidden="true"/>
            {isSupervision
              ? (editingProfile ? (language === 'eng' ? 'Back to study' : '返回学习') : (language === 'eng' ? 'View profile' : '查看资料'))
              : '个人设置'}
          </button>}
          {saving && <span role="status">正在保存…</span>}
          {user.role === 'admin' && <button onClick={() => navigate('admin')}>统计后台</button>}
          {user.role === 'admin' && <button disabled={saving} onClick={logout}>退出登录</button>}
        </div>
        </Topbar>
        <main data-tour="page-root" data-tour-page={editingProfile ? 'profile' : page} id="main-content"
          tabIndex={-1} className="content" ref={pageMotion} data-motion-surface="page">
          {editingProfile ? isSupervision
            ? <SupervisedProfile user={user} language={language} focusMinutes={supervision?.focusMinutes ?? 0}/>
            : <ProfileView embedded logoutError={syncError} user={user} language={language}
                onSaved={next => { setUser(next); setEditingProfile(false); }} onLogout={logout} onCancel={() => setEditingProfile(false)}/>
            : <>
                {['examples','exercises','papers'].includes(page)&&<nav className="studio-tabs studio-sections" aria-label={language==='eng'?'Practice type':'练习类型'}>{[['papers','真题','Past papers'],['exercises','课本习题','Exercises'],['examples','课本例题','Examples']].map(([id,z,e])=><button key={id} aria-pressed={page===id} onClick={()=>navigate(id)}>{language==='eng'?e:z}</button>)}</nav>}
                {!isSupervision && <PomodoroView timer={focusTimer} language={language} visible={page === 'focus'}/>}
                {syncError && <p className="account-error" role="alert">{syncError}</p>}
                {!isSupervision && legacy.length > 0 && user.role === 'student' && <div className="import-banner">
                  <span>此浏览器有 {legacy.length} 道旧错题。确认属于自己后，可导入目前账号。</span>
                  <Button disabled={saving} onClick={importLegacy}>导入我的错题</Button><Button variant="ghost" onClick={() => setLegacy([])}>稍后处理</Button>
                </div>}
                <StudyPages lastQuestion={supervision?.lastQuestion} page={page} navigate={navigate} user={user} askTarget={askTarget}
                  language={language} openPaper={openPaper} openKnowledge={openKnowledge} mastered={mastered} mistakes={mistakes}
                  openExercise={openExercise} exerciseBook={exerciseBook} exerciseTarget={exerciseTarget} saving={saving}
                  setProgress={setProgress} setMistake={setMistake} paperDirectoryVersion={paperDirectoryVersion} paperTarget={paperTarget}
                  clearPaperTarget={clearPaperTarget} paperQuery={paperQuery} rememberQuestion={rememberQuestion} knowledgeTarget={knowledgeTarget}
                  clearKnowledgeTarget={clearKnowledgeTarget} bankQuery={bankQuery} saveMistakes={saveMistakes}/>
              </>}
        </main>
      </div>
      <MobileNavigation math={math} page={navigationPage} language={language} navigate={navigate} focusTime={focusTimer?.time}/>
    </div>
  </MembershipProvider>;
}
