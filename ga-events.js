/* AMBIs HP 共通の計測（GA4）
   どのページでも、LINEボタン・電話タップを同じ名前で記録する。
   ・LINEボタン → line_click
   ・電話タップ → phone_click
   GA4の管理画面で、line_click・phone_click・form_submit をキーイベントに設定して使う。
   ※トップページの data-ga-event 付きのボタンと、トップの電話リンクは index.html 側で記録しているので、ここでは数えない（二重防止）。 */
(function () {
  var page = (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
  function send(name, params) {
    try { if (typeof gtag === 'function') gtag('event', name, params); } catch (e) {}
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    var inChat = !!a.closest('.ac-root');
    var where = inChat ? 'chat' : page;
    if (href.indexOf('lin.ee') >= 0 || href.indexOf('line.me') >= 0) {
      if (a.hasAttribute('data-ga-event')) return;          // トップページのボタンは index.html で記録済み
      send('line_click', { cta_location: where, page: page, cta_text: (a.textContent || '').trim().slice(0, 50) });
    } else if (href.indexOf('tel:') === 0) {
      if (page === 'index' && !inChat) return;               // トップの電話リンクは index.html で記録済み
      send('phone_click', { cta_location: where, page: page });
    }
  }, true);
})();
