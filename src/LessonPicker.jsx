import React, { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { assetUrl } from './service.js';
import { LESSON_THEMES, LESSON_VERSE_COUNT, QURAN_LESSONS, lessonTitle, lessonVerses, searchLessons } from './quran-lessons.js';

const PAGE = 40;
const GROUPS = [...new Set(LESSON_THEMES.map(theme => theme.group))];

function LessonPicker({ selectedKey, onSelect, category, setCategory, search, setSearch }) {
  const [verseWords, setVerseWords] = useState(null);
  const [limit, setLimit] = useState(PAGE);
  const requested = useRef(false);
  const listRef = useRef(null);
  const query = useDeferredValue(search);

  // The words of the verses are only fetched once somebody searches.
  const loadWords = () => {
    if (requested.current) return;
    requested.current = true;
    fetch(assetUrl('quran/lesson-words.json'))
      .then(response => response.ok ? response.json() : Promise.reject(new Error('Verse search is unavailable.')))
      .then(setVerseWords)
      .catch(() => { requested.current = false; });
  };
  useEffect(() => { if (search) loadWords(); }, [search]);
  useEffect(() => {
    setLimit(PAGE);
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [query, category]);

  const matches = useMemo(() => searchLessons(query, category, verseWords), [query, category, verseWords]);
  const shown = matches.slice(0, limit);

  return <>
    <label className="search-field"><Search size={16} /><input aria-label="Search lessons" placeholder="Try patience, Yusuf or 2:255" value={search} onFocus={loadWords} onChange={event => setSearch(event.target.value)} /></label>
    <label className="field"><span>Theme</span><select aria-label="Lesson theme" value={category} onChange={event => setCategory(event.target.value)}>
      <option value="all">All themes ({QURAN_LESSONS.length})</option>
      {GROUPS.map(group => <optgroup key={group} label={group}>{LESSON_THEMES.filter(theme => theme.group === group).map(theme => <option key={theme.id} value={theme.id}>{theme.label} ({theme.count})</option>)}</optgroup>)}
    </select></label>
    <p className="lesson-count" role="status">{matches.length === QURAN_LESSONS.length ? `${matches.length} lessons, ${LESSON_VERSE_COUNT.toLocaleString('en')} verses` : `${matches.length} ${matches.length === 1 ? 'lesson' : 'lessons'}`}</p>
    <div className="lesson-list" ref={listRef}>
      {shown.map(lesson => <button className={`lesson-option ${selectedKey === lesson.key ? 'active' : ''}`} aria-pressed={selectedKey === lesson.key} key={lesson.key} onClick={() => onSelect(lesson)}><span className="lesson-number">{lesson.surahNumber}</span><span><strong>{lessonTitle(lesson)}</strong><small>{lesson.surahName} · {lessonVerses(lesson)}</small></span>{selectedKey === lesson.key && <Check size={15} />}</button>)}
      {matches.length > limit && <button className="button button-secondary button-small lesson-more" onClick={() => setLimit(value => value + PAGE)}>Show more lessons</button>}
      {!matches.length && <p className="empty-copy">No lessons match. Try another word or theme.</p>}
    </div>
  </>;
}

// The Studio redraws often while a video plays; the list only changes when its own inputs do.
export default memo(LessonPicker);
