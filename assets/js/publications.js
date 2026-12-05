// Publications page: filter by topic, search, and show or hide preprints.
(function () {
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip[data-topic]'));
  var search = document.getElementById('pub-search');
  var preprints = document.getElementById('pub-preprints');
  var count = document.getElementById('pub-count');
  var empty = document.getElementById('pub-empty');
  var items = Array.prototype.slice.call(document.querySelectorAll('.pub'));
  var years = Array.prototype.slice.call(document.querySelectorAll('.pub-year'));
  var topic = 'all';

  function apply() {
    var q = (search.value || '').trim().toLowerCase();
    var showPre = preprints.checked;
    var shown = 0;
    items.forEach(function (li) {
      var topics = (li.getAttribute('data-topics') || '').split(' ');
      var ok = (topic === 'all' || topics.indexOf(topic) !== -1) &&
        (showPre || li.getAttribute('data-preprint') !== 'true') &&
        (!q || (li.getAttribute('data-search') || '').indexOf(q) !== -1);
      li.hidden = !ok;
      if (ok) shown += 1;
    });
    years.forEach(function (section) {
      section.hidden = !section.querySelector('.pub:not([hidden])');
    });
    empty.hidden = shown !== 0;
    count.textContent = shown + (shown === 1 ? ' publication' : ' publications') + ' shown';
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
  apply();
})();
