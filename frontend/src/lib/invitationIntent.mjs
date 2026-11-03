// Keep invitation credentials only in this page's memory across auth route remounts.
const intents = new WeakMap();
export function captureInvitationIntent(browser = window) {
  const params = new URLSearchParams(browser.location.hash.slice(1));
  if (params.has('invitation')) {
    const token = params.get('invitation');
    if (/^[A-Za-z0-9_-]{43}$/.test(token || '')) intents.set(browser, token);
    else intents.delete(browser);
    params.delete('invitation');
    browser.history.replaceState(browser.history.state, '', browser.location.pathname + browser.location.search + (params.size ? '#' + params : ''));
  }
  return intents.get(browser) || '';
}
export function clearInvitationIntent(browser = window) { intents.delete(browser); }
