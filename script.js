(function () {
  // active nav link via IntersectionObserver
  var sections = Array.prototype.slice.call(document.querySelectorAll('section.section'));
  var links = Array.prototype.slice.call(document.querySelectorAll('#navlinks a'));
  var byId = {};
  links.forEach(function (a) {byId[a.getAttribute('data-sec')] = a;});

  var currentActiveId = null;
  function setActive(id) {
    if (id === currentActiveId) return; // avoid redundant work on every scroll tick
    currentActiveId = id;
    links.forEach(function (a) {a.classList.remove('active');});
    if (byId[id]) {
      byId[id].classList.add('active');
      // center the item by moving only the menu bar: scrollIntoView() would
      // cancel the page's smooth scroll that a menu click just started
      var nav = byId[id].parentElement;
      var navBox = nav.getBoundingClientRect();
      var linkBox = byId[id].getBoundingClientRect();
      nav.scrollLeft += (linkBox.left + linkBox.width / 2) - (navBox.left + navBox.width / 2);
    }
  }

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setActive(entry.target.id);
      });
    }, {rootMargin: '-40% 0px -55% 0px', threshold: 0});
    sections.forEach(function (s) {io.observe(s);});
  }

  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // animated number count-up for stat tiles (e.g. "36.600", "+14K", "122")
  function animateCount(el) {
    var text = el.textContent.trim();
    var m = text.match(/^(\D*)([\d][\d.,]*)(\D*)$/);
    if (!m) return;
    var prefix = m[1], numStr = m[2], suffix = m[3];
    var hasComma = numStr.indexOf(',') !== -1;
    var target = parseFloat(numStr.replace(/\./g, '').replace(',', '.'));
    if (!isFinite(target) || reducedMotion) return; // text already shows the final value
    var duration = 1100, start = null;
    function step(ts) {
      if (!start) start = ts;
      var progress = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      var current = target * eased;
      var display = hasComma
        ? current.toFixed(1).replace('.', ',')
        : Math.round(current).toLocaleString('pt-BR');
      el.textContent = prefix + display + suffix;
      if (progress < 1) requestAnimationFrame(step);
      else el.textContent = text; // snap to the exact original formatting
    }
    requestAnimationFrame(step);
  }

  // reveal on scroll
  var revealEls = Array.prototype.slice.call(document.querySelectorAll('.card, .barchart, .pending-card, .pullquote, .eixo-card, .stat-tile, .photo-card'));
  revealEls.forEach(function (el) {el.classList.add('reveal');});
  if ('IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          var el = entry.target;
          el.classList.add('in');
          if (el.classList.contains('stat-tile')) {
            var val = el.querySelector('.stat-value');
            if (val) animateCount(val);
          }
          if (el.classList.contains('barchart')) {
            var fills = el.querySelectorAll('.bar-fill[data-w]');
            fills.forEach(function (f) {
              // next frame, so the 0% starting width has already painted and the transition runs
              requestAnimationFrame(function () {f.style.width = f.getAttribute('data-w') + '%';});
            });
          }
          obs.unobserve(el);
          // drop the entrance classes once done, so their stagger delay doesn't postpone hover
          setTimeout(function () {el.classList.remove('reveal', 'in');}, 600);
        }
      });
    }, {threshold: 0.08});
    revealEls.forEach(function (el) {ro.observe(el);});
  } else {
    revealEls.forEach(function (el) {el.classList.add('in');});
    document.querySelectorAll('.bar-fill[data-w]').forEach(function (f) {f.style.width = f.getAttribute('data-w') + '%';});
  }

  // back to top
  var btn = document.getElementById('back-to-top');
  window.addEventListener('scroll', function () {
    if (window.scrollY > 600) btn.classList.add('show'); else btn.classList.remove('show');
  }, {passive: true});
  btn.addEventListener('click', function () {
    window.scrollTo({top: 0, behavior: 'smooth'});
  });
})();

// video carousel
(function () {
  var carousel = document.querySelector('.video-carousel');
  if (!carousel) return;
  var track = carousel.querySelector('.video-track');
  var frames = track.querySelectorAll('.video-iframe');
  var count = carousel.querySelector('.video-count');
  var current = 0;

  // where the buttons are heading; "current" lags behind while the scroll animates
  var target = 0;
  var settle;

  function goTo(i) {
    var n = (i + frames.length) % frames.length;
    // wrapping around jumps straight there, so the videos in between aren't reloaded
    var wrap = Math.abs(n - target) > 1;
    target = n;
    track.scrollTo({left: n * track.clientWidth, behavior: wrap ? 'instant' : 'smooth'});
  }

  carousel.querySelector('.video-prev').addEventListener('click', function () {goTo(target - 1);});
  carousel.querySelector('.video-next').addEventListener('click', function () {goTo(target + 1);});

  // keeps counter in sync with buttons and swipe; Drive's player can't be paused from outside,
  // so the frame that left the view is reloaded to stop its playback
  track.addEventListener('scroll', function () {
    var i = Math.round(track.scrollLeft / track.clientWidth);
    // after a swipe, the buttons continue from wherever the scroll stopped
    clearTimeout(settle);
    settle = setTimeout(function () {target = Math.round(track.scrollLeft / track.clientWidth);}, 150);
    if (i === current) return;
    var left = frames[current];
    left.loading = 'eager'; // a lazy frame could postpone the reload and keep playing
    left.src = left.src;
    current = i;
    count.textContent = (i + 1) + ' / ' + frames.length;
  }, {passive: true});
})();
