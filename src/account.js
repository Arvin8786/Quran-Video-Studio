// Accounts for Quran Studio: sign up with Google or email, keeping only a name and an email address, plus whether the
// person asked for news about ProEase Labs apps. Firebase Authentication signs people in; their details live in
// Firestore at users/{uid}. Only the owner can list everyone, and that is enforced by firestore.rules on Google's side.
// A build made with VITE_ACCOUNT_PREVIEW=true uses a stand-in kept in memory, so the screens can be checked without
// a real Firebase project. Nothing in the preview leaves the page.
import { FIREBASE_CONFIG } from './firebase-config.js';

const env = import.meta.env || {};
export const ACCOUNT_PREVIEW = env.VITE_ACCOUNT_PREVIEW === 'true';
/** Sign-in is on only once the Firebase settings are filled in (or in the preview build). */
export const ACCOUNTS_ON = ACCOUNT_PREVIEW || !!FIREBASE_CONFIG?.apiKey;
export const APP_ID = 'quran-studio';
export const NAME_LIMIT = 80;

/** Turns Firebase's error codes into plain words. */
export function accountError(error) {
  const code = String(error?.code || error?.message || '');
  if (/invalid-credential|wrong-password|user-not-found|invalid-login/.test(code)) return 'That email and password do not match an account.';
  if (/email-already-in-use/.test(code)) return 'This email already has an account. Sign in instead.';
  if (/weak-password/.test(code)) return 'Choose a password of at least 6 characters.';
  if (/invalid-email/.test(code)) return 'Check the email address.';
  if (/too-many-requests/.test(code)) return 'Too many tries. Wait a few minutes and try again.';
  if (/network/.test(code)) return 'No connection. Check your internet and try again.';
  if (/popup-closed|cancelled-popup|user-cancelled/.test(code)) return 'Google sign-in was closed before it finished.';
  if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(code)) return 'Google sign-in cannot open here. Try again in Safari or Chrome, or use email instead.';
  if (/requires-recent-login/.test(code)) return 'For your safety, sign in again, then delete your account.';
  if (/unauthorized-domain/.test(code)) return 'This web address is not yet allowed to sign in. The owner needs to add it in Firebase.';
  if (/permission-denied/.test(code)) return 'Not allowed.';
  return 'Something went wrong. Please try again.';
}

export const cleanName = name => String(name || '').replace(/\s+/g, ' ').trim().slice(0, NAME_LIMIT);

/** The record kept for each member: name, email, the news choice and dates. Nothing else. */
export function memberRecord({ name, email, newsOptIn }, now, existing = null) {
  const record = { name: cleanName(name), email: String(email || '').trim().toLowerCase(), newsOptIn: !!newsOptIn, app: APP_ID, updatedAt: now };
  record.createdAt = existing?.createdAt || now;
  if (record.newsOptIn) record.newsOptInAt = existing?.newsOptIn && existing?.newsOptInAt ? existing.newsOptInAt : now;
  return record;
}

