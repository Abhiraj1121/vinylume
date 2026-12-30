import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import Island from './Island.jsx';
import './style.css';
if (new URLSearchParams(location.search).get('mica')) document.documentElement.classList.add('mica');
const island = new URLSearchParams(location.search).get('island');
if (island) document.documentElement.classList.add('is-island');
// The island takes no files, and must not be replaced by one dropped on it
if (island) for (const n of ['dragover', 'drop']) window.addEventListener(n, (e) => e.preventDefault());
createRoot(document.getElementById('root')).render(island ? <Island /> : <App />);
