// Publications page: filter by topic, search, and show or hide preprints.
// The three most recent years show first; a button opens the earlier years.
(function () {
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-topic]'));
  var search = document.getElementById('pub-search');
  var preprints = document.getElementById('pub-preprints');
  var count = document.getElementById('pub-count');
  var empty = document.getElementById('pub-empty');
  var olderButton = document.getElementById('pub-older');
  var items = Array.prototype.slice.call(document.querySelectorAll('.pub'));
  var years = Array.prototype.slice.call(document.querySelectorAll('.pub-year'));
  var topic = 'all';
  var showOlder = false;

  // Search ignores case and accents, so "cantu" finds "Cantù" and "garcia" finds "García"
  function fold(text) {
    return (text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }
  var searchText = items.map(function (li) { return fold(li.getAttribute('data-search')); });

  function apply() {
    var q = fold(search.value.trim());
    var showPre = preprints.checked;
    items.forEach(function (li, i) {
      var topics = (li.getAttribute('data-topics') || '').split(' ');
      var ok = (topic === 'all' || topics.indexOf(topic) !== -1) &&
        (showPre || li.getAttribute('data-preprint') !== 'true') &&
        (!q || searchText[i].indexOf(q) !== -1);
      li.hidden = !ok;
    });

    // If nothing in the recent years matches (e.g. Books), show the earlier years too
    var recentMatches = years.some(function (s) {
      return !s.hasAttribute('data-older') && s.querySelector('.pub:not([hidden])');
    });
    var openOlder = showOlder || !recentMatches;

    var shown = 0;
    var olderCount = 0;
    var olderYears = [];
    years.forEach(function (section) {
      var matches = section.querySelectorAll('.pub:not([hidden])').length;
      if (section.hasAttribute('data-older') && !openOlder) {
        section.hidden = true;
        olderCount += matches;
        var y = section.getAttribute('data-year');
        if (matches && /^\d{4}$/.test(y)) olderYears.push(y);
      } else {
        section.hidden = matches === 0;
        shown += matches;
      }
    });

    // Total counts every year, including the earlier years still closed
    count.textContent = shown + (shown === 1 ? ' publication' : ' publications') + ' shown (' + (shown + olderCount) + ' total)';
    empty.hidden = shown !== 0;

    olderButton.hidden = olderCount === 0;
    if (olderCount) {
      var range = olderYears.length > 1 ? olderYears[olderYears.length - 1] + '–' + olderYears[0] : (olderYears[0] || '');
      olderButton.textContent = 'Show ' + olderCount + ' earlier ' +
        (olderCount === 1 ? 'publication' : 'publications') + (range ? ' (' + range + ')' : '');
    }
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      topic = chip.getAttribute('data-topic');
      chips.forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
      apply();
    });
  });
  search.addEventListener('input', apply);
  preprints.addEventListener('change', apply);
  olderButton.addEventListener('click', function () {
    showOlder = true;
    apply();
    // Move focus to the first year that just opened, where the button was
    var first = years.filter(function (s) { return s.hasAttribute('data-older') && !s.hidden; })[0];
    if (first) {
      var heading = first.querySelector('h2');
      heading.setAttribute('tabindex', '-1');
      heading.focus();
    }
  });
  apply();
})();
