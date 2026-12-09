/* =========================================
   AVISO DE COOKIES (LGPD) + Google Analytics com consentimento
   - Até o visitante aceitar, o Analytics não grava cookies nem mede nada.
   - A escolha fica salva no navegador (chave "glef_cookies").
   - Qualquer elemento com o atributo data-cookie-prefs reabre este aviso.
   ========================================= */
(function () {
    'use strict';
    var KEY = 'glef_cookies';
    var bar = null;

    function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
    function save(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* sem storage: só vale nesta visita */ } }

    function clearAnalyticsCookies() {
        var host = location.hostname;
        var domains = ['', host, '.' + host, '.' + host.replace(/^www\./, '')];
        document.cookie.split(';').forEach(function (c) {
            var name = c.split('=')[0].trim();
            if (name.indexOf('_ga') !== 0) return;
            domains.forEach(function (d) {
                document.cookie = name + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : '');
            });
        });
    }

    function choose(value) {
        save(value);
        if (typeof window.gtag === 'function') {
            window.gtag('consent', 'update', { analytics_storage: value === 'granted' ? 'granted' : 'denied' });
        }
        if (value !== 'granted') clearAnalyticsCookies();
        hide();
    }

    function build() {
        bar = document.createElement('div');
        bar.className = 'cookie-bar';
        bar.setAttribute('role', 'dialog');
        bar.setAttribute('aria-label', 'Aviso de cookies');
        bar.innerHTML =
            '<p>Usamos cookies de estatística (Google Analytics) para entender como o site é usado e melhorá-lo. ' +
            'A escolha é sua. <a href="/privacidade.html">Saiba mais</a></p>' +
            '<div class="cookie-actions">' +
            '<button type="button" class="cookie-btn cookie-accept">Aceitar</button>' +
            '<button type="button" class="cookie-btn cookie-deny">Recusar</button>' +
            '</div>';
        bar.querySelector('.cookie-accept').addEventListener('click', function () { choose('granted'); });
        bar.querySelector('.cookie-deny').addEventListener('click', function () { choose('denied'); });
        document.body.appendChild(bar);
    }

    function show() {
        if (!bar) build();
        requestAnimationFrame(function () { bar.classList.add('show'); });
    }
    function hide() { if (bar) bar.classList.remove('show'); }

    document.querySelectorAll('[data-cookie-prefs]').forEach(function (el) {
        el.addEventListener('click', function (e) { e.preventDefault(); show(); });
    });

    if (read() === null) setTimeout(show, 800);
})();
