(() => {
  const loading = document.getElementById('siteLoading');
  if (!loading) return;
  if (!document.documentElement.classList.contains('showSiteLoading')) {
    loading.hidden = true;
    return;
  }

  const started = performance.now();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let scheduled = false;

  function finishLoading() {
    if (scheduled) return;
    scheduled = true;
    const minimum = reduceMotion.matches ? 0 : 1350;
    const remaining = Math.max(0, minimum - (performance.now() - started));
    setTimeout(() => {
      try { sessionStorage.setItem('the-portal-loading-seen', '1'); }
      catch { /* Keep the page usable when storage is blocked. */ }
      loading.classList.add('isLeaving');
      loading.setAttribute('aria-hidden', 'true');
      setTimeout(() => { loading.hidden = true; }, reduceMotion.matches ? 0 : 500);
    }, remaining);
  }

  if (document.readyState === 'complete') finishLoading();
  else addEventListener('load', finishLoading, { once: true });
  setTimeout(finishLoading, 8000);
})();
