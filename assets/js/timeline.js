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

  // The line under the dots. While playing it runs at a steady speed and the
  // year changes when its tip is halfway between two dots, so the year shown is
  // always the dot the line is passing. When stopped it settles on the selected
  // dot. The rail is placed from the dots' measured positions and the fill is
  // scaled directly, so the line lands exactly on the dots in every browser.
  var rail = track.querySelector('.tl-rail');
  var fill = track.querySelector('.tl-fill');
  var dots = tabs.map(function (tab) { return tab.querySelector('.tl-dot'); });
  function dotCenter(k) { return dots[k].offsetLeft + dots[k].offsetWidth / 2; }
  function measure() {
    rail.style.left = dotCenter(0) + 'px';
    rail.style.right = 'auto';
    rail.style.width = (dotCenter(dots.length - 1) - dotCenter(0)) + 'px';
  }
  function position(x) { // x = dot index, may be fractional
    var a = Math.floor(x);
    var b = Math.min(a + 1, dots.length - 1);
    return dotCenter(a) + (dotCenter(b) - dotCenter(a)) * (x - a);
  }
  // run: { ms, delay } to move at a steady speed; omit to settle on the dot.
  var settled = true; // the line is resting on the selected dot
  function setLine(x, run) {
    var full = dotCenter(dots.length - 1) - dotCenter(0);
    var ratio = full > 0 ? (position(x) - dotCenter(0)) / full : 0;
    fill.style.transition = run ? 'transform ' + run.ms + 'ms linear ' + (run.delay || 0) + 'ms' : '';
    fill.style.transform = 'scaleX(' + ratio + ')';
    settled = !run;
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
    if (focus) tabs[i].focus({ preventScroll: true });
    center(i);
  }

  function playing() {
    return !stopped && !pointerIn && !focusIn && onScreen && !document.hidden;
  }

  function schedule() {
    clearTimeout(timer);
    root.classList.toggle('is-playing', playing());
    if (!playing()) {
      setLine(current, false); // settle on the selected dot
      return;
    }
    // While a year is shown the line runs on to halfway towards the next dot,
    // always at one dot spacing per STEP_MS. When it starts from rest on the
    // dot (first year, or after a pause) it waits half a step, then runs; on
    // the last year it reaches the end dot halfway through and waits there.
    var last = tabs.length - 1;
    if (settled) {
      setLine(Math.min(current + 0.5, last), { ms: STEP_MS / 2, delay: STEP_MS / 2 });
    } else if (current === last) {
      setLine(last, { ms: STEP_MS / 2 });
    } else {
      setLine(current + 0.5, { ms: STEP_MS });
    }
    timer = setTimeout(advance, STEP_MS);
  }

  function advance() {
    var next = (current + 1) % tabs.length;
    if (next === 0) {
      // Back to the start: reset the line without running it backwards.
      fill.style.transition = 'none';
      fill.style.transform = 'scaleX(0)';
      void fill.offsetWidth;
      settled = true;
    }
    show(next, false);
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
  window.addEventListener('resize', function () { measure(); schedule(); });
  root.classList.add('tl-ready');
  button.hidden = false;
  show(0, false);
  setStopped(stopped);
})();
