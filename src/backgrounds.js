// Background scenery: curated clips from free stock libraries, plus search through each library's own API.
// Every clip lists several sources. If one will not load, the studio quietly tries the next one.
// Licences: Pexels (pexels.com/license), Mixkit Stock Video Free License (mixkit.co/license), Pixabay Content
// License allow use in videos without payment.
// NASA's image and video library and Wikimedia Commons need no key; its media is generally not under copyright (nasa.gov/nasa-brand-center/images-and-media).

const PEXELS_PRESETS = [
  // Sea & Ocean
  {
    id: 'sea-waves',
    category: 'sea',
    title: 'Majestic Ocean Waves & Surf',
    durationBadge: '60s HD',
    thumb: 'https://images.pexels.com/videos/34693119/nature-ocean-sea-slow-motion-34693119.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/34693119/14704850_1920_1080_30fps.mp4'
  },
  {
    id: 'sea-deep',
    category: 'sea',
    title: 'Deep Blue Coastal Waves',
    durationBadge: '45s HD',
    thumb: 'https://images.pexels.com/videos/5668625/pexels-photo-5668625.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/5668625/5668625-hd_1366_720_30fps.mp4'
  },
  {
    id: 'sea-aerial',
    category: 'sea',
    title: 'Tropical Coastal Surf Shore',
    durationBadge: '50s HD',
    thumb: 'https://images.pexels.com/videos/6748729/4k-above-sea-beach-drone-6748729.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/6748729/6748729-hd_1366_570_24fps.mp4'
  },
  {
    id: 'sea-emerald',
    category: 'sea',
    title: 'Emerald Wave Shoreline',
    durationBadge: '35s HD',
    thumb: 'https://images.pexels.com/videos/34964457/pexels-photo-34964457.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/34964457/14811528_1280_720_30fps.mp4'
  },
  {
    id: 'sea-sunset',
    category: 'sea',
    title: 'Golden Sunset Tide & Surf',
    durationBadge: '40s HD',
    thumb: 'https://images.pexels.com/videos/2876707/free-video-2876707.jpg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/2876707/2876707-hd_1920_1080_30fps.mp4'
  },

  // Forest & Pines
  {
    id: 'forest-sunrays',
    category: 'forest',
    title: 'Sun Rays in Pine Forest',
    durationBadge: '58s HD',
    thumb: 'https://images.pexels.com/videos/5535406/pexels-photo-5535406.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/5535406/5535406-hd_1920_1080_30fps.mp4'
  },
  {
    id: 'forest-canopy',
    category: 'forest',
    title: 'Evergreen Pine Canopy',
    durationBadge: '48s HD',
    thumb: 'https://images.pexels.com/videos/5623817/pexels-photo-5623817.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/5623817/5623817-hd_1920_1080_24fps.mp4'
  },
  {
    id: 'forest-sunflare',
    category: 'forest',
    title: 'Golden Woods Lens Flare',
    durationBadge: '35s HD',
    thumb: 'https://images.pexels.com/videos/11265968/lens-flare-slowmotion-sun-flare-11265968.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/11265968/11265968-hd_1280_720_25fps.mp4'
  },
  {
    id: 'forest-mist',
    category: 'forest',
    title: 'Alpine Forest Mist & Clouds',
    durationBadge: '40s HD',
    thumb: 'https://images.pexels.com/videos/5968139/blue-clouds-cotinus-forest-5968139.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/5968139/5968139-hd_1920_1080_30fps.mp4'
  },

  // Rivers & Waterfalls
  {
    id: 'river-mountain',
    category: 'river',
    title: 'Serene Alpine River Flow',
    durationBadge: '52s HD',
    thumb: 'https://images.pexels.com/videos/28963293/pexels-photo-28963293.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/28963293/12529743_1920_1080_24fps.mp4'
  },
  {
    id: 'waterfall-cascade',
    category: 'river',
    title: 'Cascading Mountain Falls',
    durationBadge: '60s HD',
    thumb: 'https://images.pexels.com/videos/6405064/120fps-fujifilm-slow-motion-video-waterfall-6405064.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/6405064/6405064-hd_1920_1080_24fps.mp4'
  },
  {
    id: 'river-canyon',
    category: 'river',
    title: 'Towering Canyon River Stream',
    durationBadge: '40s HD',
    thumb: 'https://images.pexels.com/videos/11661110/canyon-drone-footage-drone-photography-drone-shot-11661110.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/11661110/11661110-hd_1280_720_24fps.mp4'
  },
  {
    id: 'river-stones',
    category: 'river',
    title: 'Mountain Brook & Pebble Stones',
    durationBadge: '30s HD',
    thumb: 'https://images.pexels.com/videos/26855469/mountains-pebble-river-stones-26855469.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/26855469/12022116_1280_720_30fps.mp4'
  },
  {
    id: 'waterfall-alpine',
    category: 'river',
    title: 'Alpine Forest Waterfall',
    durationBadge: '45s HD',
    thumb: 'https://images.pexels.com/videos/3987504/acqua-alberi-alpi-animali-3987504.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/3987504/3987504-hd_1920_1080_30fps.mp4'
  },

  // Rain & Water
  {
    id: 'rain-green',
    category: 'rain',
    title: 'Peaceful Rain on Green Leaves',
    durationBadge: '45s HD',
    thumb: 'https://images.pexels.com/videos/32628145/cold-climate-monsoon-monsoon-weather-pune-32628145.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/32628145/13913113_1280_720_25fps.mp4'
  },
  {
    id: 'rain-monsoon',
    category: 'rain',
    title: 'Soft Garden Rain & Droplets',
    durationBadge: '30s HD',
    thumb: 'https://images.pexels.com/videos/4779387/colombia-jardin-lluvia-matas-4779387.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/4779387/4779387-hd_1920_1080_30fps.mp4'
  },
  {
    id: 'rain-canopy',
    category: 'rain',
    title: 'Rain Falling Through Foliage',
    durationBadge: '30s HD',
    thumb: 'https://images.pexels.com/videos/4779388/colombia-goteras-lluvia-naturaleza-4779388.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/4779388/4779388-hd_1920_1080_30fps.mp4'
  },

  // Mountains & Clouds
  {
    id: 'mountain-valley',
    category: 'mountain',
    title: 'Majestic Alpine Valley Drone',
    durationBadge: '45s HD',
    thumb: 'https://images.pexels.com/videos/35274206/4k-drohnenaufnahme-4k-nature-beautiful-landscape-by-drone-beautiful-landscape-drone-35274206.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/35274206/14942934_1280_720_60fps.mp4'
  },
  {
    id: 'mountain-sunrise',
    category: 'mountain',
    title: 'Golden Sunrise Mountain Peak',
    durationBadge: '35s HD',
    thumb: 'https://images.pexels.com/videos/3926075/travel-nature-sunrise-3926075.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=630&w=1200',
    videoUrl: 'https://videos.pexels.com/video-files/3926075/3926075-hd_1920_1080_24fps.mp4'
  },
  {
    id: 'clouds-ocean',
    category: 'mountain',
    title: 'Atmospheric Storm Clouds Horizon',
    durationBadge: '65s HD',
    thumb: 'https://images.pexels.com/videos/5853147/pictures/preview-0.jpg',
    videoUrl: 'https://videos.pexels.com/video-files/5853147/5853147-hd_1366_720_30fps.mp4'
  }
];