/** A CSV of members for the owner's export. Cells that start like a formula are quoted so spreadsheets do not run them. */
export function membersCsv(members) {
  const cell = value => { let text = String(value ?? ''); if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`; return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text; };
  const date = value => value ? new Date(value).toISOString().slice(0, 10) : '';
  return ['Name,Email,News from ProEase Labs,Joined', ...members.map(m => [m.name, m.email, m.newsOptIn ? 'Yes' : 'No', date(m.createdAt)].map(cell).join(','))].join('\n');
}

let backend = null;
async function load() {
  if (backend) return backend;
  backend = ACCOUNT_PREVIEW ? previewBackend() : await firebaseBackend();
  return backend;
}
export const watchAccount = async callback => (await load()).watch(callback);
export const signInWithGoogle = async () => (await load()).google();
export const registerWithEmail = async (name, email, password) => (await load()).register(name, email, password);
export const signInWithEmail = async (email, password) => (await load()).signIn(email, password);
export const sendPasswordReset = async email => (await load()).reset(email);
export const signOutAccount = async () => (await load()).signOut();
export const loadProfile = async user => (await load()).getProfile(user);
export const saveProfile = async (user, details) => (await load()).setProfile(user, details);
export const deleteAccount = async user => (await load()).remove(user);
export const listMembers = async () => (await load()).list();

async function firebaseBackend() {
  const [{ initializeApp }, auth, store] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
  const app = initializeApp(FIREBASE_CONFIG);
  const authApi = auth.getAuth(app);
  const db = FIREBASE_CONFIG.firestoreDatabaseId ? store.getFirestore(app, FIREBASE_CONFIG.firestoreDatabaseId) : store.getFirestore(app);
  await auth.setPersistence(authApi, auth.browserLocalPersistence).catch(() => {});
  const millis = value => value?.toMillis ? value.toMillis() : value || null;
  const fromDoc = data => data && { ...data, createdAt: millis(data.createdAt), updatedAt: millis(data.updatedAt), newsOptInAt: millis(data.newsOptInAt) };
  return {
    watch: callback => auth.onAuthStateChanged(authApi, user => callback(user && { uid: user.uid, email: user.email, name: user.displayName || '' })),
    google: async () => {
      const provider = new auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      try { await auth.signInWithPopup(authApi, provider); }
      catch (error) { if (/popup-blocked|operation-not-supported/.test(error?.code || '')) await auth.signInWithRedirect(authApi, provider); else throw error; }
    },
    register: async (name, email, password) => { const { user } = await auth.createUserWithEmailAndPassword(authApi, email.trim(), password); await auth.updateProfile(user, { displayName: cleanName(name) }).catch(() => {}); return { uid: user.uid, email: user.email, name: cleanName(name) }; },
    signIn: async (email, password) => { await auth.signInWithEmailAndPassword(authApi, email.trim(), password); },
    reset: email => auth.sendPasswordResetEmail(authApi, email.trim()),
    signOut: () => auth.signOut(authApi),
    getProfile: async user => { const snap = await store.getDoc(store.doc(db, 'users', user.uid)); return snap.exists() ? fromDoc(snap.data()) : null; },
    setProfile: async (user, details) => {
      const ref = store.doc(db, 'users', user.uid);
      const snap = await store.getDoc(ref);
      const existing = snap.exists() ? snap.data() : null;
      const record = memberRecord({ ...details, email: user.email }, store.serverTimestamp(), existing);
      if (!record.newsOptIn) record.newsOptInAt = store.deleteField();
      await store.setDoc(ref, record, { merge: true });
      return fromDoc({ ...record, createdAt: millis(existing?.createdAt) || Date.now(), updatedAt: Date.now(), newsOptInAt: record.newsOptIn ? Date.now() : null });
    },
    remove: async user => {
      const current = authApi.currentUser;
      if (!current || current.uid !== user.uid) throw Object.assign(new Error('requires-recent-login'), { code: 'auth/requires-recent-login' });
      await store.deleteDoc(store.doc(db, 'users', user.uid));
      await auth.deleteUser(current);
    },
    list: async () => { const snap = await store.getDocs(store.query(store.collection(db, 'users'), store.orderBy('createdAt', 'desc'))); return snap.docs.map(item => ({ uid: item.id, ...fromDoc(item.data()) })); },
  };
}

// The stand-in for screenshots and tests: a few sample members, and the person signing in becomes the owner when
// their email is owner@example.com.
function previewBackend() {
  const day = 86400000, now = Date.now();
  const members = new Map([
    ['u1', { name: 'Aisyah Rahman', email: 'aisyah@example.com', newsOptIn: true, app: APP_ID, createdAt: now - 2 * day, updatedAt: now - 2 * day, newsOptInAt: now - 2 * day }],
    ['u2', { name: 'Kumar Selvam', email: 'kumar@example.com', newsOptIn: false, app: APP_ID, createdAt: now - 5 * day, updatedAt: now - 5 * day }],
    ['u3', { name: 'Hafiz Ismail', email: 'hafiz@example.com', newsOptIn: true, app: APP_ID, createdAt: now - 9 * day, updatedAt: now - 9 * day, newsOptInAt: now - 9 * day }],
  ]);
  let current = null; const listeners = new Set();
  const emit = () => listeners.forEach(fn => fn(current));
  const query = new URLSearchParams(globalThis.location?.search || '');
  if (query.get('preview-user')) current = { uid: 'me', email: query.get('preview-user'), name: query.get('preview-name') || 'Preview Member' };
  if (query.get('preview-profile') === '1' && current) members.set('me', memberRecord({ name: current.name, email: current.email, newsOptIn: false }, now - day));
  return {
    watch: callback => { listeners.add(callback); setTimeout(() => callback(current), 50); return () => listeners.delete(callback); },
    google: async () => { current = { uid: 'me', email: 'owner@example.com', name: 'Google Member' }; emit(); },
    register: async (name, email) => { current = { uid: 'me', email: email.trim().toLowerCase(), name: cleanName(name) }; emit(); return current; },
    signIn: async email => { current = { uid: 'me', email: email.trim().toLowerCase(), name: '' }; emit(); },
    reset: async () => {},
    signOut: async () => { current = null; emit(); },
    getProfile: async user => members.get(user.uid) || null,
    setProfile: async (user, details) => { const record = memberRecord({ ...details, email: user.email }, Date.now(), members.get(user.uid)); members.set(user.uid, record); return record; },
    remove: async user => { members.delete(user.uid); current = null; emit(); },
    list: async () => { if (current?.email !== 'owner@example.com') throw Object.assign(new Error('permission-denied'), { code: 'permission-denied' }); return [...members.entries()].map(([uid, data]) => ({ uid, ...data })).sort((a, b) => b.createdAt - a.createdAt); },
  };
}
