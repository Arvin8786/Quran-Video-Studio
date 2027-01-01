import { assetUrl } from './service.js';
// The languages the meaning of a verse can be shown in. Each text is shown exactly as its publisher gives it.
// English is bundled with the app; Malay and Tamil are added at build time when their files are present.
export const MEANINGS = [
  { id: 'en', label: 'English', native: 'English', translator: 'Saheeh International', source: 'QuranEnc.com' },
  { id: 'ms', label: 'Malay', native: 'Bahasa Melayu', translator: 'Abdullah Muhammad Basmeih', source: 'Tanzil.net' },
  { id: 'ta', label: 'Tamil', native: 'தமிழ்', translator: 'Shaykh Omar Sharif ibn Abdussalam', source: 'QuranEnc.com' },
];
export const meaningInfo = id => MEANINGS.find(item => item.id === id) || MEANINGS[0];
export const meaningCredit = id => `${meaningInfo(id).translator} translation`;
const STORE = 'quran_studio_meaning';
export const savedMeaning = () => { try { return localStorage.getItem(STORE) || 'en'; } catch { return 'en'; } };
export const saveMeaning = id => { try { localStorage.setItem(STORE, id); } catch {} };

let available = null;
/** The meaning languages this build carries (English always). */
export function availableMeanings(fetcher = globalThis.fetch) {
  available ??= fetcher(assetUrl('quran/meanings.json')).then(response => response.ok ? response.json() : { languages: ['en'] }).then(data => MEANINGS.filter(item => item.id === 'en' || data.languages?.includes(item.id)).map(item => ({ ...item, version: data.versions?.[item.id] || '' }))).catch(() => { available = null; return [MEANINGS[0]]; });
  return available;
}
const cache = new Map();
/** The meaning of every verse of a Surah in a language other than English, as an array in verse order. */
export function loadMeaning(language, surah, fetcher = globalThis.fetch) {
  const key = `${language}:${surah}`;
  if (!cache.has(key)) cache.set(key, fetcher(assetUrl(`quran/${language}/${surah}.json`)).then(response => {
    if (!response.ok) throw new Error(`The ${meaningInfo(language).label} meaning could not load.`);
    return response.json();
  }).then(list => { if (!Array.isArray(list) || !list.length) throw new Error('The meaning was incomplete.'); return list; }).catch(error => { cache.delete(key); throw error; }));
  return cache.get(key);
}
/** Puts the chosen language's meaning in place of the English one, verse by verse. */
export async function withMeaning(verses, language, surah, fetcher) {
  if (!language || language === 'en') return verses;
  const list = await loadMeaning(language, surah, fetcher);
  return verses.map(verse => ({ ...verse, translation: list[verse.numberInSurah - 1] ?? verse.translation }));
}
/** Tamil letters need their font loaded before a video or poster is drawn. */
export async function ensureMeaningFont(language) {
  if (language !== 'ta' || typeof document === 'undefined' || !document.fonts?.load) return;
  await Promise.all([document.fonts.load("500 32px 'Noto Sans Tamil'", 'தமிழ்'), document.fonts.load("600 32px 'Noto Sans Tamil'", 'தமிழ்')]);
}
