import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles.css';
import './campus.css';
const demo = import.meta.env.DEV && import.meta.env.MODE === 'demo';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {demo && (
      <aside className="demo-banner" aria-label="Демо горим">
        <strong>Демо горим</strong>
        <span>Туршилтын өгөгдөл</span>
        <a href="/__demo/inbox">Демо и-мэйл</a>
      </aside>
    )}
    <App />
  </StrictMode>,
);
