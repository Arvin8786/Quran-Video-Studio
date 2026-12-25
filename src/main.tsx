import './no-right-click.js';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
// The Arabic font ships with the app (SIL Open Font License), so Quran text never depends on another website.
import '@fontsource/amiri/400.css';
import '@fontsource/amiri/700.css';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
