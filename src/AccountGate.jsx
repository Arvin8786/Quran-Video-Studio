import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { ArrowDownToLine, LoaderCircle, LogOut, Mail, ShieldCheck, Trash2, X } from 'lucide-react';
import quranStudioMark from './assets/quran-studio-mark.png';
import { PROEASE_LABS_HOME } from './proease-links.js';
import { ACCOUNTS_ON, accountError, cleanName, deleteAccount, listMembers, loadProfile, membersCsv, registerWithEmail, saveProfile, sendPasswordReset, signInWithEmail, signInWithGoogle, signOutAccount, watchAccount } from './account.js';

const AccountContext = createContext({ on: false });
// What someone typed when creating an email account, saved as their record once the account exists.
let pendingProfile = null;
export const useAccount = () => useContext(AccountContext);

// The short privacy note, in English and Malay, shown wherever someone signs up.
export function PrivacyNote() {
  return <details className="privacy-note"><summary><ShieldCheck size={14} />Privacy · Privasi</summary>
    <p>We keep only your name and email, to run your account. They are stored with Google Firebase and never sold. You get news from ProEase Labs only if you tick the box, and you can untick it any time. You can delete your account and these details yourself, in Account.</p>
    <p lang="ms">Kami hanya menyimpan nama dan e-mel anda untuk akaun anda. Ia disimpan dengan Google Firebase dan tidak akan dijual. Anda hanya menerima berita daripada ProEase Labs jika anda menandakan kotak itu, dan anda boleh membatalkannya bila-bila masa. Anda boleh memadam akaun dan butiran ini sendiri, di Akaun.</p>
  </details>;
}

function NewsBox({ checked, onChange }) {
  return <label className="news-box"><input type="checkbox" checked={checked} onChange={event => onChange(event.target.checked)} /><span><strong>Send me news about ProEase Labs apps</strong><small lang="ms">Hantar berita tentang aplikasi ProEase Labs kepada saya</small><small>Optional. Quran Studio works the same either way.</small></span></label>;
}

function Shell({ children }) {
  return <div className="account-shell"><div className="account-card">
    <div className="account-brand"><img src={quranStudioMark} alt="" /><div><strong>Quran Studio</strong><small>A proud product of ProEase Labs™</small></div></div>
    {children}
    <a className="account-labs" href={PROEASE_LABS_HOME} target="_blank" rel="noopener noreferrer">Visit ProEase Labs: click here to view the ProEase Labs homepage</a>
  </div></div>;
}

function Welcome() {
  const [mode, setMode] = useState('register');
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [news, setNews] = useState(false);
  const [busy, setBusy] = useState(''), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const run = async (kind, job) => { setBusy(kind); setError(''); setNotice(''); try { await job(); } catch (problem) { setError(accountError(problem)); } finally { setBusy(''); } };
  const submit = event => {
    event.preventDefault();
    if (mode === 'register') {
      if (!cleanName(name)) { setError('Enter your name.'); return; }
      run('email', async () => { pendingProfile = { email: email.trim().toLowerCase(), name, newsOptIn: news }; try { await registerWithEmail(name, email, password); } catch (problem) { pendingProfile = null; throw problem; } });
    } else run('email', () => signInWithEmail(email, password));
  };
  const reset = () => { if (!email.trim()) { setError('Enter your email first, then tap Forgot password.'); return; } run('reset', async () => { await sendPasswordReset(email); setNotice('If that email has an account, a reset link is on its way.'); }); };
  return <Shell>
    <h1>{mode === 'register' ? 'Create your free account' : 'Welcome back'}</h1>
    <p className="account-lead">{mode === 'register' ? 'Free to use. Make Quran videos and posters on your phone.' : 'Sign in to carry on.'}</p>
    <button className="button button-secondary google-button" disabled={!!busy} onClick={() => run('google', signInWithGoogle)}>{busy === 'google' ? <LoaderCircle size={17} className="spin" /> : <GoogleMark />}Continue with Google</button>
    <div className="account-or"><span>or with email</span></div>
    <form className="account-form" onSubmit={submit}>
      {mode === 'register' && <label className="field"><span>Name</span><input autoComplete="name" value={name} maxLength={80} onChange={event => setName(event.target.value)} /></label>}
      <label className="field"><span>Email</span><input type="email" autoComplete="email" inputMode="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
      <label className="field"><span>Password</span><input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required minLength={6} value={password} onChange={event => setPassword(event.target.value)} /></label>
      {mode === 'register' && <NewsBox checked={news} onChange={setNews} />}
      {error && <p className="account-error" role="alert">{error}</p>}
      {notice && <p className="account-notice" role="status">{notice}</p>}
      <button className="button button-primary" type="submit" disabled={!!busy}>{busy === 'email' ? <LoaderCircle size={16} className="spin" /> : <Mail size={16} />}{mode === 'register' ? 'Create account' : 'Sign in'}</button>
      {mode === 'signin' && <button type="button" className="link-button" disabled={!!busy} onClick={reset}>Forgot password?</button>}
    </form>
    <p className="account-switch">{mode === 'register' ? 'Already have an account?' : 'New here?'} <button type="button" className="link-button" onClick={() => { setMode(mode === 'register' ? 'signin' : 'register'); setError(''); setNotice(''); }}>{mode === 'register' ? 'Sign in' : 'Create a free account'}</button></p>
    <PrivacyNote />
  </Shell>;
}

