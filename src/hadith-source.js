// Authentic hadith only: Sahih al-Bukhari and Sahih Muslim, read at the moment from Fawaz Ahmed's open hadith
// dataset (github.com/fawazahmed0/hadith-api, released under the Unlicense). The words are shown exactly as the
// dataset gives them, with the collection, the hadith number and the translator. Nothing here is typed or
// generated: this file only knows where to fetch a hadith and how to read the answer.

// Off while Quran Studio is offered publicly by ProEase Labs: the English translations (Muhsin Khan's Sahih
// al-Bukhari, Abdul Hamid Siddiqui's Sahih Muslim) are published books with no licence for reuse, so the hadith
// poster stays hidden until a licensed translation or the publishers' permission is in place.
export const HADITH_POSTERS = false;
export const HADITH_COLLECTIONS = [
  { id: 'bukhari', name: 'Sahih al-Bukhari', translator: 'Muhsin Khan', count: 7563 },
  { id: 'muslim', name: 'Sahih Muslim', translator: 'Abdul Hamid Siddiqui', count: 7500 },
];
export const hadithCollection = id => HADITH_COLLECTIONS.find(item => item.id === id) || HADITH_COLLECTIONS[0];
// The same files from two places, so one being busy does not stop the poster.
const MIRRORS = [
  path => `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/${path}`,
  path => `https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/${path}`,
];
export const SOURCE_CREDIT = 'fawazahmed0/hadith-api';
// A hadith longer than this rarely fits a poster; the random picker skips it.
export const SHORT_HADITH = 420;

async function fetchJson(path, fetcher) {
  let lastError;
  for (const mirror of MIRRORS) {
    try {
      const response = await fetcher(mirror(path), { signal: AbortSignal.timeout?.(15000) });
      if (response.status === 404) { lastError = Object.assign(new Error('not-found'), { notFound: true }); continue; }
      if (!response.ok) throw new Error(`status ${response.status}`);
      return await response.json();
    } catch (error) { lastError = error; }
  }
  throw lastError || new Error('unreachable');
}

/** One hadith, English and Arabic, with its reference. Throws an error with `notFound` when the number does not exist. */
export async function fetchHadith(collectionId, number, fetcher = globalThis.fetch) {
  const collection = hadithCollection(collectionId), n = Math.floor(Number(number));
  if (!Number.isFinite(n) || n < 1) throw Object.assign(new Error('not-found'), { notFound: true });
  const [english, arabic] = await Promise.all([
    fetchJson(`editions/eng-${collection.id}/${n}.min.json`, fetcher),
    fetchJson(`editions/ara-${collection.id}/${n}.min.json`, fetcher).catch(() => null),
  ]);
  const entry = english?.hadiths?.[0];
  const text = String(entry?.text || '').trim();
  if (!entry || !text) throw Object.assign(new Error('not-found'), { notFound: true });
  const arabicText = String(arabic?.hadiths?.[0]?.text || '').trim();
  const section = Object.values(english.metadata?.section || {})[0] || '';
  const inBook = entry.reference?.book && entry.reference?.hadith ? `Book ${entry.reference.book}, Hadith ${entry.reference.hadith}` : '';
  return {
    collection: collection.id,
    number: entry.hadithnumber ?? n,
    english: text,
    arabic: arabicText,
    reference: `${collection.name} ${entry.hadithnumber ?? n}`,
    detail: [section, inBook].filter(Boolean).join(' · '),
    credit: `Translation: ${collection.translator} · Source: ${SOURCE_CREDIT}`,
  };
}

/** A random short hadith from the collection, trying a few numbers before giving up. */
export async function randomShortHadith(collectionId, { fetcher = globalThis.fetch, random = Math.random, tries = 10 } = {}) {
  const collection = hadithCollection(collectionId);
  for (let attempt = 0; attempt < tries; attempt++) {
    const number = 1 + Math.floor(random() * collection.count);
    try {
      const hadith = await fetchHadith(collection.id, number, fetcher);
      if (hadith.english.length <= SHORT_HADITH) return hadith;
    } catch (error) { if (!error.notFound) throw error; }
  }
  throw new Error('no-short-hadith');
}

/** The caption to paste with a hadith poster: the words exactly, then the reference. */
export const hadithCaption = hadith => `${hadith.english}\n\n${hadith.reference}${hadith.detail ? ` (${hadith.detail})` : ''}\n${hadith.credit}`;
