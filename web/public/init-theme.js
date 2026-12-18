(function () {
  try {
    var stored = localStorage.getItem('elite-theme');
    if (stored !== 'light' && stored !== 'dark' && stored !== 'system') stored = null;
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var dark = stored === 'dark' || ((stored === 'system' || stored === null) && prefersDark);
    var resolved = dark ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.classList.toggle('dark', resolved === 'dark');
  } catch (e) {
    document.documentElement.setAttribute('data-theme', 'light');
  }

  // Fire a non-blocking health check to wake up sleeping backend on Render while JS bundle downloads
  try {
    var isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    var currentScript = document.currentScript;
    var rawApi = (currentScript && currentScript.getAttribute('data-api-base')) || '';
    var hasConfiguredApi = Boolean(rawApi && rawApi.indexOf('%') === -1);
    var apiOrigin = hasConfiguredApi
      ? rawApi.replace(/\/api\/?$/, '')
      : !isLocalHost
        ? 'https://self-repo.onrender.com'
        : '';
    if (apiOrigin && (!isLocalHost || hasConfiguredApi)) {
      fetch(apiOrigin + '/health', { mode: 'no-cors' }).catch(function () {});
    }
  } catch (e) {}
})();
