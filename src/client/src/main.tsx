import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.js';
import './index.css';

const rootEl = document.getElementById('root');
if (rootEl) {
  ReactDOM.createRoot(rootEl).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

// Register PWA service worker safely outside of test environments
if (typeof window !== 'undefined' && 'serviceWorker' in navigator && !navigator.userAgent.includes('jsdom')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignored in dev / unsupported environments
    });
  });
}

