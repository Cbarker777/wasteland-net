/** True when opened from the Home Screen icon rather than in a browser tab. */
export const isInstalled = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

/** Saves the app for offline use. Needs HTTPS (or localhost); elsewhere the app works online as usual. */
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js').catch((e: unknown) => console.warn('Offline support unavailable:', e))
  })
  // Ask the browser not to clear the save when storage runs low.
  if (isInstalled()) void navigator.storage?.persist?.().catch(() => {})
}
