/* AMBIs HP接客チャット 動き（基本は触らない。中身は chat-data.js） */
(function () {
  var D = window.AMBIS_CHAT; if (!D) return;
  var MARK = window.AMBIS_CHAT_MARK || 'chat-mark.png';
  var page = window.AMBIS_CHAT_PAGE || (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
  var root = document.createElement('div'); root.className = 'ac-root'; document.body.appendChild(root);

  function ga(name, p) { try { if (typeof gtag === 'function') gtag('event', name, Object.assign({ page: page }, p || {})); } catch (e) {} }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function num(sel, fb) { var el = document.querySelector(sel); var n = el && parseInt(el.textContent, 10); return isNaN(n) ? fb : n; }
  function fill(t) {
    return t.replace('{FEE_LEFT}', num('#heroRemaining', D.feeLeft)).replace('{GI_LEFT}', num('.giRemaining', D.giLeft));
  }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function season() {
    var n = new Date(), md = ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2);
    return (D.seasonalIcons || []).filter(function (s) {
      return s.start <= s.end ? (md >= s.start && md <= s.end) : (md >= s.start || md <= s.end);
    })[0];
  }
  var SEASON = season();
  function markHTML() {
    if (SEASON) return '<span class="ac-mark ac-season"><img src="' + SEASON.image + '" alt="AMBIs（' + SEASON.name + '）"></span>';
    return '<span class="ac-mark"><img src="' + MARK + '" alt="AMBIs"></span>';
  }

  /* ---- ボタン ---- */
  var launch = h('button', 'ac-launch', markHTML() + '<span>' + D.buttonLabel + '</span>');
  launch.type = 'button'; launch.setAttribute('aria-label', D.buttonLabel);
  launch.onclick = function () { open(); };
  root.appendChild(launch);

  /* LINEのバー（スマホ）が出ているときだけ、ボタンをその上に上げる */
  function syncOffset() {
    var bar = document.getElementById('line-sticky-bar'), off = 0;
    if (bar && bar.classList.contains('show') && !bar.classList.contains('closed') && getComputedStyle(bar).display !== 'none') off = bar.offsetHeight;
    root.style.setProperty('--ac-offset', off + 'px');
  }
  syncOffset();
  window.addEventListener('scroll', syncOffset, { passive: true });
  window.addEventListener('resize', syncOffset);
  (function () { var bar = document.getElementById('line-sticky-bar');
    if (bar && 'MutationObserver' in window) new MutationObserver(syncOffset).observe(bar, { attributes: true }); })();

  var bubble = null, panel = null, dim = null, log = null, topicNow = '';

  /* ---- 声かけ ---- */
  var SNOOZE = 'ambisChatSnooze', SEEN = 'ambisChatSeen_' + page;
  function canPrompt() {
    if (D.noPromptPages.indexOf(page) >= 0) return false;
    var until = parseInt(store(SNOOZE) || '0', 10); if (Date.now() < until) return false;
    try { if (sessionStorage.getItem(SEEN)) return false; } catch (e) {}
    return !panel && !bubble;
  }
  function showPrompt(p) {
    if (!canPrompt()) return;
    try { sessionStorage.setItem(SEEN, '1'); } catch (e) {}
    bubble = h('div', 'ac-bubble', '<button class="ac-x" aria-label="閉じる">×</button>' + p.text + '<span class="ac-go">見てみる →</span>');
    bubble.onclick = function (e) {
      if (e.target.classList.contains('ac-x')) { bubble.remove(); bubble = null; store(SNOOZE, Date.now() + 7 * 864e5); ga('chat_prompt_close', { text: p.text }); return; }
      ga('chat_prompt_click', { text: p.text }); open(p.topic, p.q);
    };
    root.appendChild(bubble); ga('chat_prompt_show', { text: p.text });
  }
  D.prompts.filter(function (p) { return p.page === page; }).forEach(function (p) {
    if (p.section) {
      var sec = document.getElementById(p.section); if (!sec || !('IntersectionObserver' in window)) return;
      var timer = null;
      new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) timer = setTimeout(function () { showPrompt(p); }, p.wait * 1000);
        else clearTimeout(timer);
      }, { threshold: 0.35 }).observe(sec);
    } else if (p.scroll) {
      var done = false;
      window.addEventListener('scroll', function () {
        if (done) return; var r = (scrollY + innerHeight) / document.documentElement.scrollHeight;
        if (r >= p.scroll) { done = true; showPrompt(p); }
      }, { passive: true });
    } else if (p.idle) {
      setTimeout(function () { showPrompt(p); }, p.idle * 1000);
    }
  });

  /* ---- チャット本体 ---- */
  function open(topic, q) {
    if (bubble) { bubble.remove(); bubble = null; }
    if (panel) return;
    launch.style.display = 'none';
    dim = h('div', 'ac-dim'); dim.onclick = close; root.appendChild(dim);
    panel = h('div', 'ac-panel');
    panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', D.title);
    panel.innerHTML =
      '<div class="ac-hd">' + markHTML() + '<div class="ac-t">' + D.title + '<small>' + D.subtitle + '</small></div><button class="ac-close" aria-label="閉じる">×</button></div>' +
      (D.notice ? '<div class="ac-notice"><b>お知らせ</b>　' + D.notice + '</div>' : '') +
      '<div class="ac-log"></div>' +
      '<div class="ac-ft"><a class="ac-line" href="' + D.links.line + '" target="_blank" rel="noopener">LINEで体験予約・相談</a>' +
      '<div class="ac-ft-sub"><a class="ac-tel" href="tel:' + D.links.tel.replace(/-/g, '') + '">電話で聞く</a><a class="ac-form" href="' + D.links.contact + '">フォームで聞く</a></div>' +
      '<p class="ac-ft-note">' + D.telNote + '</p></div>';
    root.appendChild(panel);
    log = panel.querySelector('.ac-log');
    panel.querySelector('.ac-close').onclick = close;
    panel.querySelector('.ac-line').onclick = function () { ga('chat_line_click', { topic: topicNow }); };
    panel.querySelector('.ac-tel').onclick = function () { ga('chat_tel_click', { topic: topicNow }); };
    var form = panel.querySelector('.ac-form');
    form.onclick = function () { ga('chat_form_click', { topic: topicNow }); form.href = D.links.contact + (topicNow ? '?topic=' + topicNow : ''); };
    ga('chat_open', { from: topic ? 'prompt' : 'button' });
    bot(D.greeting);
    if (topic && q) { var it = find(topic, q); if (it) { me(it.q); answer(topic, it); return; } }
    if (topic) { subMenu(topic); return; }
    menu();
  }
  function close() {
    if (panel) panel.remove(); if (dim) dim.remove(); panel = dim = null;
    launch.style.display = '';
  }
  function scroll() { setTimeout(function () { log.scrollTop = log.scrollHeight; }, 30); }
  function bot(t) { log.appendChild(h('div', 'ac-msg ac-bot', fill(t))); scroll(); }
  function me(t) { log.appendChild(h('div', 'ac-msg ac-me', t)); scroll(); }
  function find(tp, q) { return (D.topics[tp] || []).filter(function (x) { return x.q === q; })[0]; }
  function chip(label, cls, fn) { var c = h('button', 'ac-chip ' + (cls || ''), label); c.type = 'button'; c.onclick = fn; return c; }

  function menu() {
    var g = h('div', 'ac-grid');
    D.menu.forEach(function (m) {
      g.appendChild(chip('<i>' + m.en + '</i>' + m.label, '', function () { me(m.label); subMenu(m.id); }));
    });
    log.appendChild(g); scroll();
  }
  function subMenu(tp) {
    topicNow = tp; ga('chat_topic', { topic: tp });
    bot('どんなことが気になりますか？');
    var w = h('div', 'ac-chips');
    D.topics[tp].forEach(function (it) { w.appendChild(chip(it.q, '', function () { me(it.q); answer(tp, it); })); });
    w.appendChild(chip('メニューにもどる', 'ac-sub', function () { bot('ほかに気になることはありますか？'); menu(); }));
    log.appendChild(w); scroll();
  }
  function answer(tp, it) {
    topicNow = tp; ga('chat_question', { topic: tp, q: it.q });
    bot(it.a);
    var w = h('div', 'ac-chips');
    if (it.link) {
      var url = it.link[1] === 'LINE' ? D.links.line : it.link[1];
      var a = h('a', 'ac-chip ac-link', it.link[0] + ' →'); a.href = url;
      if (it.link[1] === 'LINE') { a.target = '_blank'; a.rel = 'noopener'; a.onclick = function () { ga('chat_line_click', { topic: tp }); }; }
      else if (url.indexOf('taiken') === 0) a.onclick = function () { ga('chat_taiken_click', { topic: tp }); };
      w.appendChild(a);
    }
    w.appendChild(chip('ほかの質問を見る', 'ac-sub', function () { subMenu(tp); }));
    w.appendChild(chip('メニューにもどる', 'ac-sub', function () { bot('ほかに気になることはありますか？'); menu(); }));
    log.appendChild(w); scroll();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel) close(); });
  window.AMBIS_CHAT_OPEN = open;
})();
