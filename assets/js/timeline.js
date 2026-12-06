// Home page methods timeline (ARIA tabs) that plays on its own.
// - Every STEP_MS the next year is shown: the big year counts up, the drawing
//   draws itself and the text slides in (CSS animations in site.css), while the
//   line on the track runs on to the next dot.
// - Pointing at a year selects it; the timeline waits while the pointer or the
//   keyboard focus is on it, and plays on when they leave.
// - Clicking, tapping or using the keyboard on a year stops it; the Play/Pause
//   button starts and stops it.
// - It plays only while on screen, and does not start by itself for visitors
//   whose device asks for reduced motion.
(function () {
  var STEP_MS = 3000;
  var HOVER_MS = 120; // the pointer must rest this long on a year to select it
  var COUNT_MS = 600; // the big year counts from the previous year to the new one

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

  function setLine(k, running) {
    track.classList.toggle('is-running', running);
    track.style.setProperty('--k', k);
  }

  function center(i) {
    if (scroller.scrollWidth <= scroller.clientWidth) return;
    var left = tabs[i].offsetLeft - (scroller.clientWidth - tabs[i].offsetWidth) / 2;
    scroller.scrollTo({ left: Math.max(0, left), behavior: reduced ? 'auto' : 'smooth' });
  }

  function countYear(el, from) {
    var to = parseInt(el.getAttribute('data-year'), 10);
    if (reduced || isNaN(from) || isNaN(to) || from === to) { el.textContent = el.getAttribute('data-year'); return; }
    var start = null;
    function frame(t) {
      if (start === null) start = t;
      var p = Math.min(1, (t - start) / COUNT_MS);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = p < 1 ? String(Math.round(from + (to - from) * eased)) : el.getAttribute('data-year');
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function show(i, focus) {
    var fromYear = parseInt(panels[current].querySelector('.tl-bigyear').getAttribute('data-year'), 10);
    if (i !== current) countYear(panels[i].querySelector('.tl-bigyear'), fromYear);
    current = i;
    tabs.forEach(function (tab, j) {
      tab.setAttribute('aria-selected', j === i ? 'true' : 'false');
      tab.tabIndex = j === i ? 0 : -1;
      tab.classList.toggle('is-past', j < i);
      panels[j].classList.toggle('is-on', j === i);
    });
    setLine(i, false);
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
      setLine(current, false);
      return;
    }
    if (current < tabs.length - 1) {
      // Let the line run to the next dot while this year is shown.
      requestAnimationFrame(function () { setLine(current + 1, true); });
    }
    timer = setTimeout(advance, STEP_MS);
  }

  function advance() {
    var next = (current + 1) % tabs.length;
    if (next === 0) {
      // Back to the start without running the line backwards.
      track.classList.add('no-anim');
      show(0, false);
      void track.offsetWidth;
      track.classList.remove('no-anim');
    } else {
      show(next, false);
    }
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

  track.style.setProperty('--step-ms', STEP_MS + 'ms');
  root.classList.add('tl-ready');
  button.hidden = false;
  show(0, false);
  setStopped(stopped);
})();
