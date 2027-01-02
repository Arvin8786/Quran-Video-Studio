import './no-right-click.js';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
// The Arabic font ships with the app (SIL Open Font License), so Quran text never depends on another website.
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
// Tamil letters for the Tamil meaning, also bundled (SIL Open Font License).
import '@fontsource/noto-sans-tamil/500.css';
import '@fontsource/noto-sans-tamil/600.css';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