const mixkitUrl = (id, size) => `https://assets.mixkit.co/videos/${id}/${id}-${size}.mp4`;
const mixkit = (category, id, number, title, frame = 0) => ({ id, category, title, provider: 'Mixkit', thumb: `https://assets.mixkit.co/videos/${number}/${number}-thumb-360-${frame}.jpg`, videoUrl: mixkitUrl(number, 720), sources: [mixkitUrl(number, 720), mixkitUrl(number, 360)] });
const MIXKIT_PRESETS = [
  mixkit('sea', 'mk-ocean-aerial', 48525, 'Aerial Wave on the Shore'),
  mixkit('sea', 'mk-ocean-red-sunset', 15169, 'Red Sunset Over the Ocean'),
  mixkit('sea', 'mk-ocean-crashing', 7271, 'Waves Crashing'),
  mixkit('sea', 'mk-ocean-rocks', 9294, 'Waves on the Rocks'),
  mixkit('sea', 'mk-ocean-turquoise', 2091, 'Turquoise Foaming Waves'),
  mixkit('sea', 'mk-ocean-beach', 5016, 'Waves Reaching the Beach'),
  mixkit('sea', 'mk-ocean-sunset-aerial', 44373, 'Sunset Flight Over the Sea'),
  mixkit('forest', 'mk-forest-sunny', 50847, 'Into a Quiet Sunny Forest'),
  mixkit('forest', 'mk-forest-rainy', 22729, 'Forest on a Rainy Afternoon'),
  mixkit('river', 'mk-river-waterfall', 2213, 'Waterfall in the Forest'),
  mixkit('river', 'mk-river-creek', 51585, 'Over a Rocky Creek'),
  mixkit('rain', 'mk-rain-sunshine', 25375, 'Soft Rain and Sunshine'),
  mixkit('rain', 'mk-rain-tropical', 6890, 'Tropical Forest Rain'),
  mixkit('rain', 'mk-rain-lake', 18312, 'Rain on a Lake'),
  mixkit('rain', 'mk-rain-leaves', 2206, 'Raindrops on Green Leaves'),
  mixkit('rain', 'mk-rain-slow', 6806, 'Slow-Motion Jungle Rain'),
  mixkit('meadow', 'mk-meadow-countryside', 4075, 'Countryside Meadow'),
  mixkit('meadow', 'mk-meadow-sunflowers', 4881, 'Field of Sunflowers'),
  mixkit('sky', 'mk-sky-clouds', 26108, 'Clouds Across a Blue Sky'),
  mixkit('sky', 'mk-sky-stars', 1610, 'Stars in Deep Space'),
  // More scenery, added 29 Dec 2026 from Mixkit's nature, sky, mountain, desert and snow collections.
  mixkit('sea', 'mk-sea-rocky-coast', 51502, 'Rocky Coast From Above'),
  mixkit('sea', 'mk-sea-sunset', 4119, 'Sunset Seen From the Sea'),
  mixkit('sea', 'mk-sea-little-bay', 1954, 'Waves in a Little Bay'),
  mixkit('sea', 'mk-sea-turquoise-bay', 5008, 'Turquoise Bay From Above'),
  mixkit('forest', 'mk-forest-mist-aerial', 28342, 'Misty Forest From Above'),
  mixkit('forest', 'mk-forest-mist-sunrise', 28339, 'Misty Forest at Sunrise'),
  mixkit('mountain', 'mk-mountain-alps', 4132, 'Alpine Mountains'),
  mixkit('mountain', 'mk-mountain-rocky', 51689, 'Over a Rocky Mountain'),
  mixkit('mountain', 'mk-mountain-forest', 51791, 'Forest Below the Mountains'),
  mixkit('mountain', 'mk-mountain-canyon', 41401, 'Green Canyon From Above'),
  mixkit('mountain', 'mk-mountain-clouds', 4695, 'Clouds Over the Mountains'),
  mixkit('mountain', 'mk-mountain-range', 4366, 'A Quiet Mountain Range'),
  mixkit('mountain', 'mk-mountain-trees', 41545, 'Over Tree-Covered Mountains'),
  mixkit('mountain', 'mk-mountain-panorama', 5360, 'Green Panorama From Above'),
  mixkit('meadow', 'mk-meadow-pink-flowers', 1186, 'Small Pink Flowers'),
  mixkit('meadow', 'mk-meadow-white-flowers', 1187, 'White Flowers in the Breeze'),
  mixkit('meadow', 'mk-meadow-yellow-tree', 1173, 'Tree With Yellow Flowers'),
  mixkit('meadow', 'mk-meadow-savanna-lake', 5030, 'Lake in the Savanna'),
  mixkit('sky', 'mk-sky-blue-clouds', 2408, 'Clouds and Blue Sky'),
  mixkit('sky', 'mk-sky-milky-way', 4148, 'Milky Way at Night'),
  mixkit('sky', 'mk-sky-seabird', 1926, 'Seabird Over the Water'),
  mixkit('desert', 'mk-desert-dunes', 4149, 'Sahara Dunes'),
  mixkit('desert', 'mk-desert-caravan', 7320, 'Camel Caravan Crossing'),
  mixkit('desert', 'mk-desert-cloudy', 47724, 'Cloudy Desert Day', 2),
  mixkit('desert', 'mk-desert-arid', 52009, 'Over an Arid Land'),
  mixkit('desert', 'mk-desert-night', 46061, 'Night Sky in the Desert', 2),
  mixkit('desert', 'mk-desert-starry', 46119, 'Starry Desert Night'),
  mixkit('desert', 'mk-desert-plateau', 2092, 'Sunny Desert Plateau'),
  mixkit('desert', 'mk-desert-timelapse', 4048, 'Desert Time-Lapse'),
  mixkit('desert', 'mk-desert-flat', 51793, 'Wide Desert From Above'),
  mixkit('snow', 'mk-snow-sunset', 28844, 'Sunset on a Snowy Mountain'),
  mixkit('snow', 'mk-snow-pines', 3352, 'Snow Falling in the Pines'),
  mixkit('snow', 'mk-snow-hills', 3371, 'Snowy Hills and Clouds'),
  mixkit('snow', 'mk-snow-foggy-forest', 35040, 'Snow in a Foggy Forest'),
  mixkit('snow', 'mk-snow-slow', 25106, 'Slow Snow in the Forest'),
  mixkit('snow', 'mk-snow-mist', 3308, 'Mist at a Snowy Mountain'),
  mixkit('snow', 'mk-snow-peaks', 3370, 'Snowy Peaks and Pines'),
  mixkit('snow', 'mk-snow-moon', 3350, 'Moon Over a Snowy Forest'),
  mixkit('snow', 'mk-snow-fog-peaks', 4396, 'Fog on Snowy Peaks'),
  mixkit('snow', 'mk-snow-matterhorn', 4281, 'Matterhorn Landscape'),
];

