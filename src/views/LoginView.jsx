import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { WelcomeView } from './WelcomeView';
import { LoginSupport } from './SupportView';
import { BrandLogo } from '../components/BrandLogo';
import { Button } from '../components/ui/button';
import { api } from '../lib/api';
import { rememberedAccounts, forgetAccount } from '../lib/remembered-accounts';

export function LoginView({ language, onLogin }) {
  const en = language === 'eng';
  const [screen, setScreen] = useState('welcome');
  const [mode, setMode] = useState('code');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [accounts, setAccounts] = useState(rememberedAccounts);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [allAccounts, setAllAccounts] = useState(false);
  const authTitle = useRef(null);
  const welcomeLogin = useRef(null);
  const emailField = useRef(null);
  const passwordField = useRef(null);
  const codeField = useRef(null);

  const registering = screen === 'register';
  const withPassword = mode === 'password';
  const currentEmail = email.trim().toLowerCase();
  const awaitingCode = !withPassword && sent?.email === currentEmail;
  const matchingAccounts = allAccounts ? accounts : accounts.filter(item => item.toLowerCase().includes(currentEmail));
  const showAccounts = accountsOpen && matchingAccounts.length > 0;
  const focusNext = ref => requestAnimationFrame(() => ref.current?.focus({ preventScroll: true }));

  useEffect(() => {
    if (!seconds) return;
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  function openAuth(next) {
    setScreen(next);
    setMode('code');
    setPassword('');
    setError('');
    setAccountsOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
    focusNext(authTitle);
  }

  function backToWelcome() {
    setScreen('welcome');
    window.scrollTo({ top: 0, behavior: 'instant' });
    focusNext(welcomeLogin);
  }

  function changeEmail(value) {
    setEmail(value);
    setError('');
    setPassword('');
    if (value.trim().toLowerCase() !== currentEmail) setCode('');
  }

  async function sendCode() {
    setBusy(true);
    setError('');
    setAccountsOpen(false);
    try {
      const result = await api('auth/code', { email: currentEmail });
      setSent({ email: currentEmail, message: result.message, preview: result.developmentCode });
      setCode('');
      setSeconds(60);
      focusNext(codeField);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    if (!withPassword && !awaitingCode) return sendCode();
    setBusy(true);
    setError('');
    setAccountsOpen(false);
    try {
      const result = withPassword
        ? await api('auth/password', { email: currentEmail, password })
        : await api('auth/verify', { email: currentEmail, code });
      await onLogin(result.user);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  function switchMethod() {
    setMode(withPassword ? 'code' : 'password');
    setPassword('');
    setError('');
    setAccountsOpen(false);
    focusNext(withPassword ? (sent?.email === currentEmail ? codeField : emailField) : passwordField);
  }

  if (screen === 'welcome') return <WelcomeView language={language} onAuth={openAuth} loginButton={welcomeLogin} />;
  const submitLabel = !withPassword && !awaitingCode ? (en ? 'Send verification code' : '发送验证码')
    : registering ? (en ? 'Create account' : '注册') : (en ? 'Sign in' : '登录');
  const resendLabel = seconds ? (en ? 'Resend in ' + seconds + 's' : seconds + ' 秒后可重发')
    : (en ? 'Resend code' : '重新发送');

  return <main className="auth-page login-page login-form-page" lang={en ? 'en' : 'zh-CN'}>
    <section className="auth-card" key={screen} aria-labelledby="login-title">
      <button type="button" className="login-return" disabled={busy} onClick={backToWelcome}
        aria-label={en ? 'Back to DDPhysics home' : '返回高多多物理首页'}><BrandLogo language={language}/></button>
      <h1 id="login-title" ref={authTitle} tabIndex={-1}>
        {registering ? (en ? 'Create an account' : '注册账号') : (en ? 'Sign in with email' : '邮箱登录')}
      </h1>
      <form onSubmit={submit} aria-busy={busy}>
        <div className="login-email-field"
          onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setAccountsOpen(false); }}
          onKeyDown={event => {
            if (event.key === 'Escape' && showAccounts) {
              event.preventDefault();
              emailField.current?.focus();
              setAccountsOpen(false);
            }
          }}>
          <label htmlFor="login-email">{en ? 'Email address' : '邮箱地址'}</label>
          <div className="login-email-input">
            <input ref={emailField} id="login-email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false}
              placeholder="you@example.com" required readOnly={busy} value={email}
              aria-expanded={accounts.length ? showAccounts : undefined}
              aria-controls={showAccounts ? 'login-account-suggestions' : undefined}
              onFocus={() => setAccountsOpen(true)} onClick={() => setAccountsOpen(true)}
              onKeyDown={event => {
                if (event.key === 'ArrowDown' && showAccounts) {
                  event.preventDefault();
                  event.currentTarget.closest('.login-email-field').querySelector('.remembered-email')?.focus();
                }
              }}
              onChange={event => {
                changeEmail(event.target.value);
                setAllAccounts(false);
                setAccountsOpen(true);
              }} />
            {accounts.length > 0 && <button type="button" className="login-accounts-toggle" disabled={busy}
              aria-label={en ? 'Choose a saved email' : '选择之前登录的邮箱'} aria-expanded={showAccounts}
              aria-controls={showAccounts ? 'login-account-suggestions' : undefined}
              onPointerDown={event => event.preventDefault()} onClick={() => {
                emailField.current?.focus();
                setAllAccounts(true);
                setAccountsOpen(!showAccounts);
              }}><ChevronDown aria-hidden="true" /></button>}
          </div>
          {showAccounts && <div id="login-account-suggestions" className="login-account-suggestions"
            role="group" aria-label={en ? 'Previously used accounts' : '之前登录的账号'}
            onPointerDown={event => { if (event.target.closest('button')) event.preventDefault(); }}>
            {matchingAccounts.map(item => <div key={item}>
              <button type="button" className="remembered-email" onClick={() => {
                changeEmail(item);
                (withPassword ? passwordField : emailField).current?.focus();
                setAccountsOpen(false);
              }}>{item}</button>
              <button type="button" className="forget-account" aria-label={(en ? 'Forget ' : '移除记录 ') + item}
                onClick={() => { setAccounts(forgetAccount(item)); emailField.current?.focus(); }}>×</button>
            </div>)}
          </div>}
        </div>

        {withPassword && <label>{en ? 'Password' : '登录密码'}
          <input ref={passwordField} type="password" autoComplete="current-password" required readOnly={busy}
            maxLength={128} value={password} onChange={event => setPassword(event.target.value)} />
        </label>}

        {awaitingCode && <div className="login-code-field">
          <label htmlFor="login-code">{en ? 'Verification code' : '六位数验证码'}</label>
          <input ref={codeField} id="login-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}"
            maxLength={6} placeholder="000000" required readOnly={busy} value={code}
            onChange={event => setCode(event.target.value.replace(/\D/g, ''))} />
          {sent.preview
            ? <p className="local-code" role="status">{en ? 'Local test code' : '本机验证码'} <strong>{sent.preview}</strong></p>
            : <p className="login-status" role="status">{sent.message}</p>}
        </div>}

        {error && <p className="account-error" role="alert">{error}</p>}
        <Button className="auth-submit" type="submit" disabled={busy}>
          {busy ? (en ? 'Please wait…' : '处理中…') : submitLabel}
        </Button>
        {awaitingCode && <button type="button" className="login-text-action login-resend" disabled={busy || seconds > 0}
          onClick={sendCode}>{resendLabel}</button>}
      </form>
      <div className="login-links">
        {!registering && <button className="login-text-action" type="button" disabled={busy} onClick={switchMethod}>
          {withPassword ? (en ? 'Use a verification code' : '使用验证码登录') : (en ? 'Use a password' : '使用密码登录')}
        </button>}
        <button className="auth-account-switch login-text-action" type="button" disabled={busy}
          onClick={() => openAuth(registering ? 'login' : 'register')}>
          {registering ? (en ? 'Back to sign in' : '已有账号？登录') : (en ? 'Create an account' : '注册账号')}
        </button>
      </div>
      <LoginSupport language={language}/>
    </section>
  </main>;
}
