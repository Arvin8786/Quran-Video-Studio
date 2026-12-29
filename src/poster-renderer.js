// Draws a still poster of a Quran verse or a hadith on a canvas: Arabic, its English meaning, the reference and the
// Quran Studio mark. The words are passed in exactly as the source gives them; this file only lays them out.

export const POSTER_SIZES = [
  ['square', 'Square · 1080 × 1080', 1080, 1080],
  ['portrait', 'Portrait · 1080 × 1350', 1080, 1350],
  ['story', 'Story · 1080 × 1920', 1080, 1920],
];
export const POSTER_THEMES = [
  ['night', 'Night blue', ['#071233', '#0d2257', '#050a1c'], '#e3b95e', '#f4efe2'],
  ['emerald', 'Emerald', ['#03231c', '#0a4436', '#021511'], '#e9c46a', '#eef7f1'],
  ['sand', 'Desert sand', ['#f6ead2', '#ead3a6', '#d9b77d'], '#7a4b12', '#2e1e08'],
  ['dusk', 'Dusk', ['#1d0b2e', '#4a1d4f', '#120720'], '#f2c46d', '#f8eefa'],
];
export const posterSize = id => POSTER_SIZES.find(([key]) => key === id) || POSTER_SIZES[0];
export const posterTheme = id => POSTER_THEMES.find(([key]) => key === id) || POSTER_THEMES[0];

/** Splits text into lines that fit `width`, using `measure(text)` for the width of a run of words. */
export function wrapWords(text, width, measure) {
  const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean), lines = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Finds the largest font size, between `max` and `min`, at which the text fits `width` × `height`.
 * `measureAt(size)` returns a measure function for that size. Returns the size and the lines, or null if even
 * the smallest size does not fit.
 */
export function fitText(text, { width, height, max, min, lineHeight = 1.5, measureAt }) {
  for (let size = max; size >= min; size -= 2) {
    const lines = wrapWords(text, width, measureAt(size));
    if (lines.length * size * lineHeight <= height) return { size, lines };
  }
  return null;
}

const ARABIC_FONT = size => `700 ${size}px 'Amiri', 'Scheherazade New', serif`;
const ENGLISH_FONT = (size, weight = 500) => `${weight} ${size}px 'Plus Jakarta Sans', 'Inter', 'Amiri', system-ui, sans-serif`;

/** Waits for the poster fonts so the first poster is not drawn with a fallback that drops Quranic marks. */
export async function loadPosterFonts() {
  if (typeof document === 'undefined' || !document.fonts) return;
  await Promise.all([document.fonts.load(ARABIC_FONT(48), 'بِسۡمِ ٱللَّهِ'), document.fonts.load(ENGLISH_FONT(32)), document.fonts.load(ENGLISH_FONT(32, 700))]);
}

function drawBackground(ctx, w, h, theme, photo) {
  const [, , [top, middle, bottom], accent] = theme;
  if (photo) {
    const scale = Math.max(w / photo.width, h / photo.height), pw = photo.width * scale, ph = photo.height * scale;
    ctx.drawImage(photo, (w - pw) / 2, (h - ph) / 2, pw, ph);
    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, 'rgba(3,8,20,.72)'); shade.addColorStop(.5, 'rgba(3,8,20,.55)'); shade.addColorStop(1, 'rgba(3,8,20,.8)');
    ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);
    return;
  }
  const fill = ctx.createLinearGradient(0, 0, w, h);
  fill.addColorStop(0, top); fill.addColorStop(.55, middle); fill.addColorStop(1, bottom);
  ctx.fillStyle = fill; ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w / 2, h * .42, 0, w / 2, h * .42, Math.max(w, h) * .6);
  glow.addColorStop(0, `${accent}33`); glow.addColorStop(1, `${accent}00`);
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  // A quiet eight-point star pattern in the corners.
  ctx.save(); ctx.strokeStyle = `${accent}22`; ctx.lineWidth = 2;
  for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) for (let r = 60; r < 320; r += 60) {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? r * .82 : r; ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
    ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
}

function drawFrame(ctx, w, h, accent) {
  const m = 44, top = 96;
  ctx.save(); ctx.strokeStyle = accent; ctx.globalAlpha = .7; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(m, h - m); ctx.lineTo(m, top + 40);
  ctx.quadraticCurveTo(m, top, w / 2 - 60, top); ctx.lineTo(w / 2, m); ctx.lineTo(w / 2 + 60, top);
  ctx.quadraticCurveTo(w - m, top, w - m, top + 40); ctx.lineTo(w - m, h - m); ctx.closePath(); ctx.stroke();
  ctx.globalAlpha = .35; ctx.lineWidth = 1.5; ctx.strokeRect(m + 14, top + 54, w - 2 * m - 28, h - top - m - 68);
  ctx.restore();
}