// Pexels clips fall back to a Mixkit clip of the same kind, and Mixkit clips to Pexels, so a busy or changed
// library never leaves a scene blank.
const firstOf = (list, category) => list.find(item => item.category === category);
export const PRESET_VIDEOS = [
  ...PEXELS_PRESETS.map(item => ({ ...item, provider: 'Pexels', sources: [item.videoUrl, firstOf(MIXKIT_PRESETS, item.category === 'mountain' ? 'sky' : item.category)?.videoUrl].filter(Boolean) })),
  ...MIXKIT_PRESETS.map(item => ({ ...item, sources: [...item.sources, firstOf(PEXELS_PRESETS, ['sky', 'meadow', 'desert', 'snow'].includes(item.category) ? 'mountain' : item.category)?.videoUrl].filter(Boolean) })),
];
export const SCENE_CATEGORIES = [...new Set(PRESET_VIDEOS.map(item => item.category))];

/** Every source to try for a chosen background, in order. Uploads and search results have just their own. */
const searchedSources = new Map();
export function backgroundSources(url) {
  const preset = PRESET_VIDEOS.find(item => item.videoUrl === url || item.sources.includes(url));
  return [...new Set([url, ...(preset?.sources || searchedSources.get(url) || [])])];
}
export const sceneCategory = url => PRESET_VIDEOS.find(item => item.videoUrl === url || item.sources.includes(url))?.category || '';

