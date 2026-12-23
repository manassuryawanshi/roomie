import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import Site from './site/Site.jsx';

// Computers get the website, with the app (#app) running inside its phone. Phones get the app itself.
const computer = window.matchMedia('(min-width: 900px) and (min-height: 560px)');
const inPhone = window.location.hash === '#app';
if (inPhone) {
  document.documentElement.classList.add('in-phone');
  // The page around the phone can't see the cursor in here, so tell it where to look
  window.addEventListener('pointermove', (e) =>
    window.parent.postMessage({ roomieLook: [e.clientX / window.innerWidth, e.clientY / window.innerHeight] }, '*')
  );
}

function Root() {
  const [isComputer, setIsComputer] = useState(computer.matches);
  useEffect(() => {
    const update = () => setIsComputer(computer.matches);
    computer.addEventListener('change', update);
    return () => computer.removeEventListener('change', update);
  }, []);
  return isComputer && !inPhone ? <Site /> : <App />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>
);

// Register PWA Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        console.log('ROOMIE PWA ServiceWorker registered with scope:', reg.scope);
      })
      .catch((err) => {
        console.log('ROOMIE ServiceWorker registration failed:', err);
      });
  });
}
