// Home page methods timeline (ARIA tabs) that plays on its own.
// - Every STEP_MS the next year fades in (CSS in site.css) and, at the same
//   moment, the line on the track moves on to its dot.
// - Pointing at a year selects it; the timeline waits while the pointer or the
//   keyboard focus is on it, and plays on when they leave.
// - Clicking, tapping or using the keyboard on a year stops it; the Play/Pause
//   button starts and stops it.
// - It plays only while on screen, and does not start by itself for visitors
//   whose device asks for reduced motion.
(function () {
  var STEP_MS = 3000;
  var HOVER_MS = 120; // the pointer must rest this long on a year to select it

  var root = document.querySelector('[data-tl]');
  if (!root) return;
  var scroller = root.querySelector('.tl-scroll');
  var track = root.querySelector('.tl-track');
  var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
  var panels = Array.prototype.slice.call(root.querySelectorAll('[role="tabpanel"]'));
  var button = document.querySelector('.tl-play');
  var buttonText = button.querySelector('.tl-play-text');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var current = 0;
  var stopped = reduced; // stopped by the visitor, or never started (reduced motion)
  var pointerIn = false;
  var focusIn = false;
  var onScreen = !('IntersectionObserver' in window);
  var timer = null;
  var hoverTimer = null;

  // The line under the dots reaches the selected year's dot. Its position is
  // measured from the dots in pixels, so it lands exactly on them in every browser.
  var dots = tabs.map(function (tab) { return tab.querySelector('.tl-dot'); });
  function dotCenter(k) { return dots[k].offsetLeft + dots[k].offsetWidth / 2; }
  function measure() {
    track.style.setProperty('--tl-left', dotCenter(0) + 'px');
    track.style.setProperty('--tl-full', (dotCenter(dots.length - 1) - dotCenter(0)) + 'px');
  }
  function setLine(k) {
    var full = dotCenter(dots.length - 1) - dotCenter(0);
    track.style.setProperty('--k', k);
    track.style.setProperty('--tl-ratio', full > 0 ? (dotCenter(k) - dotCenter(0)) / full : 0);
  }

  function center(i) {
    if (scroller.scrollWidth <= scroller.clientWidth) return;
    var left = tabs[i].offsetLeft - (scroller.clientWidth - tabs[i].offsetWidth) / 2;
    scroller.scrollTo({ left: Math.max(0, left), behavior: reduced ? 'auto' : 'smooth' });
  }

  function show(i, focus) {
    current = i;
    tabs.forEach(function (tab, j) {
      tab.setAttribute('aria-selected', j === i ? 'true' : 'false');
      tab.tabIndex = j === i ? 0 : -1;
      tab.classList.toggle('is-past', j < i);
      panels[j].classList.toggle('is-on', j === i);
    });
    setLine(i);
    if (focus) tabs[i].focus({ preventScroll: true });
    center(i);
  }

  function playing() {
    return !stopped && !pointerIn && !focusIn && onScreen && !document.hidden;
  }

  function schedule() {
    clearTimeout(timer);
    root.classList.toggle('is-playing', playing());
    if (!playing()) return;
    timer = setTimeout(advance, STEP_MS);
  }

  function advance() {
    show((current + 1) % tabs.length, false);
    schedule();
  }

  function setStopped(value) {
    stopped = value;
    button.classList.toggle('is-stopped', stopped);
    buttonText.textContent = stopped ? 'Play' : 'Pause';
    button.setAttribute('aria-label', stopped ? 'Play the timeline' : 'Pause the timeline');
    schedule();
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () {
      show(i, false);
      setStopped(true);
    });
    tab.addEventListener('keydown', function (e) {
      var next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      show((next + tabs.length) % tabs.length, true);
      setStopped(true);
    });
    tab.addEventListener('mouseenter', function () {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(function () { show(i, false); }, HOVER_MS);
    });
    tab.addEventListener('mouseleave', function () { clearTimeout(hoverTimer); });
  });

  root.addEventListener('mouseenter', function () { pointerIn = true; schedule(); });
  root.addEventListener('mouseleave', function () {
    pointerIn = false;
    clearTimeout(hoverTimer);
    schedule();
  });
  root.addEventListener('focusin', function () { focusIn = true; schedule(); });
  root.addEventListener('focusout', function (e) {
    if (!root.contains(e.relatedTarget)) { focusIn = false; schedule(); }
  });
  // A touch on the track (e.g. swiping it sideways) hands control to the visitor.
  scroller.addEventListener('touchstart', function () { if (!stopped) setStopped(true); }, { passive: true });

  button.addEventListener('click', function () { setStopped(!stopped); });

  if (!onScreen) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      schedule();
    }, { threshold: 0.4 }).observe(root);
  }
  document.addEventListener('visibilitychange', schedule);

  measure();
  window.addEventListener('resize', function () { measure(); setLine(current); });
  root.classList.add('tl-ready');
  button.hidden = false;
  show(0, false);
  setStopped(stopped);
})();