// ---- Search ----
export const SEARCH_PROVIDERS = [
  { id: 'pexels', name: 'Pexels', keyUrl: 'https://www.pexels.com/api/new/', note: 'Pexels has paused new keys. A key you already have still works.' },
  { id: 'pixabay', name: 'Pixabay', keyUrl: 'https://pixabay.com/api/docs/', note: 'Free key after you sign in, 100 searches a minute.' },
];
// Libraries that need no key: they always join a search.
export const FREE_SEARCH_PROVIDERS = [
  { id: 'nasa', name: 'NASA', note: 'No key needed. Space and Earth footage from NASA\u2019s public library.' },
  { id: 'commons', name: 'Wikimedia Commons', note: 'No key needed. Only public-domain and CC0 clips, which need no credit. WebM files, so only browsers that play WebM search it.', needsWebm: true },
];
/** Whether this browser can play the WebM files Wikimedia Commons serves (iPhones before iOS 17.4 cannot). */
export function playsWebm() {
  try { return typeof document !== 'undefined' && document.createElement('video').canPlayType('video/webm; codecs="vp9"') !== ''; } catch { return false; }
}
// Commons keeps smaller copies of each video next to the original; try 720p, then 480p, then the original.
const commonsCopies = url => {
  const match = /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/(.+\/([^/]+))$/.exec(url);
  if (!match) return [url];
  const [, root, path, name] = match;
  return [`${root}/transcoded/${path}/${name}.720p.vp9.webm`, `${root}/transcoded/${path}/${name}.480p.vp9.webm`, `${root}/transcoded/${path}/${name}.720p.webm`, url];
};
const FREE_LICENCE = /^(public domain|pd|cc0|cc-zero)/i;
const build = import.meta.env || {};
const KEY_PREFIX = 'proease_search_key_';
export function searchKey(provider) {
  try { return localStorage.getItem(KEY_PREFIX + provider) || build[`VITE_${provider.toUpperCase()}_API_KEY`] || ''; } catch { return ''; }
}
export function saveSearchKey(provider, value) {
  try { const key = String(value || '').trim(); if (key) localStorage.setItem(KEY_PREFIX + provider, key); else localStorage.removeItem(KEY_PREFIX + provider); } catch { /* storage unavailable */ }
}
const byCloseness = target => (a, b) => Math.abs(a.width - target) - Math.abs(b.width - target);
async function getJson(url, init, provider) {
  let response;
  try { response = await fetch(url, init); } catch { throw new Error(`${provider} could not be reached.`); }
  if (response.status === 401 || response.status === 403) throw new Error(`${provider} did not accept the key. Check it in Search keys.`);
  if (response.status === 429) throw new Error(`${provider} search limit reached. Try again later.`);
  if (!response.ok) throw new Error(`${provider} search failed (${response.status}).`);
  return response.json();
}
const SEARCHERS = {
  async pexels(query, key, portrait) {
    const data = await getJson(`https://api.pexels.com/videos/search?query=${encodeURIComponent(query)}&orientation=${portrait ? 'portrait' : 'landscape'}&per_page=15`, { headers: { Authorization: key } }, 'Pexels');
    return (data.videos || []).map(video => {
      const files = (video.video_files || []).filter(file => file.file_type === 'video/mp4' && file.link).sort(byCloseness(portrait ? 1080 : 1920));
      return files.length && { id: `pexels-${video.id}`, provider: 'Pexels', title: video.user?.name ? `By ${video.user.name}` : `Pexels ${video.id}`, thumb: video.image, sources: files.slice(0, 3).map(file => file.link) };
    }).filter(Boolean);
  },
  async pixabay(query, key) {
    const data = await getJson(`https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}&per_page=15&safesearch=true`, {}, 'Pixabay');
    return (data.hits || []).map(hit => {
      const videos = hit.videos || {}, sources = ['large', 'medium', 'small'].map(size => videos[size]?.url).filter(Boolean);
      const thumb = videos.medium?.thumbnail || videos.large?.thumbnail;
      return sources.length && { id: `pixabay-${hit.id}`, provider: 'Pixabay', title: hit.tags ? hit.tags.split(',')[0] : `Pixabay ${hit.id}`, thumb, sources };
    }).filter(Boolean);
  },
  // Wikimedia Commons: searched for video files, keeping only public-domain and CC0 clips.
  async commons(query) {
    const params = new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: '6', gsrsearch: `filetype:video ${query}`, gsrlimit: '40', prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: '480', iiextmetadatafilter: 'LicenseShortName|ObjectName' });
    const data = await getJson(`https://commons.wikimedia.org/w/api.php?${params}`, {}, 'Wikimedia Commons');
    return Object.values(data.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0)).map(page => {
      const info = page.imageinfo?.[0], licence = info?.extmetadata?.LicenseShortName?.value || '';
      if (!info?.url || !/video\/webm/.test(info.mime || '') || !FREE_LICENCE.test(licence.trim())) return null;
      const title = info.extmetadata?.ObjectName?.value || String(page.title || '').replace(/^File:/, '').replace(/\.[^.]+$/, '');
      return { id: `commons-${page.pageid}`, provider: 'Wikimedia Commons', title, thumb: info.thumburl || '', sources: commonsCopies(info.url) };
    }).filter(Boolean).slice(0, 15);
  },
  // NASA's media is generally free to use; it must not suggest NASA endorses the video.
  async nasa(query) {
    const data = await getJson(`https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=video`, {}, 'NASA');
    return (data.collection?.items || []).slice(0, 15).map(item => {
      const info = item.data?.[0], id = info?.nasa_id;
      if (!id) return null;
      const base = `https://images-assets.nasa.gov/video/${encodeURIComponent(id)}/${encodeURIComponent(id)}`;
      const thumb = (item.links || []).find(link => link.render === 'image' || /\.(jpe?g|png)$/i.test(link.href || ''))?.href || '';
      return { id: `nasa-${id}`, provider: 'NASA', title: info.title || 'NASA clip', thumb, sources: [`${base}~medium.mp4`, `${base}~small.mp4`, `${base}~orig.mp4`] };
    }).filter(Boolean);
  },
};
/** Searches every library that has a key. One library failing still returns the others' results. */
export async function searchBackgrounds(query, { portrait = false, webm = playsWebm(), providers = [...SEARCH_PROVIDERS, ...FREE_SEARCH_PROVIDERS.filter(item => webm || !item.needsWebm)].map(item => item.id) } = {}) {
  const free = new Set(FREE_SEARCH_PROVIDERS.map(item => item.id));
  const active = providers.filter(id => free.has(id) || searchKey(id)), missingKeys = providers.filter(id => !free.has(id) && !searchKey(id));
  if (!active.length) return { results: [], errors: [], missingKeys };
  const settled = await Promise.allSettled(active.map(id => SEARCHERS[id](query, free.has(id) ? '' : searchKey(id), portrait)));
  const results = [], errors = [];
  settled.forEach((outcome, index) => { if (outcome.status === 'fulfilled') results.push(...outcome.value); else errors.push(outcome.reason?.message || `${active[index]} search failed.`); });
  // Interleave libraries so the first row shows a mix.
  const groups = active.map(id => results.filter(item => item.id.startsWith(id + '-')));
  const mixed = []; for (let row = 0; groups.some(group => group[row]); row++) for (const group of groups) if (group[row]) mixed.push(group[row]);
  // A search result keeps its other file sizes as backups.
  mixed.forEach(item => searchedSources.set(item.sources[0], item.sources));
  return { results: mixed, errors, missingKeys };
}
