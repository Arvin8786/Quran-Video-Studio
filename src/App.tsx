/** Quran Studio's application entry point: the sign-up screens (when Firebase is set up), then the studio. */
import AccountGate from './AccountGate.jsx';
import Studio from './Studio.jsx';
export default function App() { return <AccountGate><Studio /></AccountGate>; }
