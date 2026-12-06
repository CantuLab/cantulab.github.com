// Home page methods timeline: select a year to show its details (ARIA tabs).
(function () {
  var root = document.querySelector('[data-tl]');
  if (!root) return;
  var scroller = root.querySelector('.tl-scroll');
  var track = root.querySelector('.tl-track');
  var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
  var panels = Array.prototype.slice.call(root.querySelectorAll('[role="tabpanel"]'));
  var smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function select(i, focus) {
    tabs.forEach(function (tab, j) {
      tab.setAttribute('aria-selected', j === i ? 'true' : 'false');
      tab.tabIndex = j === i ? 0 : -1;
      tab.classList.toggle('is-past', j < i);
      panels[j].hidden = j !== i;
    });
    track.style.setProperty('--k', i);
    if (focus) tabs[i].focus({ preventScroll: true });
    // On narrow screens the track scrolls sideways: center the selected year.
    var left = tabs[i].offsetLeft - (scroller.clientWidth - tabs[i].offsetWidth) / 2;
    scroller.scrollTo({ left: Math.max(0, left), behavior: smooth ? 'smooth' : 'auto' });
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { select(i, false); });
    tab.addEventListener('keydown', function (e) {
      var next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      select((next + tabs.length) % tabs.length, true);
    });
  });
  root.classList.add('tl-ready');
  select(0, false);
})();
