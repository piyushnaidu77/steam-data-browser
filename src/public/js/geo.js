(function () {
  const btn = document.getElementById('geoBtn');
  const panel = document.getElementById('geoPanel');
  if (!btn || !panel) return;

  btn.addEventListener('click', () => {
    panel.classList.toggle('open');
    panel.setAttribute('aria-hidden', panel.classList.contains('open') ? 'false' : 'true');
  });

  // close when clicking outside
  document.addEventListener('click', (e) => {
    if (!panel.classList.contains('open')) return;
    const inside = panel.contains(e.target) || btn.contains(e.target);
    if (!inside) panel.classList.remove('open');
  });
})();
