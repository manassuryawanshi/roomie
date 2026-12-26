import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// Computers get the website, with the demo (#app) running inside its phone. Phones get the demo itself.
// Their styles use the same names, so only one of the two is ever loaded.
const computer = window.matchMedia('(min-width: 900px) and (min-height: 560px)');
const framed = window.location.hash === '#app';
const site = computer.matches && !framed;
if (framed) {
  // The page around the phone can't see the cursor in here, so tell it where to look
  window.addEventListener('pointermove', (e) =>
    window.parent.postMessage({ roomieLook: [e.clientX / window.innerWidth, e.clientY / window.innerHeight] }, '*')
  );
} else computer.addEventListener('change', () => window.location.reload());

const show = ({ default: Page }) => createRoot(document.getElementById('root')).render(<StrictMode><Page framed={framed} /></StrictMode>);
// Two statements on purpose: Vite loads the wrong styles for `a ? import(x) : import(y)`
if (site) import('./site/Site.jsx').then(show);
else import('./Try.jsx').then(show);

// Phones that saved an older ROOMIE get this one through the service worker
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
