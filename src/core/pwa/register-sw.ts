export function registerServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

  const register = () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Registration failed — not critical, the app still works without it.
    });
  };
  // The provider can mount after `load` has already fired (client-side navigation, late
  // hydration); waiting for the event then would never register the worker.
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
