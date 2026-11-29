import { WelcomeView } from './WelcomeView';
import { LoginSupport } from './SupportView';
import { BrandLogo } from '../components/BrandLogo';
import { rememberedAccounts, forgetAccount } from '../lib/remembered-accounts';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronDown } from "lucide-react";
import { Button } from '../components/ui/button';
import { api } from '../lib/api';
import { useContentMotion } from '../lib/use-content-motion';

function LoginBrand() {
  return <><span className="login-brand-name">高多多物理 · ddphysics</span><div className="login-brand-logos" aria-hidden="true"><div className="login-logo-chinese"><BrandLogo language="chn"/></div><div className="login-logo-english"><BrandLogo language="eng"/></div></div></>;
}

export function LoginView({ language, onLogin, mailMode }) {
  const [screen, setScreen] = useState('welcome');
  const authTitle = useRef(null);
  const welcomeLogin = useRef(null);
  const [accounts, setAccounts] = useState(rememberedAccounts);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const emailField = useRef(null);
  const passwordField = useRef(null);
  const codeField = useRef(null);
  const [allAccounts, setAllAccounts] = useState(false);
  function chooseAccount(item) {
    setEmail(item); setSentEmail(''); setPassword(''); setCode(''); setPreview(''); setMessage(''); setError(''); setAccountsOpen(false);
    requestAnimationFrame(() => (mode === 'password' ? passwordField : codeField).current?.focus());
  }
  const [mode, setMode] = useState('code'); const [password, setPassword] = useState('');
  const [email, setEmail] = useState(''); const [code, setCode] = useState('');
  const [sentEmail, setSentEmail] = useState(''); const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [seconds, setSeconds] = useState(0);
  const matchingAccounts = allAccounts ? accounts : accounts.filter(item => item.toLowerCase().includes(email.trim().toLowerCase()));
  const showAccounts = accountsOpen && matchingAccounts.length > 0;
  const registering = screen === 'register';
  const formMotion = useRef(null);
  useContentMotion(formMotion, mode, screen);
  function openAuth(next) {
    setScreen(next); setMode('code'); setPassword(''); setError(''); setAccountsOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(() => authTitle.current?.focus({ preventScroll: true }));
  }
  function backToWelcome() {
    setScreen('welcome');
    window.scrollTo({ top: 0, behavior: 'instant' });
    requestAnimationFrame(() => welcomeLogin.current?.focus({ preventScroll: true }));
  }
  useEffect(() => { if (!seconds) return; const timer = setTimeout(() => setSeconds(seconds - 1), 1000); return () => clearTimeout(timer); }, [seconds]);
  async function send() {
    setBusy(true); setError(''); setPreview(''); setMessage('');
    try { const result = await api('auth/code', { email }); setSentEmail(email.trim().toLowerCase()); setMessage(result.message); setPreview(result.developmentCode || ''); setSeconds(60); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try { const result = await api(mode === 'password' ? 'auth/password' : 'auth/verify', mode === 'password' ? { email, password } : { email, code }); await onLogin(result.user); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  if (screen === 'welcome') return <WelcomeView language={language} onAuth={openAuth} loginButton={welcomeLogin} />;
  return <main className="auth-page login-page login-form-page"><section className="login-brand-stage"><button type="button" className="login-return" onClick={backToWelcome} aria-label={language === 'eng' ? 'Back to DDPhysics home' : '返回高多多物理首页'}><LoginBrand/></button></section><section className="auth-card" key={screen}><div className="login-form-heading"><h1 ref={authTitle} tabIndex={-1}>{registering ? '注册 ddphysics' : '登录 ddphysics'}</h1></div><form ref={formMotion} onSubmit={submit}>{!registering && <div className="login-methods"><button type="button" aria-pressed={mode === 'password'} onClick={() => { setMode('password'); setError(''); }}>密码登录</button><button type="button" aria-pressed={mode === 'code'} onClick={() => { setMode('code'); setPassword(''); setError(''); }}>验证码登录</button></div>}{<><div className="login-email-field" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setAccountsOpen(false); }} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); emailField.current?.focus(); setAccountsOpen(false); } }}>
<label htmlFor="login-email">邮箱地址</label>
<div className="login-email-input"><input ref={emailField} id="login-email" type="email" autoComplete="email" placeholder="you@example.com" required value={email} aria-expanded={showAccounts} aria-controls={showAccounts ? 'login-account-suggestions' : undefined} onFocus={() => setAccountsOpen(true)} onClick={() => setAccountsOpen(true)} onKeyDown={event => { if(event.key === 'ArrowDown' && showAccounts) { event.preventDefault(); event.currentTarget.closest('.login-email-field').querySelector('.remembered-email')?.focus(); } }} onChange={e => { setEmail(e.target.value); setPreview(''); setMessage(''); setAllAccounts(false); setAccountsOpen(true); }} />{accounts.length > 0 && <button type="button" className="login-accounts-toggle" aria-label={language === 'eng' ? 'Choose a saved email' : '选择之前登录的邮箱'} aria-expanded={showAccounts} aria-controls={showAccounts ? 'login-account-suggestions' : undefined} onPointerDown={event => event.preventDefault()} onClick={() => { emailField.current?.focus(); setAllAccounts(true); setAccountsOpen(!showAccounts); }}><ChevronDown aria-hidden="true" /></button>}</div>
{showAccounts && <div id="login-account-suggestions" className="login-account-suggestions" onPointerDown={event => { if (event.target.closest('button')) event.preventDefault(); }} role="group" aria-label="之前登录的账号">{matchingAccounts.map(item => <div key={item}><button type="button" className="remembered-email" onClick={() => chooseAccount(item)}>{item}</button><button type="button" className="forget-account" aria-label={'移除记录 ' + item} onClick={() => { setAccounts(forgetAccount(item)); emailField.current?.focus(); }}>×</button></div>)}</div>}
</div>{mode === 'password' ? <label>登录密码<input ref={passwordField} type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={e => setPassword(e.target.value)} /></label> : <label>六位数验证码<div className="auth-code"><input ref={codeField} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} /><Button type="button" variant="outline" disabled={busy || seconds > 0 || !email} onClick={send}>{seconds ? `${seconds} 秒后重发` : '获取验证码'}</Button></div></label>}</>}{message && <p role="status">{message}</p>}{preview && <div className="local-code">本机验证码 <strong>{preview}</strong><small>仅供本机测试，没有寄出邮箱。</small></div>}{error && <p className="account-error" role="alert">{error}</p>}<Button className="auth-submit" type="submit" disabled={busy || (mode === 'code' && (!sentEmail || sentEmail !== email.trim().toLowerCase()))}>{busy ? '处理中…' : mode === 'password' ? '使用密码登录' : registering ? '注册' : '登录'}<ArrowRight /></Button></form><button className="auth-switch auth-account-switch" type="button" disabled={busy} onClick={() => openAuth(registering ? 'login' : 'register')}>{registering ? '已有账号？登录' : '还没有账号？注册'}</button><LoginSupport language={language}/>{mode === 'password' && <button className="auth-switch" type="button" onClick={() => { setMode('code'); setPassword(''); setError(''); }}>忘记密码或尚未设定？使用邮箱验证码登录</button>}{mailMode === 'local' && <p className="auth-note">目前为本机测试模式 · 邮箱尚未启用</p>}</section></main>;
}
