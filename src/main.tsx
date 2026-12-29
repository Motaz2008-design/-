import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Aggressive auto-update so phones & installed PWAs always load the newest deployed version
const hadController = typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller);
let reloadedForSW = false;

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloadedForSW) {
      reloadedForSW = true;
      window.location.reload();
    }
  });
}

registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;
    // Check immediately and every 30s + when user returns to app
    registration.update().catch(() => {});
    window.setInterval(() => {
      registration.update().catch(() => {});
    }, 30_000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        registration.update().catch(() => {});
      }
    });
  },
});

createRoot(document.getElementById('root')!).render(<App />);
