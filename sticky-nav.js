const sectionLinks = [...document.querySelectorAll('.stickyLinks a[data-nav-section]')];

function syncSelectedSection() {
  const selected = sectionLinks.find(link => link.hash === location.hash) || sectionLinks[0];
  sectionLinks.forEach(link => {
    if (link === selected) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}

if (sectionLinks.length) {
  addEventListener('hashchange', syncSelectedSection);
  syncSelectedSection();
}