function drawDivider(ctx, w, y, accent) {
  ctx.save(); ctx.strokeStyle = accent; ctx.fillStyle = accent; ctx.lineWidth = 2; ctx.globalAlpha = .85;
  ctx.beginPath(); ctx.moveTo(w / 2 - 170, y); ctx.lineTo(w / 2 - 22, y); ctx.moveTo(w / 2 + 22, y); ctx.lineTo(w / 2 + 170, y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w / 2, y - 12); ctx.lineTo(w / 2 + 12, y); ctx.lineTo(w / 2, y + 12); ctx.lineTo(w / 2 - 12, y); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/**
 * Draws the poster. Returns { ok: true } or { ok: false, reason } when the words do not fit this size, so the
 * caller can offer a taller size instead of shrinking the text past reading.
 * poster: { kind: 'QURAN' | 'HADITH', arabic, english, reference, credit, showArabic }
 */
export function drawPoster(canvas, poster, { size = 'square', theme = 'night', photo = null, mark = null } = {}) {
  const [, , w, h] = posterSize(size), chosen = posterTheme(theme), [, , , accent, ink] = chosen;
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawBackground(ctx, w, h, chosen, photo);
  drawFrame(ctx, w, h, accent);
  const textInk = photo ? '#f8f4ea' : ink, side = 120, inner = w - side * 2;
  const measureAt = font => size => text => { ctx.font = font(size); return ctx.measureText(text).width; };
  // Eyebrow.
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = photo ? '#f2cf7f' : accent;
  ctx.font = ENGLISH_FONT(26, 700); ctx.letterSpacing = '6px';
  ctx.fillText(poster.kind === 'HADITH' ? 'HADITH' : 'QURAN', w / 2, 200);
  ctx.letterSpacing = '0px';
  // Space for the words, between the eyebrow and the reference and footer.
  const footer = 150, top = 250, bottom = h - footer - 110, room = bottom - top;
  const arabic = poster.showArabic !== false && poster.arabic ? poster.arabic : '';
  const arabicShare = arabic ? (poster.english ? .48 : .9) : 0;
  const arabicFit = arabic && fitText(arabic, { width: inner, height: room * arabicShare, max: poster.kind === 'HADITH' ? 52 : 74, min: 30, lineHeight: 1.75, measureAt: measureAt(ARABIC_FONT) });
  const arabicHeight = arabicFit ? arabicFit.lines.length * arabicFit.size * 1.75 : 0;
  const englishRoom = room - arabicHeight - (arabic ? 60 : 0);
  const englishFit = poster.english && fitText(poster.english, { width: inner, height: englishRoom, max: 44, min: 24, lineHeight: 1.45, measureAt: measureAt(size => ENGLISH_FONT(size)) });
  if ((arabic && !arabicFit) || (poster.english && !englishFit)) return { ok: false, reason: 'too-long' };
  const used = arabicHeight + (arabic && englishFit ? 60 : 0) + (englishFit ? englishFit.lines.length * englishFit.size * 1.45 : 0);
  let y = top + Math.max(0, (room - used) / 2);
  if (arabicFit) {
    ctx.save(); ctx.direction = 'rtl'; ctx.font = ARABIC_FONT(arabicFit.size); ctx.fillStyle = photo ? '#f6d88f' : accent;
    ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 8;
    for (const line of arabicFit.lines) { y += arabicFit.size * 1.75; ctx.fillText(line, w / 2, y - arabicFit.size * .45); }
    ctx.restore();
    if (englishFit) { drawDivider(ctx, w, y + 26, photo ? '#f2cf7f' : accent); y += 60; }
  }
  if (englishFit) {
    ctx.font = ENGLISH_FONT(englishFit.size); ctx.fillStyle = textInk;
    for (const line of englishFit.lines) { y += englishFit.size * 1.45; ctx.fillText(line, w / 2, y - englishFit.size * .35); }
  }
  // Reference and credit.
  ctx.fillStyle = photo ? '#f2cf7f' : accent; ctx.font = ENGLISH_FONT(30, 700);
  ctx.fillText(poster.reference, w / 2, h - footer - 52);
  if (poster.credit) { ctx.font = ENGLISH_FONT(20, 500); ctx.globalAlpha = .75; ctx.fillStyle = textInk; ctx.fillText(poster.credit, w / 2, h - footer - 18); ctx.globalAlpha = 1; }
  // Footer mark.
  const label = 'Quran Studio', by = 'by ProEase Labs';
  ctx.font = ENGLISH_FONT(26, 700); const labelWidth = ctx.measureText(label).width;
  const markSize = 44, total = (mark ? markSize + 14 : 0) + labelWidth, start = w / 2 - total / 2, footY = h - 92;
  if (mark) { ctx.save(); ctx.beginPath(); ctx.roundRect?.(start, footY - markSize + 10, markSize, markSize, 10); ctx.clip(); ctx.drawImage(mark, start, footY - markSize + 10, markSize, markSize); ctx.restore(); }
  ctx.textAlign = 'left'; ctx.fillStyle = textInk; ctx.fillText(label, start + (mark ? markSize + 14 : 0), footY);
  ctx.textAlign = 'center'; ctx.font = ENGLISH_FONT(18, 500); ctx.globalAlpha = .7; ctx.fillText(by, w / 2, footY + 30); ctx.globalAlpha = 1;
  return { ok: true };
}

/** The canvas as a PNG file, ready to share or save. */
export const posterFile = (canvas, name) => new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(new File([blob], name, { type: 'image/png' })) : reject(new Error('The poster could not be saved.')), 'image/png'));
