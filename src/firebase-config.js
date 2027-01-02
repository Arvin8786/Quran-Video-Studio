// Quran Studio's Firebase web app settings. These values are public by design (every visitor's browser gets them);
// what protects the members list is the database rules in firestore.rules, not these keys.
// The owner sets them on Render, not in this file: Render → quran-video-studio → Environment → add
// VITE_FIREBASE_CONFIG with the config copied from the Firebase console (Project settings → Your apps → Web app →
// SDK setup and configuration → Config). Both the plain object and JSON are accepted. Render builds it in on the next
// deploy. Left unset, the app runs open, with no sign-in.
export function parseFirebaseConfig(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const start = raw.indexOf('{'), end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  const json = raw.slice(start, end + 1)
    .replace(/'/g, '"')
    .replace(/([{,]\s*)([A-Za-z_$][\w$]*)\s*:/g, '$1"$2":')
    .replace(/,\s*}/g, '}');
  try {
    const config = JSON.parse(json);
    return config && typeof config.apiKey === 'string' && config.apiKey && typeof config.projectId === 'string' ? config : null;
  } catch {
    return null;
  }
}

export const FIREBASE_CONFIG = parseFirebaseConfig(import.meta.env?.VITE_FIREBASE_CONFIG);
