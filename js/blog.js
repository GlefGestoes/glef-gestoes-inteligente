/* =========================================
   LISTA DO BLOG - lê blog/posts.json e monta os cartões.
   Cada artigo é um arquivo blog/<nome>.html (criado pelo editor.html).
   ========================================= */
(function () {
    'use strict';
    var root = document.getElementById('blogApp');
    if (!root) return;
    var state = { cat: 'Todas', q: '', posts: [] };

    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
    function br(s) { var p = String(s).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
    function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
    function safeSlug(s) { return /^[a-z0-9-]+$/.test(s || '') ? s : null; }

    fetch('/blog/posts.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (list) {
            if (!Array.isArray(list)) throw new Error('formato inesperado');
            state.posts = list.filter(function (p) { return safeSlug(p.slug) && p.titulo; })
                .sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); });
            build();
        })
        .catch(function (err) {
            root.textContent = '';
            root.appendChild(el('div', 'empty', 'Não foi possível carregar os artigos agora (' + err.message + ').'));
        });

    function build() {
        root.textContent = '';
        if (!state.posts.length) { root.appendChild(el('div', 'empty', 'Os primeiros artigos chegam em breve.')); return; }
        var cats = ['Todas'];
        state.posts.forEach(function (p) { if (p.categoria && cats.indexOf(p.categoria) === -1) cats.push(p.categoria); });

        var bar = el('div', 'toolbar');
        var s = el('input', 'search'); s.type = 'search'; s.placeholder = 'Buscar artigos'; s.setAttribute('aria-label', 'Buscar artigos');
        s.addEventListener('input', function () { state.q = s.value; render(); });
        bar.appendChild(s);
        var chips = el('div', 'chips');
        cats.forEach(function (c) {
            var b = el('button', 'chip' + (c === state.cat ? ' active' : ''), c); b.type = 'button';
            b.addEventListener('click', function () {
                state.cat = c;
                chips.querySelectorAll('.chip').forEach(function (x) { x.classList.toggle('active', x.textContent === c); });
                render();
            });
            chips.appendChild(b);
        });
        bar.appendChild(chips);
        root.appendChild(bar);
        var grid = el('div', 'bgrid'); grid.id = 'blogGrid'; root.appendChild(grid);
        render();
    }

    function render() {
        var grid = document.getElementById('blogGrid'), q = norm(state.q).trim();
        var list = state.posts.filter(function (p) {
            if (state.cat !== 'Todas' && p.categoria !== state.cat) return false;
            return !q || norm([p.titulo, p.resumo, p.categoria].join(' ')).indexOf(q) !== -1;
        });
        grid.textContent = '';
        if (!list.length) { grid.appendChild(el('div', 'empty', 'Nenhum artigo encontrado.')); return; }
        list.forEach(function (p) {
            var a = el('a', 'bcard'); a.href = '/blog/' + p.slug + '.html';
            if (p.categoria) a.appendChild(el('span', 'b-cat', p.categoria));
            a.appendChild(el('h2', null, p.titulo));
            if (p.resumo) a.appendChild(el('p', null, p.resumo));
            a.appendChild(el('span', 'b-meta', br(p.data) + (p.leitura ? ' · ' + p.leitura + ' min de leitura' : '')));
            grid.appendChild(a);
        });
    }
})();