// After a first Google sign-in: confirm the name and choose about news, once.
function Finish({ user, onSaved }) {
  const [name, setName] = useState(user.name || ''), [news, setNews] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const save = async event => { event.preventDefault(); if (!cleanName(name)) { setError('Enter your name.'); return; } setBusy(true); setError(''); try { onSaved(await saveProfile(user, { name, newsOptIn: news })); } catch (problem) { setError(accountError(problem)); } finally { setBusy(false); } };
  return <Shell>
    <h1>One last step</h1>
    <p className="account-lead">Signed in as {user.email}.</p>
    <form className="account-form" onSubmit={save}>
      <label className="field"><span>Name</span><input autoComplete="name" value={name} maxLength={80} onChange={event => setName(event.target.value)} /></label>
      <NewsBox checked={news} onChange={setNews} />
      {error && <p className="account-error" role="alert">{error}</p>}
      <button className="button button-primary" type="submit" disabled={busy}>{busy ? <LoaderCircle size={16} className="spin" /> : null}Start using Quran Studio</button>
      <button type="button" className="link-button" onClick={() => signOutAccount()}>Use another account</button>
    </form>
    <PrivacyNote />
  </Shell>;
}

export function AccountDialog({ onClose }) {
  const { user, profile, setProfile } = useAccount();
  const [news, setNews] = useState(!!profile?.newsOptIn), [busy, setBusy] = useState(''), [error, setError] = useState(''), [confirmDelete, setConfirmDelete] = useState(false), [saved, setSaved] = useState('');
  const changeNews = async value => { setNews(value); setBusy('news'); setError(''); try { setProfile(await saveProfile(user, { name: profile?.name || user.name, newsOptIn: value })); setSaved(value ? 'You will get news from ProEase Labs.' : 'No more news from ProEase Labs.'); } catch (problem) { setNews(!value); setError(accountError(problem)); } finally { setBusy(''); } };
  const remove = async () => { setBusy('delete'); setError(''); try { await deleteAccount(user); } catch (problem) { setError(accountError(problem)); if (/recent-login/.test(problem?.code || '')) await signOutAccount().catch(() => {}); } finally { setBusy(''); } };
  return <div className="dialog-backdrop" onMouseDown={event => event.target === event.currentTarget && onClose()}><section className="studio-dialog account-dialog" role="dialog" aria-modal="true" aria-label="Account">
    <div className="dialog-heading"><div><span className="eyebrow">ACCOUNT</span><h2>{profile?.name || user.name || 'Your account'}</h2><p>{user.email}</p></div><button className="icon-button" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
    <NewsBox checked={news} onChange={changeNews} />
    {saved && <p className="account-notice" role="status">{saved}</p>}
    {error && <p className="account-error" role="alert">{error}</p>}
    <button className="button button-secondary" onClick={() => signOutAccount()}><LogOut size={16} />Sign out</button>
    <div className="section-divider" />
    {!confirmDelete ? <button className="button button-danger-quiet" onClick={() => setConfirmDelete(true)}><Trash2 size={16} />Delete my account</button>
      : <div className="delete-confirm"><p>This removes your account, name and email for good. Your videos and posters on this phone stay.</p><div><button className="button button-secondary" onClick={() => setConfirmDelete(false)}>Keep my account</button><button className="button button-danger" disabled={busy === 'delete'} onClick={remove}>{busy === 'delete' ? <LoaderCircle size={16} className="spin" /> : <Trash2 size={16} />}Delete for good</button></div></div>}
    <PrivacyNote />
  </section></div>;
}

