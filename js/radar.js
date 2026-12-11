/* =========================================
   RADAR TRIBUTÁRIO - lê dados/radar.json e monta a página.
   Para atualizar o Radar, edite apenas esse arquivo (ou use o editor.html).
   ========================================= */
(function () {
    'use strict';

    var root = document.getElementById('radarApp');
    if (!root) return;

    document.querySelectorAll('[data-print]').forEach(function (b) { b.addEventListener('click', function () { window.print(); }); });

    var state = { cat: 'Todas', q: '', data: null };
    var PRIO_ORDER = { alta: 0, media: 1, info: 2 };
    var PRIO_LABEL = { alta: 'Prioridade alta', media: 'Atenção', info: 'Informativo' };
    var MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

    // ---------- utilidades ----------
    function el(tag, cls, text) {
        var e = document.createElement(tag);
        if (cls) e.className = cls;
        if (text !== undefined && text !== null) e.textContent = text;
        return e;
    }
    function parseISO(s) { var p = String(s).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
    function br(s) { var p = String(s).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
    function todayUTC() { var d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }
    function daysTo(s) { return Math.round((parseISO(s) - todayUTC()) / 86400000); }
    function whenText(n) {
        if (n < 0) return 'encerrado';
        if (n === 0) return 'termina hoje';
        if (n === 1) return 'termina amanhã';
        return 'faltam ' + n + ' dias';
    }
    function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : null; }
    function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

    // ---------- carregar ----------
    fetch('./dados/radar.json', { cache: 'no-cache' })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (d) {
            if (!d || !Array.isArray(d.itens)) throw new Error('formato inesperado');
            state.data = d;
            build();
        })
        .catch(function (err) {
            root.textContent = '';
            var box = el('div', 'empty');
            box.appendChild(el('p', null, 'Não foi possível carregar as atualizações agora. Tente novamente em instantes.'));
            var small = el('p', null, 'Detalhe técnico: ' + err.message + '. Se você é o editor, confira se o arquivo dados/radar.json está com a formatação correta.');
            small.style.fontSize = '0.82rem'; small.style.marginTop = '8px';
            box.appendChild(small);
            root.appendChild(box);
        });

    // ---------- montar ----------
    function build() {
        var d = state.data, itens = d.itens;
        root.textContent = '';

        var abertos = itens.filter(function (i) { return i.prazo && daysTo(i.prazo) >= 0; });
        var altas = itens.filter(function (i) { return i.prioridade === 'alta'; });

        // indicadores
        var stats = el('div', 'stats');
        [['Atualizações na edição', itens.length, true], ['Prazos em aberto', abertos.length], ['Prioridade alta', altas.length], ['Última atualização', d.atualizado_em ? br(d.atualizado_em) : '-']]
            .forEach(function (s) {
                var c = el('div', 'stat' + (s[2] ? ' is-accent' : ''));
                c.appendChild(el('b', null, String(s[1])));
                c.appendChild(el('span', null, s[0]));
                stats.appendChild(c);
            });
        root.appendChild(stats);

        // próximos prazos
        if (abertos.length) {
            root.appendChild(el('h2', 'section-label', 'Próximos prazos'));
            var ul = el('ul', 'deadlines');
            abertos.sort(function (a, b) { return parseISO(a.prazo) - parseISO(b.prazo); }).forEach(function (i) {
                var n = daysTo(i.prazo), p = String(i.prazo).split('-');
                var li = el('li', 'deadline' + (n <= 3 ? ' is-soon' : ''));
                var box = el('div', 'dl-date');
                box.appendChild(el('b', null, p[2]));
                box.appendChild(el('span', null, MESES[+p[1] - 1]));
                li.appendChild(box);
                li.appendChild(el('div', 'dl-text', i.titulo));
                li.appendChild(el('div', 'dl-left', whenText(n)));
                ul.appendChild(li);
            });
            root.appendChild(ul);
        }

        // filtros
        var cats = ['Todas'];
        itens.forEach(function (i) { if (i.categoria && cats.indexOf(i.categoria) === -1) cats.push(i.categoria); });
        var bar = el('div', 'toolbar');
        var search = el('input', 'search');
        search.type = 'search'; search.placeholder = 'Buscar nas atualizações'; search.setAttribute('aria-label', 'Buscar nas atualizações');
        search.addEventListener('input', function () { state.q = search.value; renderList(); });
        bar.appendChild(search);
        var chips = el('div', 'chips');
        cats.forEach(function (c) {
            var b = el('button', 'chip' + (c === state.cat ? ' active' : ''), c);
            b.type = 'button';
            b.addEventListener('click', function () {
                state.cat = c;
                chips.querySelectorAll('.chip').forEach(function (x) { x.classList.toggle('active', x.textContent === c); });
                renderList();
            });
            chips.appendChild(b);
        });
        bar.appendChild(chips);
        root.appendChild(bar);

        var h = el('h2', 'section-label', 'Atualizações');
        h.appendChild(el('small', null, ''));
        root.appendChild(h);
        var grid = el('div', 'rgrid'); grid.id = 'radarGrid';
        root.appendChild(grid);
        renderList();
    }

    function renderList() {
        var grid = document.getElementById('radarGrid');
        var q = norm(state.q).trim();
        var list = state.data.itens.filter(function (i) {
            if (state.cat !== 'Todas' && i.categoria !== state.cat) return false;
            if (!q) return true;
            return norm([i.titulo, i.resumo, i.base, i.publico, i.providencia, i.categoria].join(' ')).indexOf(q) !== -1;
        }).sort(function (a, b) {
            var pa = PRIO_ORDER[a.prioridade] !== undefined ? PRIO_ORDER[a.prioridade] : 3;
            var pb = PRIO_ORDER[b.prioridade] !== undefined ? PRIO_ORDER[b.prioridade] : 3;
            return pa - pb || String(b.data).localeCompare(String(a.data));
        });
        var small = grid.previousSibling.querySelector('small');
        if (small) small.textContent = list.length + (list.length === 1 ? ' item' : ' itens');
        grid.textContent = '';
        if (!list.length) { grid.appendChild(el('div', 'empty', 'Nenhuma atualização encontrada para este filtro.')); return; }
        list.forEach(function (i) { grid.appendChild(card(i)); });
    }

    function card(i) {
        var c = el('article', 'rcard p-' + (i.prioridade || 'info'));
        var top = el('div', 'rcard-top');
        if (i.categoria) top.appendChild(el('span', 'tag', i.categoria));
        top.appendChild(el('span', 'tag t-' + (i.prioridade || 'info'), PRIO_LABEL[i.prioridade] || PRIO_LABEL.info));
        if (i.prazo) {
            var n = daysTo(i.prazo);
            top.appendChild(el('span', 'tag t-prazo', 'Prazo ' + br(i.prazo) + (n >= 0 ? ' · ' + whenText(n) : ' · encerrado')));
        }
        if (i.data) top.appendChild(el('span', 'rcard-date', br(i.data)));
        c.appendChild(top);
        c.appendChild(el('h3', null, i.titulo));
        if (i.resumo) c.appendChild(el('p', 'r-resumo', i.resumo));

        var facts = [['Base', i.base], ['Vigência', i.vigencia], ['Quem é afetado', i.publico], ['O que fazer', i.providencia]].filter(function (f) { return f[1]; });
        if (facts.length) {
            var dl = el('dl', 'rfacts');
            facts.forEach(function (f) { dl.appendChild(el('dt', null, f[0])); dl.appendChild(el('dd', null, f[1])); });
            c.appendChild(dl);
        }
        var foot = el('div', 'rcard-foot');
        var fu = safeUrl(i.fonte_url);
        if (fu) {
            var a = el('a', null, 'Fonte oficial: ' + (i.fonte_nome || 'abrir') + ' ↗');
            a.href = fu; a.target = '_blank'; a.rel = 'noopener noreferrer'; foot.appendChild(a);
        } else if (i.fonte_nome) { foot.appendChild(el('span', null, 'Fonte: ' + i.fonte_nome)); }
        var au = i.acao_url && (safeUrl(i.acao_url) || (/^\/[^\/]/.test(i.acao_url) ? i.acao_url : null));
        if (au) { var b = el('a', null, (i.acao_texto || 'Saiba mais') + ' →'); b.href = au; foot.appendChild(b); }
        if (foot.childNodes.length) c.appendChild(foot);
        return c;
    }
})();
