import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownToLine, BookOpen, Copy, ImagePlus, LoaderCircle, ScrollText, Shuffle, Share2, X } from 'lucide-react';
import quranStudioMark from './assets/quran-studio-mark.png';
import { assetUrl } from './service.js';
import { copyText, copyTextNow } from './clipboard.js';
import { QURAN_LESSONS, SURAH_NAMES, TRANSLATION_NAME } from './quran-lessons.js';
import { HADITH_COLLECTIONS, fetchHadith, hadithCaption, hadithCollection, randomShortHadith } from './hadith-source.js';
import { POSTER_SIZES, POSTER_THEMES, drawPoster, loadPosterFonts, posterFile } from './poster-renderer.js';

const MAX_VERSES = 3;
const SHORT_VERSES = QURAN_LESSONS.filter(lesson => lesson.category === 'shortVerses');
const loadImage = src => new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src; });

/** Verse and hadith posters: pick the words, pick a look, then share or save the picture. */
export default function PosterStudio({ kind, onStatus }) {
  const isHadith = kind === 'hadith';
  const canvasRef = useRef(null);
  const [size, setSize] = useState('portrait');
  const [theme, setTheme] = useState(isHadith ? 'emerald' : 'night');
  // A hadith's Arabic starts with its full chain of narrators, so it is off until asked for.
  const [showArabic, setShowArabic] = useState(!isHadith);
  const [photo, setPhoto] = useState(null);
  const [mark, setMark] = useState(null);
  const [fontsReady, setFontsReady] = useState(false);
  const [fit, setFit] = useState({ ok: true });
  // Quran
  const [chapters, setChapters] = useState([]);
  const [surah, setSurah] = useState(1);
  const [fromAyah, setFromAyah] = useState(1);
  const [toAyah, setToAyah] = useState(1);
  const [verses, setVerses] = useState(null);
  // Hadith
  const [collection, setCollection] = useState('bukhari');
  const [hadithNumber, setHadithNumber] = useState('1');
  const [hadith, setHadith] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { loadImage(quranStudioMark).then(setMark).catch(() => {}); loadPosterFonts().catch(() => {}).finally(() => setFontsReady(true)); }, []);
  useEffect(() => {
    if (isHadith) return;
    fetch(assetUrl('quran/chapters.json')).then(response => response.json()).then(setChapters).catch(() => setError('The list of Surahs could not load. Check your connection and try again.'));
  }, [isHadith]);
  useEffect(() => {
    if (isHadith) return;
    let live = true; setVerses(null);
    fetch(assetUrl(`quran/${surah}.json`)).then(response => response.json()).then(list => live && setVerses(list)).catch(() => live && setError('This Surah could not load. Check your connection and try again.'));
    return () => { live = false; };
  }, [isHadith, surah]);

  const ayahCount = chapters.find(item => item.number === surah)?.numberOfAyahs || verses?.length || 1;
  const chosen = useMemo(() => verses ? verses.filter(verse => verse.numberInSurah >= fromAyah && verse.numberInSurah <= toAyah) : [], [verses, fromAyah, toAyah]);

  const poster = useMemo(() => {
    if (isHadith) return hadith && { kind: 'HADITH', arabic: hadith.arabic, english: hadith.english, reference: hadith.reference, credit: `Translation: ${hadithCollection(hadith.collection).translator}`, showArabic };
    if (!chosen.length) return null;
    const verseRange = fromAyah === toAyah ? `${fromAyah}` : `${fromAyah}–${toAyah}`;
    return {
      kind: 'QURAN',
      arabic: chosen.map(verse => `${verse.arabic} \u06DD${verse.numberInSurah.toLocaleString('ar-EG')}`).join(' '),
      english: chosen.map(verse => verse.translation).join(' '),
      reference: `Surah ${SURAH_NAMES[surah - 1]} ${surah}:${verseRange}`,
      credit: `${TRANSLATION_NAME} translation · QuranEnc.com`,
      showArabic,
    };
  }, [isHadith, hadith, chosen, surah, fromAyah, toAyah, showArabic]);

  useEffect(() => {
    if (!canvasRef.current || !poster || !fontsReady) return;
    setFit(drawPoster(canvasRef.current, poster, { size, theme, photo, mark }));
  }, [poster, size, theme, photo, mark, fontsReady]);

  const caption = !poster ? '' : isHadith ? hadithCaption(hadith) : `${poster.english}\n\n${poster.reference} (${TRANSLATION_NAME} translation, via QuranEnc.com)\n\nMade with Quran Studio by ProEase Labs`;

  const chooseSurah = value => { const n = Number(value); setSurah(n); setFromAyah(1); setToAyah(1); setError(''); };
  const chooseFrom = value => { const n = Math.min(Math.max(1, Number(value) || 1), ayahCount); setFromAyah(n); setToAyah(t => Math.min(Math.max(t, n), n + MAX_VERSES - 1, ayahCount)); };
  const chooseTo = value => { const n = Math.min(Math.max(fromAyah, Number(value) || fromAyah), fromAyah + MAX_VERSES - 1, ayahCount); setToAyah(n); };
  const randomVerse = () => { const lesson = SHORT_VERSES[Math.floor(Math.random() * SHORT_VERSES.length)]; setSurah(lesson.surahNumber); setFromAyah(lesson.startAyah); setToAyah(lesson.endAyah); setError(''); };

  const runHadith = async job => {
    setLoading(true); setError('');
    try { const found = await job(); setHadith(found); setHadithNumber(String(found.number)); }
    catch (problem) { setError(problem.notFound ? `${hadithCollection(collection).name} has no hadith with that number in this source. Try another number.` : problem.message === 'no-short-hadith' ? 'No short hadith turned up this time. Tap again.' : 'The hadith could not load. Check your connection and try again.'); }
    finally { setLoading(false); }
  };
  const loadNumber = () => runHadith(() => fetchHadith(collection, hadithNumber));
  const loadRandom = () => runHadith(() => randomShortHadith(collection));

  const fileName = () => isHadith ? `hadith-${hadith.collection}-${hadith.number}.png` : `quran-${surah}-${fromAyah}${toAyah > fromAyah ? `-${toAyah}` : ''}.png`;
  const share = async () => {
    const copied = copyTextNow(caption);
    try {
      const file = await posterFile(canvasRef.current, fileName());
      if (navigator.canShare?.({ files: [file] })) {
        onStatus?.((await copied) ? 'Caption copied. Paste it when you post.' : 'Opening your share menu.');
        await navigator.share({ files: [file], title: poster.reference });
      } else { download(file); onStatus?.('This browser cannot share pictures, so the poster was saved instead.'); }
    } catch (problem) { if (problem?.name !== 'AbortError') onStatus?.('The poster could not be shared. Try Save image.'); }
  };
  const download = file => { const url = URL.createObjectURL(file); const link = Object.assign(document.createElement('a'), { href: url, download: file.name }); link.click(); setTimeout(() => URL.revokeObjectURL(url), 4000); };
  const save = async () => { try { download(await posterFile(canvasRef.current, fileName())); onStatus?.('Poster saved.'); } catch { onStatus?.('The poster could not be saved.'); } };
  const copyCaption = async () => onStatus?.((await copyText(caption)) ? 'Caption copied.' : 'Copy did not work in this browser.');
  const choosePhoto = event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; const url = URL.createObjectURL(file); loadImage(url).then(setPhoto).catch(() => onStatus?.('That picture could not be opened.')); };

  return <div className="poster-studio">
    <section className="surface poster-controls">
      <div className="editor-intro"><span className="soft-icon">{isHadith ? <ScrollText size={19} /> : <BookOpen size={19} />}</span><div><h3>{isHadith ? 'Choose a hadith' : 'Choose a verse'}</h3><p>{isHadith ? 'Sahih al-Bukhari and Sahih Muslim only, with the reference.' : 'Up to three verses, from the Quran text in the app.'}</p></div></div>
      {isHadith ? <>
        <div className="segmented poster-collections" role="radiogroup" aria-label="Collection">{HADITH_COLLECTIONS.map(item => <button key={item.id} role="radio" aria-checked={collection === item.id} className={collection === item.id ? 'active' : ''} onClick={() => { setCollection(item.id); setHadith(null); setError(''); }}>{item.name}</button>)}</div>
        <div className="poster-row"><label className="field"><span>Hadith number</span><input type="number" inputMode="numeric" min="1" max={hadithCollection(collection).count} aria-label="Hadith number" value={hadithNumber} onChange={event => setHadithNumber(event.target.value)} onKeyDown={event => event.key === 'Enter' && loadNumber()} /></label><button className="button button-primary" disabled={loading} onClick={loadNumber}>{loading ? <LoaderCircle size={16} className="spin" /> : <BookOpen size={16} />}Show</button></div>
        <button className="button button-secondary poster-random" disabled={loading} onClick={loadRandom}><Shuffle size={16} />Find a short hadith</button>
        {hadith && <div className="poster-source"><strong>{hadith.reference}</strong>{hadith.detail && <small>{hadith.detail}</small>}<small>{hadith.credit}</small></div>}
      </> : <>
        <label className="field"><span>Surah</span><select aria-label="Surah" value={surah} onChange={event => chooseSurah(event.target.value)}>{(chapters.length ? chapters : SURAH_NAMES.map((name, index) => ({ number: index + 1, englishName: name }))).map(item => <option key={item.number} value={item.number}>{item.number}. {item.englishName}{item.numberOfAyahs ? ` · ${item.numberOfAyahs} verses` : ''}</option>)}</select></label>
        <div className="poster-row"><label className="field"><span>From verse</span><input type="number" inputMode="numeric" min="1" max={ayahCount} aria-label="From verse" value={fromAyah} onChange={event => chooseFrom(event.target.value)} /></label><label className="field"><span>To verse</span><input type="number" inputMode="numeric" min={fromAyah} max={Math.min(ayahCount, fromAyah + MAX_VERSES - 1)} aria-label="To verse" value={toAyah} onChange={event => chooseTo(event.target.value)} /></label></div>
        <button className="button button-secondary poster-random" onClick={randomVerse}><Shuffle size={16} />Pick a short verse</button>
      </>}
      {error && <p className="poster-error" role="alert">{error}</p>}
      <div className="section-divider" />
      <span className="field-label">Size</span>
      <div className="segmented poster-sizes" role="radiogroup" aria-label="Poster size">{POSTER_SIZES.map(([id, label]) => <button key={id} role="radio" aria-checked={size === id} className={size === id ? 'active' : ''} onClick={() => setSize(id)}>{label.split(' · ')[0]}<small>{label.split(' · ')[1]}</small></button>)}</div>
      <span className="field-label">Background</span>
      <div className="poster-themes">{POSTER_THEMES.map(([id, label, colours]) => <button key={id} aria-label={label} aria-pressed={!photo && theme === id} className={!photo && theme === id ? 'active' : ''} style={{ background: `linear-gradient(135deg, ${colours[0]}, ${colours[1]})` }} onClick={() => { setTheme(id); setPhoto(null); }}><span>{label}</span></button>)}
        <label className={`poster-photo${photo ? ' active' : ''}`}><input type="file" accept="image/*" aria-label="Use my own photo" onChange={choosePhoto} /><ImagePlus size={18} /><span>My photo</span></label>
        {photo && <button className="poster-photo-clear" aria-label="Remove my photo" onClick={() => setPhoto(null)}><X size={14} /></button>}</div>
      <label className="autopost-option"><span><strong>Show the Arabic</strong><small>{isHadith ? 'From the same source. It includes the chain of narrators, so it is longer.' : 'The Arabic text of the verse.'}</small></span><input type="checkbox" aria-label="Show the Arabic" checked={showArabic} onChange={event => setShowArabic(event.target.checked)} /><span className="switch-track" /></label>
    </section>
    <section className="surface poster-preview">
      <div className={`poster-canvas size-${size}`}>{poster ? <canvas ref={canvasRef} aria-label={`${poster.reference} poster`} /> : <div className="empty-state">{isHadith ? <><ScrollText size={28} /><p>Enter a hadith number or tap Find a short hadith.</p></> : <><LoaderCircle size={28} className="spin" /><p>Loading the verse…</p></>}</div>}</div>
      {poster && !fit.ok && <p className="poster-error" role="alert">{size === 'story' ? (showArabic ? 'This is too long for one poster. Turn off the Arabic, or pick a shorter one.' : 'This is too long for one poster. Pick a shorter one.') : 'This is too long for this size. Try Story, which is taller.'}</p>}
      {poster && fit.ok && <div className="poster-actions"><button className="button button-primary" onClick={share}><Share2 size={16} />Share</button><button className="button button-secondary" onClick={save}><ArrowDownToLine size={16} />Save image</button><button className="button button-secondary" onClick={copyCaption}><Copy size={16} />Copy caption</button></div>}
      {poster && fit.ok && <p className="help-copy">Share copies the caption too, so you can paste it when you post.</p>}
    </section>
  </div>;
}