/** The owner's list of members, with who asked for news, and a spreadsheet export. */
export function MembersPage() {
  const [members, setMembers] = useState(null), [error, setError] = useState(''), [onlyNews, setOnlyNews] = useState(false);
  useEffect(() => { listMembers().then(setMembers).catch(problem => setError(accountError(problem))); }, []);
  const shown = useMemo(() => (members || []).filter(m => !onlyNews || m.newsOptIn), [members, onlyNews]);
  const optedIn = (members || []).filter(m => m.newsOptIn).length;
  const download = () => { const blob = new Blob([membersCsv(shown)], { type: 'text/csv' }); const url = URL.createObjectURL(blob); Object.assign(document.createElement('a'), { href: url, download: onlyNews ? 'quran-studio-news-list.csv' : 'quran-studio-members.csv' }).click(); setTimeout(() => URL.revokeObjectURL(url), 4000); };
  return <section className="surface members-page">
    <div className="members-summary"><div><strong>{members ? members.length : '…'}</strong><small>members</small></div><div><strong>{members ? optedIn : '…'}</strong><small>asked for news</small></div></div>
    <div className="members-tools"><label className="autopost-option"><span><strong>Only those who asked for news</strong><small>The people you may contact about other apps.</small></span><input type="checkbox" checked={onlyNews} onChange={event => setOnlyNews(event.target.checked)} /><span className="switch-track" /></label>
      <button className="button button-primary" disabled={!shown.length} onClick={download}><ArrowDownToLine size={16} />Export {shown.length} to spreadsheet</button></div>
    {error && <p className="account-error" role="alert">{error}</p>}
    {!members && !error && <p className="help-copy"><LoaderCircle size={14} className="spin" /> Loading members…</p>}
    {members && <div className="members-list">{shown.map(m => <div className="member-row" key={m.uid}><span className="member-avatar">{(m.name || m.email || '?').slice(0, 1).toUpperCase()}</span><div><strong>{m.name}</strong><small>{m.email}</small></div><span className={m.newsOptIn ? 'member-news yes' : 'member-news'}>{m.newsOptIn ? 'News: yes' : 'News: no'}</span><time>{m.createdAt ? new Date(m.createdAt).toLocaleDateString() : ''}</time></div>)}{!shown.length && <p className="help-copy">No members yet.</p>}</div>}
  </section>;
}

function GoogleMark() {
  return <svg width="17" height="17" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>;
}

/** Shows the sign-up screens until someone is signed in with a saved profile, then the app. Off when no Firebase settings. */
export default function AccountGate({ children }) {
  const [state, setState] = useState(ACCOUNTS_ON ? { loading: true } : { off: true });
  const [isOwner, setIsOwner] = useState(false);
  useEffect(() => {
    if (!ACCOUNTS_ON) return;
    let live = true, stop = () => {};
    watchAccount(async user => {
      if (!live) return;
      if (!user) { setState({ user: null }); setIsOwner(false); return; }
      setState(previous => ({ ...previous, loading: true }));
      try {
        let profile = await loadProfile(user);
        if (!profile && pendingProfile && pendingProfile.email === String(user.email || '').toLowerCase()) { const { name, newsOptIn } = pendingProfile; pendingProfile = null; profile = await saveProfile({ ...user, name }, { name, newsOptIn }); }
        if (live) setState({ user, profile });
        listMembers().then(() => live && setIsOwner(true)).catch(() => live && setIsOwner(false));
      } catch (problem) { if (live) setState({ user, profile: null, error: accountError(problem) }); }
    }).then(unsubscribe => { stop = unsubscribe; });
    return () => { live = false; stop(); };
  }, []);
  const value = useMemo(() => ({ on: ACCOUNTS_ON, user: state.user, profile: state.profile, isOwner, setProfile: profile => setState(previous => ({ ...previous, profile })) }), [state.user, state.profile, isOwner]);
  if (state.off) return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
  if (state.loading) return <div className="account-shell"><LoaderCircle size={28} className="spin" /></div>;
  if (!state.user) return <Welcome />;
  if (!state.profile) return <Finish user={state.user} onSaved={profile => setState(previous => ({ ...previous, profile }))} />;
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
