/* Página da Reforma Tributária: consulta, cálculo e pesquisa. Sem servidor: tudo roda no navegador. */
(function () {
    'use strict';
    var RD = window.ReformaDados;
    var $ = function (id) { return document.getElementById(id); };
    var S = { ano: null, cfg: { fonte: 'arquivos' }, prod: null, serv: null, enq: null, ovr: {}, pSel: null, sSel: null, qPage: 0, qRows: [], lista: { p: [], s: [] } };
    var BASE = 'dados/reforma/';
    var BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

    /* ---------- utilitários ---------- */
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function pct(n) { return (n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 4 }) + '%'; }
    function rs(n) { return BRL.format(n); }
    function dig(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
    function cut(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
    function parseVal(s) {
        s = String(s == null ? '' : s).replace(/R\$|\s/g, '');
        if (!s) return NaN;
        if (s.indexOf(',') > -1) s = s.replace(/\./g, '').replace(',', '.');
        else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
        return /^-?\d+(\.\d+)?$/.test(s) ? parseFloat(s) : NaN;
    }
    function linkify(s) { return esc(s).replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>'); }
    function pad(n, d) { n = dig(n); while (n.length < d) n = '0' + n; return n; }
    function mapBy(arr, fn) { var m = {}; arr.forEach(function (r) { var k = fn(r); if (k && !m[k]) m[k] = r; }); return m; }
    function debounce(f, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { f.apply(c, a); }, ms); }; }
    function redTxt(v) { return typeof v === 'number' ? pct(v) : (v == null ? '—' : String(v)); }
    function segCls(sg) {
        var n = RD.norm(sg || '');
        if (n === 'lista oficial') return 'ok';
        if (/conferir condicao/.test(n)) return 'warn';
        if (/mapeamento|validar/.test(n)) return 'alert';
        return '';
    }
    function redClasse(v) {
        if (v === 'Imune' || v === 'Monofásica') return 'esp';
        if (typeof v === 'number') return v === 1 ? '100' : v === 0.6 ? '60' : v === 0.3 ? '30' : v === 0 ? '0' : 'outra';
        return 'outra';
    }
    function getTaxas() {
        var p = (S.prod || S.serv).params, a = p.anos.filter(function (x) { return String(x.ano) === String(S.ano); })[0] || p.anos[p.anos.length - 1];
        var t = { cbs: a.cbs, ibs: a.ibs, fonte: a.fonte || '', padrao: { cbs: a.cbs, ibs: a.ibs } };
        if (typeof S.ovr.cbs === 'number') t.cbs = S.ovr.cbs;
        if (typeof S.ovr.ibs === 'number') t.ibs = S.ovr.ibs;
        t.custom = t.cbs !== a.cbs || t.ibs !== a.ibs;
        return t;
    }
    /* Imposto Seletivo: segue o ano (a partir de 2027), mas o usuário pode forçar "em vigor" ou "não cobrar" */
    function isVigente() {
        if (S.ovr.is === 'sim') return true;
        if (S.ovr.is === 'nao') return false;
        return Number(S.ano) >= 2027;
    }
    function efetivas(ri, rc) {
        var tx = getTaxas();
        if (ri === 'Imune') return { tipo: 'imune', ibs: 0, cbs: 0 };
        if (ri === 'Monofásica') return { tipo: 'mono', ibs: tx.ibs, cbs: 0 };
        if (typeof ri === 'number' && typeof rc === 'number') return { tipo: 'normal', ibs: tx.ibs * (1 - ri), cbs: tx.cbs * (1 - rc) };
        return { tipo: 'validar', ibs: 0, cbs: 0 };
    }
    function situacao(ri, rc) {
        if (ri === 'Imune') return 'Imune';
        if (ri === 'Monofásica') return 'Monofásica (combustível)';
        if (typeof ri !== 'number' || typeof rc !== 'number') return /varia/i.test(String(ri)) ? 'Varia por NBS' : 'Validar com o contador';
        if (ri === 1 && rc === 1) return 'Zerado (alíquota zero)';
        if (ri === 0 && rc === 0) return 'Sem redução';
        if (ri === rc) return 'Redução de ' + pct(ri);
        return 'Redução de ' + pct(ri) + ' (IBS) e ' + pct(rc) + ' (CBS)';
    }
    function badge(txt, cls) { return '<span class="rf-badge ' + (cls || '') + '">' + esc(txt) + '</span>'; }
    function toast(el, msg, cls) { el.innerHTML = '<div class="rf-res ' + (cls || 's-err') + '"><p>' + msg + '</p></div>'; }

    /* ---------- carregamento dos dados ---------- */
    function getJSON(u) { return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }); }
    function viaDrive(tipo) {
        var c = (S.cfg.drive || {})[tipo];
        if (!c || !c.pubId) return Promise.reject(new Error('Drive não configurado'));
        return Promise.all(RD.ABAS[tipo].map(function (nome) {
            var gid = c.abas && c.abas[nome];
            if (gid == null) return [nome, null];
            return fetch('https://docs.google.com/spreadsheets/d/e/' + c.pubId + '/pub?gid=' + gid + '&single=true&output=csv')
                .then(function (r) { if (!r.ok) throw new Error('aba ' + nome); return r.text(); })
                .then(function (t) { return [nome, RD.parseCSV(t)]; });
        })).then(function (pares) {
            var sh = {};
            pares.forEach(function (p) { if (p[1]) sh[p[0]] = p[1]; });
            return tipo === 'produtos' ? RD.normalizarProdutos(sh) : RD.normalizarServicos(sh);
        });
    }
    function carregar(tipo) {
        var arq = getJSON(BASE + tipo + '.json');
        if (S.cfg.fonte !== 'drive') return arq;
        return viaDrive(tipo).then(function (r) { if (r.enquadramentos && r.enquadramentos.enq.r.length) S.enqLive = r.enquadramentos; return r.dados; })
            .catch(function () { return arq; });
    }
    function prepProd(d) {
        var P = { ref: d.ref || {}, params: d.params, leia: d.leia || [], notasIS: d.notasIS || [], gerado: d.geradoEm };
        P.ncm = RD.desempacotar(d.ncm); P.is = RD.desempacotar(d.is); P.veic = RD.desempacotar(d.veic);
        P.comb = RD.desempacotar(d.comb); P.cc = RD.desempacotar(d.cclass);
        P.ncm.forEach(function (r) { r.k = dig(r.n); });
        P.byK = mapBy(P.ncm, function (r) { return r.k; });
        P.isBy = mapBy(P.is, function (r) { return r.cod; });
        P.ccBy = mapBy(P.cc, function (r) { return r.cc; });
        return P;
    }
    function prepServ(d) {
        var V = { ref: d.ref || {}, params: d.params, leia: d.leia || [], gerado: d.geradoEm };
        V.tab = RD.desempacotar(d.tabela); V.itens = RD.desempacotar(d.itens); V.red = RD.desempacotar(d.reducoes); V.cc = RD.desempacotar(d.cclass);
        V.tab.forEach(function (r) { r.ik = dig(r.it); r.nk = dig(r.nbs); });
        V.itens.forEach(function (r) { r.ik = dig(r.it); });
        V.itBy = mapBy(V.itens, function (r) { return r.ik; });
        V.nbsBy = mapBy(V.tab, function (r) { return r.nk; });
        V.porItem = {};
        V.tab.forEach(function (r) { (V.porItem[r.ik] = V.porItem[r.ik] || []).push(r); });
        V.ccBy = mapBy(V.cc, function (r) { return r.cc; });
        return V;
    }
    function ensureEnq() {
        if (S.enq) return Promise.resolve(S.enq);
        var p = S.enqLive ? Promise.resolve(S.enqLive) : getJSON(BASE + 'enquadramentos.json');
        return p.then(function (d) {
            var arr = RD.desempacotar(d.enq), m = {};
            arr.forEach(function (r) { var k = dig(r.n); (m[k] = m[k] || []).push(r); });
            S.enq = m; return m;
        });
    }

    /* ---------- abas e subabas ---------- */
    function setTab(nome, noHash) {
        document.querySelectorAll('[data-rf]').forEach(function (b) { var on = b.dataset.rf === nome; b.classList.toggle('active', on); b.setAttribute('aria-selected', on); });
        document.querySelectorAll('.rf-box').forEach(function (p) { var on = p.id === 'rf-' + nome; p.classList.toggle('active', on); p.hidden = !on; });
        if (!noHash && history.replaceState) history.replaceState(null, '', '#' + nome);
        if (nome === 'tabelas') buscarTabela(true);
    }
    function setSub(painel, id) {
        painel.querySelectorAll('[data-sub]').forEach(function (b) { b.classList.toggle('active', b.dataset.sub === id); });
        painel.querySelectorAll('.rf-view').forEach(function (v) { v.hidden = v.id !== id; });
    }

    /* ---------- sugestões ---------- */
    function showSug(box, itens, onPick) {
        if (!itens.length) { box.innerHTML = '<div class="rf-none">Nada encontrado. Tente outra palavra ou o código.</div>'; box.hidden = false; return; }
        box.innerHTML = itens.map(function (it, i) { return '<button type="button" role="option" data-i="' + i + '">' + it.html + '</button>'; }).join('');
        box.hidden = false;
        box.onclick = function (e) { var b = e.target.closest('button'); if (b) { box.hidden = true; onPick(itens[+b.dataset.i].ref); } };
    }
    function bindSug(input, box, fonte, onPick, onEnter) {
        var run = debounce(function () {
            var t = input.value.trim();
            if (t.length < 2) { box.hidden = true; return; }
            showSug(box, fonte(t), onPick);
        }, 140);
        input.addEventListener('input', function () { onPick(null, true); run(); });
        input.addEventListener('keydown', function (e) {
            var bs = box.querySelectorAll('button'), at = box.querySelector('button.on'), i = Array.prototype.indexOf.call(bs, at);
            if (e.key === 'ArrowDown' && bs.length) { e.preventDefault(); if (at) at.classList.remove('on'); bs[(i + 1) % bs.length].classList.add('on'); bs[(i + 1) % bs.length].scrollIntoView({ block: 'nearest' }); }
            else if (e.key === 'ArrowUp' && bs.length) { e.preventDefault(); if (at) at.classList.remove('on'); bs[(i - 1 + bs.length) % bs.length].classList.add('on'); }
            else if (e.key === 'Enter') { e.preventDefault(); if (at && !box.hidden) at.click(); else { box.hidden = true; onEnter(); } }
            else if (e.key === 'Escape') box.hidden = true;
        });
        document.addEventListener('click', function (e) { if (!box.contains(e.target) && e.target !== input) box.hidden = true; });
    }
    function sugNcm(t) {
        var P = S.prod, q = RD.norm(t), d = dig(t), out = [], i, r;
        if (/^[\d.\s]+$/.test(t)) {
            for (i = 0; i < P.ncm.length && out.length < 8; i++) if (P.ncm[i].k.indexOf(d) === 0) out.push(P.ncm[i]);
        } else {
            var toks = q.split(' '), achados = [];
            for (i = 0; i < P.ncm.length && achados.length < 400; i++) {
                r = P.ncm[i];
                if (!r._i) r._i = RD.norm(r.d + ' ' + (r.h || ''));
                if (toks.every(function (x) { return r._i.indexOf(x) > -1; })) achados.push(r);
            }
            achados.sort(function (a, b) { return (RD.norm(b.d).indexOf(q) > -1) - (RD.norm(a.d).indexOf(q) > -1); });
            out = achados.slice(0, 8);
        }
        return out.map(function (r) {
            var pais = (r.h || '').split(' > '), pai = pais.length > 1 ? pais[pais.length - 2] : '';
            return { ref: r, html: '<b>' + esc(r.n) + '</b>' + esc(cut(r.d, 90)) + (pai ? '<small>' + esc(cut(pai, 110)) + '</small>' : '') };
        });
    }
    function sugServ(t) {
        var V = S.serv, q = RD.norm(t), out = [], i, r;
        if (/^[\d.\s]+$/.test(t) && dig(t).length < 9) {
            var d = dig(t);
            V.itens.forEach(function (x) { if (out.length < 8 && x.ik.indexOf(d) === 0) out.push({ ref: { it: x.ik }, html: '<b>' + esc(x.it) + '</b>' + esc(cut(x.di, 100)) + '<small>' + esc(x.nbs || '') + '</small>' }); });
            return out;
        }
        if (/^[\d.\s]+$/.test(t)) {
            V.tab.forEach(function (x) { if (out.length < 8 && x.nk.indexOf(dig(t)) === 0) out.push({ ref: x, html: '<b>' + esc(x.nbs) + '</b>' + esc(cut(x.dn, 100)) + '<small>Item ' + esc(x.it) + ' · ' + esc(cut(x.di, 80)) + '</small>' }); });
            return out;
        }
        var toks = q.split(' ');
        for (i = 0; i < V.tab.length && out.length < 8; i++) {
            r = V.tab[i];
            if (!r._i) r._i = RD.norm(r.it + ' ' + r.di + ' ' + r.nbs + ' ' + (r.dn || ''));
            if (toks.every(function (x) { return r._i.indexOf(x) > -1; })) out.push({ ref: r, html: '<b>' + esc(r.it) + '</b>' + esc(cut(r.di, 90)) + '<small>NBS ' + esc(r.nbs) + ': ' + esc(cut(r.dn || '', 100)) + '</small>' });
        }
        return out;
    }

    /* ---------- cálculo comum ---------- */
    function isCalc(r, op, v, ef) {
        if (r.is !== 'Sim') return { st: 'nao' };
        if (!isVigente()) return { st: 'fora' };
        if (ef.tipo === 'mono' || r.ci === 'IS08') return { st: 'na', motivo: r.ci === 'IS08' ? 'Cigarros têm regra própria (parcela fixa por vintena e base de 15% do preço de varejo). Veja a aba Imposto Seletivo.' : 'Combustível monofásico: o IS segue regra própria.' };
        if (op === 'outra') return { st: 'zero' };
        var row = S.prod.isBy[r.ci] || {}, taxa = op === 'importacao' && typeof row.aim === 'number' ? row.aim : r.ai;
        if (typeof taxa !== 'number') return { st: 'na', motivo: 'A alíquota depende de regra específica. Veja a aba Imposto Seletivo.' };
        return { st: 'sim', taxa: taxa, valor: isNaN(v) ? 0 : v * taxa, veic: r.ci === 'IS10' || r.ci === 'IS11' };
    }
    function combDe(r) {
        var P = S.prod, k = r.k;
        return P.comb.filter(function (c) { return c.ncm && dig(c.ncm).indexOf(k) > -1; })[0] || null;
    }
    function rotuloPeriodo(c) { return String(c || '').replace(/^CBS\s*/i, '').replace(/\s*\(R\$\)\s*$/, '').replace(/^./, function (m) { return m.toUpperCase(); }); }
    function periodos() {
        var cab = (S.prod.comb.cab) || {};
        return [{ v: 'p1', t: rotuloPeriodo(cab.p1) || 'Início da cobrança' }, { v: 'p2', t: rotuloPeriodo(cab.p2) || 'Período seguinte' }];
    }
    function nomesCC(txtCodes, mapa) {
        if (!txtCodes) return '';
        return String(txtCodes).split(/[,;]\s*/).map(function (c) { c = c.trim(); var x = mapa[c]; return esc(c) + (x ? ' <small>(' + esc(cut(x.nome || '', 70)) + ')</small>' : ''); }).join(', ');
    }
    function ad(s) {
        return String(s == null ? '' : s)
            .replace(/Informe o NBS na Consulta \(célula do NBS\) ou veja as linhas deste item na aba Tabela completa\./, 'Escolha o NBS no campo acima ou na tabela abaixo.')
            .replace(/aba Reduções LC 214/g, 'tabela de reduções, na aba Pesquisar tabelas')
            .replace(/aba Tabela completa/g, 'aba Pesquisar tabelas').replace(/aba Tabela NCM/g, 'aba Pesquisar tabelas')
            .replace(/aba Enquadramentos/g, 'lista de enquadramentos desta NCM');
    }
    function fato(rot, val) { return val && !/^[–-]$/.test(val) ? '<dt>' + rot + '</dt><dd>' + val + '</dd>' : ''; }

    /* ---------- PRODUTOS: consulta ---------- */
    function resolveNcm() {
        var P = S.prod, t = $('pBusca').value.trim();
        if (!t) return null;
        if (S.pSel && S.pSel.txt === t) return S.pSel.r;
        if (/^[\d.\s]+$/.test(t)) {
            var d = dig(t);
            if (d.length >= 7) return P.byK[pad(d, 8)] || null;
            var s = sugNcm(t); return s.length ? s[0].ref : null;
        }
        var s2 = sugNcm(t); return s2.length ? s2[0].ref : null;
    }
    function consultaNcm() {
        var el = $('pRes');
        if (!S.prod) return;
        var t = $('pBusca').value.trim();
        if (!t) { toast(el, 'Digite um NCM ou o nome do produto.', 's-warn'); return; }
        var r = resolveNcm();
        if (!r) { toast(el, 'NCM não encontrada na tabela de ' + esc(S.prod.ref.dataRef || 'referência') + '. Confira os 8 dígitos ou busque pelo nome.', 's-err'); $('pFuel').hidden = true; return; }
        S.pSel = { r: r, txt: t };
        var ef = efetivas(r.ri, r.rc);
        var fuel = $('pFuel');
        fuel.hidden = ef.tipo !== 'mono';
        if (ef.tipo === 'mono' && !$('pPer').options.length) $('pPer').innerHTML = periodos().map(function (p) { return '<option value="' + p.v + '">' + esc(p.t) + '</option>'; }).join('');
        if (ef.tipo === 'mono' && !$('pPer').dataset.init) { $('pPer').value = 'p2'; $('pPer').dataset.init = 1; }
        renderNcm(r, ef);
    }
    function simRows(linhas, total) {
        return '<table class="rf-sim"><caption>Simulação</caption><tbody>' + linhas.map(function (l) { return '<tr><td>' + l[0] + '</td><td>' + l[1] + '</td></tr>'; }).join('') + '</tbody>' + (total ? '<tfoot><tr class="tot"><td>' + total[0] + '</td><td>' + total[1] + '</td></tr></tfoot>' : '') + '</table>';
    }
    function renderNcm(r, ef) {
        var P = S.prod, v = parseVal($('pValor').value), op = $('pOp').value, tx = getTaxas(), cls = segCls(r.sg);
        var isr = isCalc(r, op, v, ef), temV = !isNaN(v) && v >= 0;
        var nomeAno = S.ano;
        var kpiPct = ef.tipo === 'normal' || ef.tipo === 'imune' ? pct(ef.ibs + ef.cbs) : ef.tipo === 'mono' ? 'CBS fixa + ' + pct(ef.ibs) : '—';
        var sim = '', notas = '';
        if (ef.tipo === 'validar') {
            notas += '<p class="rf-note warn">Redução a validar: o cálculo automático não é feito para este enquadramento. Confirme com o contador.</p>';
        } else if (!temV) {
            notas += '<p class="rf-note warn">Informe o valor do produto para ver a simulação.</p>';
        } else if (ef.tipo === 'mono') {
            var c = combDe(r), per = $('pPer').value || 'p2', unit = c ? c[per] : r.fx, q = parseVal($('pQtd').value);
            if (typeof unit !== 'number') unit = r.fx;
            if (isNaN(q) || q < 0) { notas += '<p class="rf-note warn">Informe a quantidade (litros ou kg).</p>'; }
            else {
                var cbsT = q * unit, ibsT = v * ef.ibs;
                sim = simRows([
                    ['Valor da operação', rs(v)],
                    ['CBS monofásica (' + q.toLocaleString('pt-BR') + ' × ' + rs(unit) + ' por ' + esc((c && c.un) || 'unidade') + ')', rs(cbsT)],
                    ['IBS (' + pct(ef.ibs) + ' sobre o valor)', rs(ibsT)]
                ], ['Total com IBS e CBS', rs(v + ibsT + cbsT)]);
            }
        } else {
            var imp = isr.st === 'sim' ? isr.valor : 0, base = v + imp, ibs = base * ef.ibs, cbs = base * ef.cbs;
            var linhas = [['Valor do produto', rs(v)]];
            if (isr.st === 'sim') linhas.push(['Imposto Seletivo (' + pct(isr.taxa) + ')', rs(imp)], ['Base de cálculo do IBS e da CBS (valor + IS)', rs(base)]);
            linhas.push(['IBS (' + pct(ef.ibs) + ')', rs(ibs)], ['CBS (' + pct(ef.cbs) + ')', rs(cbs)]);
            sim = simRows(linhas, ['Total do documento', rs(base + ibs + cbs)]);
            notas += '<p class="rf-note">Carga de IBS + CBS' + (isr.st === 'sim' ? ' + IS' : '') + ': <strong>' + rs(imp + ibs + cbs) + '</strong> (' + (v > 0 ? pct((imp + ibs + cbs) / v) : '0%') + ' do valor do produto).</p>';
        }
        if (isr.st === 'fora') notas += '<p class="rf-note warn">O Imposto Seletivo não está sendo cobrado nesta simulação (' + (S.ovr.is === 'nao' ? 'você desligou no campo Imposto Seletivo, no topo' : 'ele só começa em 2027') + ').</p>';
        if (isr.st === 'na') notas += '<p class="rf-note warn">Imposto Seletivo não calculado aqui. ' + esc(isr.motivo) + '</p>';
        if (isr.st === 'sim' && isr.veic) notas += '<p class="rf-note warn">Veículos: esta alíquota é a de referência, antes dos ajustes por critérios do veículo. Use a calculadora de veículos na aba Imposto Seletivo.</p>';
        if (isr.st === 'sim' && !isNaN(v)) notas += '<p class="rf-note">Na primeira venda (fabricante ou importador) incide o Imposto Seletivo e ele entra na base do IBS e da CBS. Nas etapas seguintes ele não é cobrado de novo.</p>';

        var hier = (r.h || '').split(' > ');
        var badges = badge(r.sg || 'Sem classificação', cls) + (ef.tipo === 'normal' || ef.tipo === 'imune' ? badge(situacao(r.ri, r.rc), ef.tipo === 'imune' || r.ri === 1 ? 'ok' : '') : badge(situacao(r.ri, r.rc), ef.tipo === 'mono' ? '' : 'alert')) + (r.is === 'Sim' ? badge('Sujeito ao Imposto Seletivo', 'pink') : '');
        var h = '<article class="rf-res s-' + (cls || 'ok') + '">' +
            '<span class="rf-code">NCM ' + esc(r.n) + '</span><h3>' + esc(r.d) + '</h3><div class="rf-badges">' + badges + '</div>' +
            '<div class="rf-kpis"><div class="rf-kpi"><b>' + kpiPct + '</b><span>IBS + CBS efetivos em ' + nomeAno + '</span></div>' +
            '<div class="rf-kpi"><b>' + esc(r.cc) + '</b><span>cClassTrib' + (r.cst ? ' (CST ' + esc(r.cst) + ')' : '') + '</span></div>' +
            '<div class="rf-kpi"><b>' + (ef.tipo === 'mono' ? 'Monofásica' : redTxt(r.ri)) + '</b><span>Redução ' + (r.ri === r.rc || ef.tipo === 'mono' ? 'de IBS e CBS' : 'do IBS · CBS ' + redTxt(r.rc)) + '</span></div></div>' +
            '<dl class="rfacts">' +
            fato('Tratamento', esc(r.t || '')) +
            fato('Alíquotas efetivas', ef.tipo === 'validar' ? '' : 'IBS ' + pct(ef.ibs) + ' · CBS ' + (ef.tipo === 'mono' ? 'fixa por unidade' : pct(ef.cbs)) + (tx.custom ? ' <small>(alíquotas alteradas por você; padrão do ano: IBS ' + pct(tx.padrao.ibs) + ', CBS ' + pct(tx.padrao.cbs) + ')</small>' : ' <small>(padrão do ano)</small>')) +
            fato('O que conferir', esc(ad(r.co))) +
            fato('Outros cClassTrib possíveis', nomesCC(r.ou, P.ccBy)) +
            fato('Imposto Seletivo', r.is === 'Sim' ? esc((r.ci || '') + (typeof r.ai === 'number' ? ' · alíquota ' + pct(r.ai) : '') + (r.io ? '. ' + r.io : '')) : 'Não sujeito.') +
            fato('Base legal', esc(r.bl || '')) +
            '</dl>' + sim + notas +
            '<details class="rf-more"><summary>Posição na Tabela de Incidência (hierarquia da NCM)</summary><p>' + hier.map(esc).join(' › ') + '</p></details>' +
            '<p class="rf-more"><button type="button" class="rf-link" id="pEnqBtn">Ver todos os enquadramentos possíveis desta NCM</button></p><div id="pEnq"></div></article>';
        $('pRes').innerHTML = h;
        $('pEnqBtn').onclick = function () { mostrarEnq(r); };
    }
    function mostrarEnq(r) {
        var box = $('pEnq'); box.innerHTML = '<p class="rf-note">Carregando...</p>';
        ensureEnq().then(function (m) {
            var l = m[r.k] || [];
            if (!l.length) { box.innerHTML = '<p class="rf-note">Nenhuma hipótese de benefício cadastrada para esta NCM.</p>'; return; }
            box.innerHTML = '<div class="rf-scroll"><table class="rf-table"><thead><tr><th>cClassTrib</th><th>Tratamento</th><th class="n">Red. IBS</th><th class="n">Red. CBS</th><th>Situação</th><th>Condição</th><th>Base legal</th></tr></thead><tbody>' +
                l.map(function (e) { return '<tr class="t-' + (segCls(e.si) || 'ok') + '"><td>' + esc(e.cc) + '</td><td>' + esc(cut(e.t || '', 140)) + '</td><td class="n">' + esc(redTxt(e.ri)) + '</td><td class="n">' + esc(redTxt(e.rc)) + '</td><td>' + esc(e.si || '') + '</td><td>' + esc(cut(e.co || e.pr || '', 220)) + '</td><td>' + esc(e.bl || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
        }).catch(function () { box.innerHTML = '<p class="rf-note warn">Não foi possível carregar os enquadramentos agora.</p>'; });
    }

    /* ---------- PRODUTOS: lista ---------- */
    function linhasLista(txt) {
        return txt.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 1000).map(function (l) {
            var c = l.split(/\t|;/).map(function (x) { return x.trim(); });
            var vN = c.length > 2 ? parseVal(c[2]) : (c.length === 2 && !isNaN(parseVal(c[1])) && /^[\d.,\sR$]+$/.test(c[1]) ? parseVal(c[1]) : NaN);
            return { cod: c[0], nome: c.length > 2 || isNaN(vN) ? (c[1] || '') : '', valor: vN };
        });
    }
    function listaProdutos() {
        if (!S.prod) return;
        var ls = linhasLista($('pLista').value), el = $('pListaRes');
        if (!ls.length) { toast(el, 'Cole ao menos um NCM na caixa acima.', 's-warn'); S.lista.p = []; return; }
        var cont = { z: 0, r60: 0, ro: 0, sr: 0, conf: 0, nf: 0 };
        var rows = ls.map(function (l) {
            var d = dig(l.cod), r = d.length >= 7 ? S.prod.byK[pad(d, 8)] : null, o = { cod: l.cod, nome: l.nome, valor: l.valor };
            if (!r) { o.sit = 'NCM não encontrada'; o.conf = 'Sim'; cont.nf++; cont.conf++; return o; }
            var ef = efetivas(r.ri, r.rc);
            o.n = r.n; o.d = r.d; o.cc = r.cc; o.is = r.is; o.co = r.co || ''; o.sit = situacao(r.ri, r.rc);
            o.conf = segCls(r.sg) && segCls(r.sg) !== 'ok' ? 'Sim' : 'Não'; if (o.conf === 'Sim') cont.conf++;
            o.cls = segCls(r.sg);
            if (ef.tipo === 'normal' || ef.tipo === 'imune') {
                o.pct = ef.ibs + ef.cbs; if (!isNaN(l.valor)) o.rs = l.valor * o.pct;
                if (ef.tipo === 'imune' || (r.ri === 1 && r.rc === 1)) cont.z++; else if (r.ri === 0.6 && r.rc === 0.6) cont.r60++; else if (r.ri === 0 && r.rc === 0) cont.sr++; else cont.ro++;
            }
            return o;
        });
        S.lista.p = rows;
        var kp = function (n, t) { return '<div class="rf-kpi"><b>' + n + '</b><span>' + t + '</span></div>'; };
        el.innerHTML = '<div class="rf-summary">' + kp(rows.length, 'Produtos') + kp(cont.z, 'Zerados ou imunes') + kp(cont.r60, 'Redução de 60%') + kp(cont.ro, 'Outras reduções') + kp(cont.sr, 'Sem redução') + kp(cont.conf, 'Para conferir') + kp(cont.nf, 'NCM não encontrada') + '</div>' +
            '<p class="rf-hint">IBS + CBS pelas alíquotas do topo (CBS ' + pct(getTaxas().cbs) + ', IBS ' + pct(getTaxas().ibs) + '), sem Imposto Seletivo. "Para conferir" = o enquadramento depende de condição ou de mapeamento próprio. A situação de combustíveis (monofásica) tem CBS fixa por unidade e não entra no percentual.</p>' +
            '<div class="rf-scroll"><table class="rf-table"><thead><tr><th>NCM</th><th>Produto</th><th class="n">Valor</th><th>Situação</th><th>Conferir?</th><th class="n">IBS + CBS</th><th class="n">IBS + CBS (R$)</th><th>cClassTrib</th><th>IS?</th><th>O que conferir</th></tr></thead><tbody>' +
            rows.map(function (o) { return '<tr class="t-' + (o.cls || (o.n ? 'ok' : 'alert')) + '"><td>' + esc(o.n || o.cod) + '</td><td>' + esc(o.nome || cut(o.d || '', 60)) + '</td><td class="n">' + (isNaN(o.valor) ? '—' : rs(o.valor)) + '</td><td>' + esc(o.sit) + '</td><td>' + o.conf + '</td><td class="n">' + (o.pct != null ? pct(o.pct) : '—') + '</td><td class="n">' + (o.rs != null ? rs(o.rs) : '—') + '</td><td>' + esc(o.cc || '') + '</td><td>' + esc(o.is || '') + '</td><td>' + esc(cut(ad(o.co), 140)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }

    /* ---------- SERVIÇOS ---------- */
    function resolveServ() {
        var V = S.serv, t = $('sBusca').value.trim();
        if (!t) return null;
        if (S.sSel && S.sSel.txt === t) return S.sSel.r;
        if (/^[\d.\s]+$/.test(t)) {
            var d = dig(t);
            if (d.length === 9) { var x = V.nbsBy[d]; return x ? { row: x, ik: x.ik } : null; }
            if (d.length >= 3 && d.length <= 4) { var k = pad(d, 4); return V.itBy[k] ? { ik: k } : null; }
            return null;
        }
        var s = sugServ(t); if (!s.length) return null;
        var f = s[0].ref; return f.nk ? { row: f, ik: f.ik } : { ik: f.it };
    }
    function consultaServ(fromSelect) {
        var V = S.serv, el = $('sRes');
        if (!V) return;
        var t = $('sBusca').value.trim();
        if (!t) { toast(el, 'Digite um item da LC 116, um NBS ou o nome do serviço.', 's-warn'); return; }
        var sel = fromSelect ? { ik: S.sCur.ik, row: $('sNbs').value ? V.nbsBy[$('sNbs').value] : null } : resolveServ();
        if (!sel) { toast(el, 'Item ou NBS não encontrado. Use 2 dígitos + 2 dígitos (ex.: 17.19), NBS com 9 dígitos, ou busque pelo nome.', 's-err'); $('sNbsBox').hidden = true; return; }
        S.sCur = sel;
        var lista = V.porItem[sel.ik] || [], itemRow = V.itBy[sel.ik];
        var box = $('sNbsBox'), nbsSel = $('sNbs');
        if (lista.length > 1) {
            box.hidden = false;
            if (!fromSelect) {
                nbsSel.innerHTML = '<option value="">Enquadramento do item' + (itemRow && /varia/i.test(String(itemRow.ri)) ? ' (varia: escolha um NBS)' : '') + '</option>' + lista.map(function (x) { return '<option value="' + x.nk + '">' + esc(x.nbs + ' · ' + cut(x.dn || '', 90)) + '</option>'; }).join('');
                nbsSel.value = sel.row ? sel.row.nk : '';
            }
        } else { box.hidden = true; nbsSel.innerHTML = ''; }
        var row = sel.row || (lista.length === 1 ? lista[0] : null) || itemRow;
        if (sel.row && lista.length <= 1) box.hidden = true;
        renderServ(row, itemRow, lista, sel);
    }
    function renderServ(r, itemRow, lista, sel) {
        var V = S.serv, v = parseVal($('sValor').value), ov = $('sRed').value, tx = getTaxas();
        var ri = r.ri, rc = r.rc;
        if (ov !== '') { ri = rc = parseFloat(ov); }
        var ef = efetivas(ri, rc), cls = segCls(r.sg), temV = !isNaN(v) && v >= 0;
        var varia = typeof r.ri === 'string' && /varia/i.test(r.ri) && ov === '';
        var sim = '', notas = '', cen = '';
        if (varia) {
            notas += '<p class="rf-note warn">O enquadramento deste item varia conforme o NBS. Escolha o NBS no campo acima ou clique em uma linha da tabela abaixo.</p>';
        } else if (ef.tipo === 'validar') {
            notas += '<p class="rf-note warn">Redução a validar com o contador: o cálculo automático não é feito. Use o campo "Redução a aplicar na simulação" para testar uma faixa.</p>';
        } else if (!temV) {
            notas += '<p class="rf-note warn">Informe o valor do serviço para ver a simulação.</p>';
        } else {
            var ibs = v * ef.ibs, cbs = v * ef.cbs;
            sim = simRows([['Valor do serviço', rs(v)], ['IBS (' + pct(ef.ibs) + ')', rs(ibs)], ['CBS (' + pct(ef.cbs) + ')', rs(cbs)]], ['Total do documento', rs(v + ibs + cbs)]);
            cen = '<div class="rf-scroll" style="margin-top:18px"><table class="rf-table"><caption class="rf-note" style="text-align:left;caption-side:top">O mesmo valor em cada faixa de redução</caption><thead><tr><th>Redução</th><th class="n">IBS</th><th class="n">CBS</th><th class="n">Total de tributos</th><th class="n">Carga</th></tr></thead><tbody>' +
                [0, 0.3, 0.6, 1].map(function (x) { var a = v * tx.ibs * (1 - x), b = v * tx.cbs * (1 - x); return '<tr><td>' + (x === 1 ? 'Alíquota zero' : pct(x)) + '</td><td class="n">' + rs(a) + '</td><td class="n">' + rs(b) + '</td><td class="n">' + rs(a + b) + '</td><td class="n">' + pct((tx.ibs + tx.cbs) * (1 - x)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
            notas += '<p class="rf-note">O ISS (municipal) continua até a transição e não está neste cálculo. O Imposto Seletivo só incide sobre serviços específicos (ex.: concursos de prognósticos).</p>';
        }
        if (ov !== '') notas += '<p class="rf-note warn">Simulação com redução escolhida por você (' + (ov === '1' ? 'alíquota zero' : pct(parseFloat(ov))) + '). A classificação oficial do serviço é: ' + esc(situacao(r.ri, r.rc)) + '.</p>';
        var badges = badge(r.sg || 'Sem classificação', cls) + badge(ov !== '' ? 'Simulação manual' : situacao(r.ri, r.rc), ef.tipo === 'normal' && ri === 1 ? 'ok' : ef.tipo === 'validar' || varia ? 'alert' : '');
        var kpiP = varia ? '—' : ef.tipo === 'validar' ? '—' : pct(ef.ibs + ef.cbs);
        var tabNbs = '';
        if (lista.length > 1 && (varia || !sel.row)) {
            tabNbs = '<div class="rf-scroll" style="margin-top:18px"><table class="rf-table rf-click" id="sNbsTab"><caption class="rf-note" style="text-align:left;caption-side:top">NBS deste item (clique para consultar)</caption><thead><tr><th>NBS</th><th>Descrição</th><th>cClassTrib</th><th class="n">Redução</th><th>Segurança</th></tr></thead><tbody>' +
                lista.map(function (x) { return '<tr tabindex="0" data-nk="' + x.nk + '" class="t-' + (segCls(x.sg) || 'ok') + '"><td>' + esc(x.nbs) + '</td><td>' + esc(cut(x.dn || '', 110)) + '</td><td>' + esc(x.cc) + '</td><td class="n">' + esc(redTxt(x.ri)) + '</td><td>' + esc(x.sg || '') + '</td></tr>'; }).join('') + '</tbody></table></div>';
        }
        $('sRes').innerHTML = '<article class="rf-res s-' + (cls || 'ok') + '"><span class="rf-code">Item ' + esc(r.it) + (r.nk && r.nbs ? ' · NBS ' + esc(r.nbs) : '') + '</span>' +
            '<h3>' + esc(r.di || '') + (r.dn && r.nk ? ': ' + esc(r.dn) : '') + '</h3><div class="rf-badges">' + badges + '</div>' +
            '<div class="rf-kpis"><div class="rf-kpi"><b>' + kpiP + '</b><span>IBS + CBS efetivos em ' + S.ano + '</span></div><div class="rf-kpi"><b>' + esc(varia ? 'Varia' : r.cc) + '</b><span>cClassTrib</span></div><div class="rf-kpi"><b>' + esc(redTxt(r.ri)) + '</b><span>Redução ' + (r.ri === r.rc ? 'de IBS e CBS' : 'do IBS · CBS ' + esc(redTxt(r.rc))) + '</span></div></div>' +
            '<dl class="rfacts">' + fato('Tratamento', esc(r.t || '')) + fato('O que conferir', esc(ad(r.co))) + fato('Outros cClassTrib possíveis', nomesCC(r.ou, V.ccBy)) + fato('Local de incidência do IBS', esc(r.lo || '')) + fato('Base legal', esc(r.bl || '')) + fato('Itens com este NBS', esc(r.iv || '')) + '</dl>' +
            sim + cen + notas + tabNbs + '</article>';
        var tb = $('sNbsTab');
        if (tb) {
            var go = function (e) { var tr = e.target.closest('tr[data-nk]'); if (tr) { $('sNbs').value = tr.dataset.nk; consultaServ(true); } };
            tb.onclick = go; tb.onkeydown = function (e) { if (e.key === 'Enter') go(e); };
        }
    }
    function listaServicos() {
        if (!S.serv) return;
        var V = S.serv, ls = linhasLista($('sLista').value), el = $('sListaRes');
        if (!ls.length) { toast(el, 'Cole ao menos um item da LC 116 ou NBS na caixa acima.', 's-warn'); S.lista.s = []; return; }
        var c = { z: 0, p: 0, sr: 0, v: 0, conf: 0, nf: 0 };
        var rows = ls.map(function (l) {
            var d = dig(l.cod), r = d.length === 9 ? V.nbsBy[d] : d.length >= 3 && d.length <= 4 ? V.itBy[pad(d, 4)] : null, o = { cod: l.cod, nome: l.nome, valor: l.valor };
            if (!r) { o.sit = 'Código não encontrado'; o.conf = 'Sim'; c.nf++; c.conf++; return o; }
            var ef = efetivas(r.ri, r.rc);
            o.it = r.it; o.nbs = r.nk ? r.nbs : ''; o.d = r.di; o.cc = r.cc; o.co = r.co || ''; o.sit = situacao(r.ri, r.rc); o.cls = segCls(r.sg);
            o.conf = o.cls && o.cls !== 'ok' ? 'Sim' : 'Não'; if (o.conf === 'Sim') c.conf++;
            if (ef.tipo === 'normal') { o.pct = ef.ibs + ef.cbs; if (!isNaN(l.valor)) o.rs = l.valor * o.pct; if (r.ri === 1) c.z++; else if (r.ri === 0) c.sr++; else c.p++; }
            else c.v++;
            return o;
        });
        S.lista.s = rows;
        var kp = function (n, t) { return '<div class="rf-kpi"><b>' + n + '</b><span>' + t + '</span></div>'; };
        el.innerHTML = '<div class="rf-summary">' + kp(rows.length, 'Serviços') + kp(c.z, 'Alíquota zero') + kp(c.p, 'Com redução') + kp(c.sr, 'Sem redução') + kp(c.v, 'Varia ou validar') + kp(c.conf, 'Para conferir') + kp(c.nf, 'Não encontrados') + '</div>' +
            '<div class="rf-scroll"><table class="rf-table"><thead><tr><th>Item</th><th>NBS</th><th>Serviço</th><th class="n">Valor</th><th>Situação</th><th>Conferir?</th><th class="n">IBS + CBS</th><th class="n">IBS + CBS (R$)</th><th>cClassTrib</th><th>O que conferir</th></tr></thead><tbody>' +
            rows.map(function (o) { return '<tr class="t-' + (o.cls || (o.it ? 'ok' : 'alert')) + '"><td>' + esc(o.it || o.cod) + '</td><td>' + esc(o.nbs || '') + '</td><td>' + esc(o.nome || cut(o.d || '', 60)) + '</td><td class="n">' + (isNaN(o.valor) ? '—' : rs(o.valor)) + '</td><td>' + esc(o.sit) + '</td><td>' + o.conf + '</td><td class="n">' + (o.pct != null ? pct(o.pct) : '—') + '</td><td class="n">' + (o.rs != null ? rs(o.rs) : '—') + '</td><td>' + esc(o.cc || '') + '</td><td>' + esc(cut(ad(o.co), 140)) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    }

    /* ---------- CSV ---------- */
    function baixarCSV(nome, cab, linhas) {
        var f = function (x) { x = x == null ? '' : typeof x === 'number' ? String(x).replace('.', ',') : String(x); return /[;"\n\r]/.test(x) ? '"' + x.replace(/"/g, '""') + '"' : x; };
        var csv = '\ufeff' + [cab].concat(linhas).map(function (l) { return l.map(f).join(';'); }).join('\r\n');
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
        a.download = nome; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    }
    function csvLista(tipo) {
        var rows = S.lista[tipo];
        if (!rows.length) { var b = tipo === 'p' ? $('pListaGo') : $('sListaGo'); b.click(); rows = S.lista[tipo]; if (!rows.length) return; }
        baixarCSV('reforma-' + (tipo === 'p' ? 'produtos' : 'servicos') + '-' + S.ano + '.csv',
            tipo === 'p' ? ['NCM', 'Produto', 'Valor', 'Situação', 'Conferir?', 'IBS+CBS', 'IBS+CBS (R$)', 'cClassTrib', 'IS?', 'O que conferir'] : ['Item', 'NBS', 'Serviço', 'Valor', 'Situação', 'Conferir?', 'IBS+CBS', 'IBS+CBS (R$)', 'cClassTrib', 'O que conferir'],
            rows.map(function (o) {
                var base = tipo === 'p' ? [o.n || o.cod] : [o.it || o.cod, o.nbs || ''];
                return base.concat([o.nome || o.d || '', isNaN(o.valor) ? '' : o.valor, o.sit, o.conf, o.pct != null ? Math.round(o.pct * 1e6) / 1e6 : '', o.rs != null ? Math.round(o.rs * 100) / 100 : '', o.cc || '']).concat(tipo === 'p' ? [o.is || '', o.co] : [o.co]);
            }));
    }

    /* ---------- IMPOSTO SELETIVO ---------- */
    function fmtIS(k, v) {
        if (v == null || v === '') return '—';
        if (typeof v !== 'number') return esc(v);
        if (k === 'pf') return rs(v);
        if (k === 'fc' || k === 'fi') return v.toLocaleString('pt-BR', { maximumFractionDigits: 4 });
        return pct(v);
    }
    function opcoesVeic(g) {
        var arr = S.prod.veic.filter(function (r) { return r.cr === g; }), best = 0, soma = function (z) { return Math.abs(+z.a1 || 0) + Math.abs(+z.a2 || 0); };
        arr.forEach(function (z, i) { if (soma(z) < soma(arr[best])) best = i; });
        return arr.map(function (r, i) { return '<option value="' + S.prod.veic.indexOf(r) + '"' + (i === best ? ' selected' : '') + '>' + esc(r.op) + '</option>'; }).join('');
    }
    function montarIS() {
        var P = S.prod, cols = [['cod', 'Cód.'], ['cat', 'Categoria'], ['ncm', 'NCM'], ['ai', 'Alíq. inicial'], ['fc', 'Fator'], ['af', 'Alíq. final'], ['pf', 'Parcela fixa'], ['fi', 'Fator na importação'], ['aim', 'Alíq. na importação'], ['obs', 'Observações']];
        $('isTab').innerHTML = '<thead><tr>' + cols.map(function (c) { return '<th' + (/ai|fc|af|pf|fi|aim/.test(c[0]) && c[0] !== 'cat' ? ' class="n"' : '') + '>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
            P.is.map(function (r) { return '<tr>' + cols.map(function (c) { return '<td' + (/^(ai|fc|af|pf|fi|aim)$/.test(c[0]) ? ' class="n"' : '') + '>' + (/^(cod|cat|ncm|obs)$/.test(c[0]) ? esc(r[c[0]] || '') : fmtIS(c[0], r[c[0]])) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
        $('isNotas').hidden = !P.notasIS.length;
        $('isNotas').innerHTML = P.notasIS.map(function (n) { return '<p>' + esc(n) + '</p>'; }).join('');
        var grupos = [], seen = {};
        P.veic.forEach(function (r) { if (!seen[r.cr]) { seen[r.cr] = 1; grupos.push(r.cr); } });
        $('vCrit').innerHTML = grupos.map(function (g, gi) {
            return '<div class="sn-calc-col"><label class="sn-calc-label" for="vc' + gi + '">' + esc(g) + '</label><select id="vc' + gi + '" class="sn-calc-input" data-g="' + esc(g) + '">' +
                opcoesVeic(g) + '</select></div>';
        }).join('');
    }
    function calcVeic() {
        var P = S.prod, row = P.isBy[$('vTipo').value], pass = $('vTipo').value === 'IS10', v = parseVal($('vValor').value);
        if (!row || typeof row.ai !== 'number') { toast($('vRes'), 'Parâmetros do veículo indisponíveis.', 's-err'); return; }
        var adj = 0, det = [];
        $('vCrit').querySelectorAll('select').forEach(function (s) { var rec = P.veic[+s.value], a = pass ? rec.a1 : rec.a2; a = typeof a === 'number' ? a : 0; adj += a; det.push([esc(s.dataset.g) + ': ' + esc(rec.op), (a >= 0 ? '+' : '') + (a * 100).toLocaleString('pt-BR', { maximumFractionDigits: 3 }) + ' p.p.']); });
        var ini = Math.max(0, row.ai + adj), imp = $('vImp').value === '1', fim = ini * row.fc * (imp ? (row.fi || 1) : 1);
        var zero = $('vIsento').value === '1'; if (zero) fim = 0;
        var linhas = [['Alíquota inicial de ' + esc(row.cat.toLowerCase()), pct(row.ai)]].concat(det, [['Alíquota inicial ajustada', pct(ini)], ['Fator de conversão', String(row.fc).replace('.', ',')]]);
        if (imp) linhas.push(['Fator de importação', String(row.fi).replace('.', ',')]);
        if (zero) linhas.push(['Hipótese de alíquota zero', 'Alíquota zero']);
        var tot = ['Alíquota final do IS', pct(fim)], extra = '';
        if (!isNaN(v) && v > 0) extra = '<p class="rf-note">Sobre ' + rs(v) + ': IS de <strong>' + rs(v * fim) + '</strong>. O IS entra na base do IBS e da CBS (veja a aba Produtos, NCM 8703).</p>';
        $('vRes').innerHTML = '<article class="rf-res s-ok">' + simRows(linhas, tot).replace('<caption>Simulação</caption>', '<caption>Composição da alíquota</caption>') + extra + '<p class="rf-note">Caminhão com peso bruto de 3.500 kg ou mais não paga IS. Confira os anexos da MP 1.399/2026 para a sua versão do veículo.</p></article>';
    }

    /* ---------- COMBUSTÍVEIS ---------- */
    function montarComb() {
        var P = S.prod, cab = P.comb.cab || {}, per = periodos();
        $('cbTab').innerHTML = '<thead><tr><th>Combustível</th><th>NCM</th><th>Unidade</th><th class="n">' + esc(cab.p1 || 'CBS') + '</th><th class="n">' + esc(cab.p2 || 'CBS') + '</th><th class="n">IBS</th></tr></thead><tbody>' +
            P.comb.map(function (c) { return '<tr><td>' + esc(c.cb) + (c.obs ? '<br><small>' + esc(c.obs) + '</small>' : '') + '</td><td>' + esc(c.ncm || '') + '</td><td>' + esc(c.un) + '</td><td class="n">' + (typeof c.p1 === 'number' ? rs(c.p1) : esc(c.p1 || '—')) + '</td><td class="n">' + (typeof c.p2 === 'number' ? rs(c.p2) : esc(c.p2 || '—')) + '</td><td class="n">' + (typeof c.ibs === 'number' ? pct(c.ibs) : '—') + '</td></tr>'; }).join('') + '</tbody>';
        $('cbNotas').innerHTML = '<p>Cobrada uma única vez na cadeia, por litro ou kg, e não sobre o preço. O IBS incide sobre o valor da operação. Fonte: ' + esc((P.ref && P.ref.linhaRef) || 'planilha') + '.</p>';
        $('cbSel').innerHTML = P.comb.map(function (c, i) { return '<option value="' + i + '">' + esc(c.cb) + ' (por ' + esc(c.un) + ')</option>'; }).join('');
        $('cbPer').innerHTML = per.map(function (p) { return '<option value="' + p.v + '">' + esc(p.t) + '</option>'; }).join(''); $('cbPer').value = 'p2';
        var upd = function () { var c = P.comb[+$('cbSel').value]; $('cbQtdL').textContent = 'Quantidade (' + (c ? c.un + 's' : 'unidades') + ')'; };
        $('cbSel').onchange = upd; upd();
    }
    function calcComb() {
        var c = S.prod.comb[+$('cbSel').value], q = parseVal($('cbQtd').value), v = parseVal($('cbVal').value), u = c && c[$('cbPer').value];
        if (!c || typeof u !== 'number' || isNaN(q) || q < 0) { toast($('cbRes'), 'Informe a quantidade e escolha o combustível e o período.', 's-warn'); return; }
        var cbs = q * u, ibsR = typeof S.ovr.ibs === 'number' ? S.ovr.ibs : (typeof c.ibs === 'number' ? c.ibs : getTaxas().ibs), ibs = isNaN(v) ? 0 : v * ibsR;
        var linhas = [['Quantidade', q.toLocaleString('pt-BR') + ' ' + esc(c.un) + '(s)'], ['CBS por ' + esc(c.un), rs(u)], ['CBS total (quantidade × valor fixo)', rs(cbs)]];
        if (!isNaN(v)) linhas.unshift(['Valor da operação', rs(v)]), linhas.push(['IBS (' + pct(ibsR) + ' sobre o valor)', rs(ibs)]);
        $('cbRes').innerHTML = '<article class="rf-res s-ok">' + simRows(linhas, ['Total de CBS' + (isNaN(v) ? '' : ' + IBS'), rs(cbs + ibs)]) + (isNaN(v) ? '<p class="rf-note">Informe o valor da operação para incluir o IBS.</p>' : '') + '</article>';
    }

    /* ---------- PESQUISAR TABELAS ---------- */
    var DS = {
        ncm: { get: function () { return S.prod.ncm; }, cols: [['n', 'NCM'], ['d', 'Descrição'], ['cc', 'cClassTrib'], ['t', 'Tratamento'], ['ri', 'Red. IBS', 'p'], ['rc', 'Red. CBS', 'p'], ['sg', 'Segurança'], ['is', 'IS']], idx: function (r) { return r.n + ' ' + r.d + ' ' + (r.h || '') + ' ' + (r.t || ''); }, red: 1, sg: 1, is: 1, open: 'ncm' },
        srv: { get: function () { return S.serv.tab; }, cols: [['it', 'Item'], ['di', 'Descrição do item'], ['nbs', 'NBS'], ['dn', 'Descrição do NBS'], ['cc', 'cClassTrib'], ['ri', 'Red. IBS', 'p'], ['rc', 'Red. CBS', 'p'], ['sg', 'Segurança']], idx: function (r) { return r.it + ' ' + r.di + ' ' + r.nbs + ' ' + (r.dn || '') + ' ' + (r.t || ''); }, red: 1, sg: 1, open: 'srv' },
        cc: { get: function () { return S.prod.cc; }, cols: [['cc', 'cClassTrib'], ['cst', 'CST'], ['nome', 'Nome'], ['desc', 'Descrição'], ['ri', 'Red. IBS', 'p'], ['rc', 'Red. CBS', 'p'], ['bl', 'Base legal']], idx: function (r) { return r.cc + ' ' + (r.nome || '') + ' ' + (r.desc || ''); }, red: 1 },
        ccs: { get: function () { return S.serv.cc; }, cols: [['cc', 'cClassTrib'], ['cst', 'CST'], ['nome', 'Nome'], ['desc', 'Descrição'], ['ri', 'Red. IBS', 'p'], ['rc', 'Red. CBS', 'p'], ['bl', 'Base legal']], idx: function (r) { return r.cc + ' ' + (r.nome || '') + ' ' + (r.desc || ''); }, red: 1 },
        red: { get: function () { return S.serv.red; }, cols: [['r', 'Redução'], ['cc', 'cClassTrib'], ['q', 'Quem / serviço'], ['co', 'Condição'], ['art', 'Artigo ou anexo'], ['qt', 'Serviços na tabela'], ['sg', 'Segurança']], idx: function (r) { return r.r + ' ' + (r.q || '') + ' ' + (r.co || ''); }, sg: 1 }
    };
    function montarFiltros() {
        var ds = DS[$('qDs').value];
        $('qF1').parentNode.hidden = !ds.red; $('qF2').parentNode.hidden = !ds.sg; $('qF3Box').hidden = !ds.is;
        $('qF1').innerHTML = '<option value="">Todas</option><option value="100">Alíquota zero (100%)</option><option value="60">Redução de 60%</option><option value="30">Redução de 30%</option><option value="0">Sem redução</option><option value="esp">Monofásica ou imune</option><option value="outra">Outras ou a validar</option>';
        var vals = {}; (ds.sg ? ds.get() : []).forEach(function (r) { if (r.sg) vals[r.sg] = 1; });
        $('qF2').innerHTML = '<option value="">Todas</option>' + Object.keys(vals).map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('');
        $('qF3').value = '';
    }
    function filtrar() {
        var ds = DS[$('qDs').value], q = RD.norm($('qTxt').value), toks = q ? q.split(' ') : [], f1 = ds.red ? $('qF1').value : '', f2 = ds.sg ? $('qF2').value : '', f3 = ds.is ? $('qF3').value : '';
        return ds.get().filter(function (r) {
            if (f1 && redClasse(r.ri) !== f1) return false;
            if (f2 && r.sg !== f2) return false;
            if (f3 && r.is !== f3) return false;
            if (toks.length) { if (!r._q) r._q = RD.norm(ds.idx(r)); for (var i = 0; i < toks.length; i++) if (r._q.indexOf(toks[i]) < 0) return false; }
            return true;
        });
    }
    function buscarTabela(reset) {
        if (!S.prod || !S.serv) return;
        if (reset === 'filtros') montarFiltros();
        if (reset) S.qPage = 0;
        var ds = DS[$('qDs').value], rows = filtrar(), PG = 25, tot = Math.max(1, Math.ceil(rows.length / PG));
        S.qRows = rows; if (S.qPage >= tot) S.qPage = tot - 1;
        $('qCount').textContent = rows.length.toLocaleString('pt-BR') + ' resultado' + (rows.length === 1 ? '' : 's');
        var tab = $('qTab');
        tab.innerHTML = '<thead><tr>' + ds.cols.map(function (c) { return '<th' + (c[2] === 'p' ? ' class="n"' : '') + '>' + c[1] + '</th>'; }).join('') + '</tr></thead><tbody>' +
            (rows.length ? rows.slice(S.qPage * PG, S.qPage * PG + PG).map(function (r, i) {
                var ix = S.qPage * PG + i;
                return '<tr data-i="' + ix + '"' + (ds.open ? ' tabindex="0"' : '') + ' class="t-' + (segCls(r.sg) || 'ok') + '">' + ds.cols.map(function (c) { var v = r[c[0]]; return '<td' + (c[2] === 'p' ? ' class="n"' : '') + ' title="' + (typeof v === 'string' && v.length > 120 ? esc(v) : '') + '">' + (c[2] === 'p' ? esc(redTxt(v)) : esc(cut(v == null ? '' : v, 120))) + '</td>'; }).join('') + '</tr>';
            }).join('') : '<tr><td colspan="' + ds.cols.length + '">Nada encontrado com esses filtros.</td></tr>') + '</tbody>';
        tab.classList.toggle('rf-click', !!ds.open);
        $('qPg').textContent = 'Página ' + (S.qPage + 1) + ' de ' + tot;
        $('qPrev').disabled = S.qPage === 0; $('qNext').disabled = S.qPage >= tot - 1;
    }
    function abrirLinha(e) {
        var tr = e.target.closest('tr[data-i]'); if (!tr) return;
        var ds = DS[$('qDs').value], r = S.qRows[+tr.dataset.i];
        if (ds.open === 'ncm') { setTab('produtos'); setSub($('rf-produtos'), 'p-consulta'); $('pBusca').value = r.n; S.pSel = { r: r, txt: r.n }; consultaNcm(); $('rfTabs').scrollIntoView({ behavior: 'smooth' }); }
        if (ds.open === 'srv') { setTab('servicos'); setSub($('rf-servicos'), 's-consulta'); $('sBusca').value = r.nbs; S.sSel = { r: { row: r, ik: r.ik }, txt: r.nbs }; consultaServ(); $('rfTabs').scrollIntoView({ behavior: 'smooth' }); }
    }

    /* ---------- LEIA-ME ---------- */
    function montarLeia() {
        var P = S.prod, V = S.serv;
        $('leiaProd').innerHTML = P.leia.map(function (x) { return '<dt>' + esc(x.t) + '</dt><dd>' + linkify(x.x) + '</dd>'; }).join('');
        $('leiaServ').innerHTML = V.leia.map(function (x) { return '<dt>' + esc(x.t) + '</dt><dd>' + linkify(x.x) + '</dd>'; }).join('');
        var seg = {}; [P.ref.seg, V.ref.seg].forEach(function (o) { for (var k in (o || {})) if (!seg[k]) seg[k] = o[k]; });
        $('leiaLegenda').innerHTML = Object.keys(seg).map(function (k) { return '<div>' + badge(k, segCls(k)) + '<span>' + esc(seg[k]) + '</span></div>'; }).join('');
        var tr = P.params.transicao || [];
        $('leiaTrans').innerHTML = '<thead><tr><th>Ano</th><th>CBS</th><th>IBS</th><th>ICMS e ISS</th><th>Situação</th></tr></thead><tbody>' +
            tr.map(function (x) { return '<tr><td>' + esc(x.ano) + '</td><td>' + esc(x.cbs) + '</td><td>' + esc(x.ibs || '') + '</td><td>' + esc(x.icms) + '</td><td>' + esc(x.sit || '') + '</td></tr>'; }).join('') + '</tbody>';
        $('leiaNotas').textContent = [P.params.nota, V.params.iss].filter(Boolean).join(' ');
    }

    /* ---------- cabeçalho: ano, alíquotas, números ---------- */
    function montarTopo() {
        var P = S.prod, V = S.serv, anos = (P.params.anos || []).map(function (a) { return a.ano; });
        $('rfAno').innerHTML = anos.map(function (a) { return '<option value="' + a + '">' + a + (a === 2026 ? ' (ano de teste)' : '') + '</option>'; }).join('');
        S.ano = S.ano || P.params.anoPadrao || anos[anos.length - 1]; $('rfAno').value = S.ano;
        $('rfAno').onchange = function () { S.ano = this.value; S.ovr = {}; atualizarTaxas(); refazer(); };
        atualizarTaxas();
        var com = P.ncm.filter(function (r) { return typeof r.ri === 'number' && r.ri > 0; }).length;
        var st = [[P.ncm.length.toLocaleString('pt-BR'), 'códigos NCM na tabela'], [V.tab.length.toLocaleString('pt-BR'), 'combinações de item da LC 116 e NBS'], [com.toLocaleString('pt-BR'), 'NCM com redução ou alíquota zero'], [P.is.length, 'categorias do Imposto Seletivo']];
        $('rfStats').innerHTML = st.map(function (s) { return '<div class="stat"><b>' + s[0] + '</b><span>' + s[1] + '</span></div>'; }).join('');
        var datas = [P.ref.dataRef && 'produtos: ' + P.ref.dataRef, V.ref.dataRef && 'serviços: ' + V.ref.dataRef].filter(Boolean).join(' · ');
        $('rfRef').textContent = datas ? 'Dados conferidos em ' + datas + '. Valores estimados.' : 'Valores estimados. Não substituem a análise de um contador.';
        if (P.ref.aviso) $('rfAviso').textContent = P.ref.aviso.replace(/^Material de apoio\.\s*/i, '');
        [['rf-produtos', P], ['rf-servicos', V]].forEach(function (x) {
            var m = (x[1].ref.menu || []).filter(function (i) { return /^consulta/i.test(i.aba); })[0], el = $(x[0]).querySelector('[data-menu]');
            if (m && el) el.textContent = m.desc;
        });
    }
    function fmtIn(n) { return (n * 100).toLocaleString('pt-BR', { maximumFractionDigits: 4 }); }
    function notaTopo() {
        var tx = getTaxas();
        $('rfAnoNota').textContent = (tx.custom ? 'Alíquotas alteradas por você: é uma simulação, não são as oficiais do ano. ' : tx.fonte + ' ') +
            (isVigente() ? '' : 'O Imposto Seletivo não está sendo cobrado nesta simulação.');
        $('rfReset').hidden = !tx.custom && !S.ovr.is;
    }
    function atualizarTaxas() {
        var tx = getTaxas();
        $('rfRates').innerHTML =
            '<label>CBS (%)<input id="rfCbs" class="sn-calc-input" type="text" inputmode="decimal" value="' + fmtIn(tx.cbs) + '" aria-describedby="rfAnoNota"></label>' +
            '<label>IBS (%) estadual + municipal<input id="rfIbs" class="sn-calc-input" type="text" inputmode="decimal" value="' + fmtIn(tx.ibs) + '" aria-describedby="rfAnoNota"></label>' +
            '<label>Imposto Seletivo<select id="rfIs" class="sn-calc-input"><option value="">Conforme o ano</option><option value="sim">Cobrar</option><option value="nao">Não cobrar</option></select></label>' +
            '<button type="button" class="chip" id="rfReset">Restaurar padrão do ano</button>';
        $('rfIs').value = S.ovr.is || '';
        var aplicar = debounce(function () { refazer(); }, 250);
        [['rfCbs', 'cbs'], ['rfIbs', 'ibs']].forEach(function (x) {
            $(x[0]).addEventListener('input', function () {
                var n = parseVal(this.value);
                if (!isNaN(n) && n >= 0 && n <= 100) { S.ovr[x[1]] = n / 100; this.removeAttribute('aria-invalid'); } else this.setAttribute('aria-invalid', 'true');
                notaTopo(); aplicar();
            });
            $(x[0]).addEventListener('blur', function () { if (!this.getAttribute('aria-invalid')) this.value = fmtIn(getTaxas()[x[1]]); });
        });
        $('rfIs').addEventListener('change', function () { S.ovr.is = this.value || undefined; notaTopo(); refazer(); });
        $('rfReset').addEventListener('click', function () { S.ovr = {}; atualizarTaxas(); refazer(); });
        notaTopo();
    }
    function refazer() {
        if (S.pSel && $('pRes').innerHTML) consultaNcm();
        if (S.sCur && $('sRes').innerHTML) consultaServ(true);
        if (S.lista.p.length) listaProdutos();
        if (S.lista.s.length) listaServicos();
    }

    /* ---------- eventos ---------- */
    function ligar() {
        document.querySelectorAll('[data-rf]').forEach(function (b) { b.addEventListener('click', function () { setTab(b.dataset.rf); }); });
        document.querySelectorAll('.rf-sub').forEach(function (g) { g.addEventListener('click', function (e) { var b = e.target.closest('[data-sub]'); if (b) setSub(g.parentNode, b.dataset.sub); }); });
        document.querySelectorAll('[data-print]').forEach(function (b) { b.addEventListener('click', function () { window.print(); }); });

        bindSug($('pBusca'), $('pSug'), sugNcm, function (r, reset) { if (reset) { S.pSel = null; return; } $('pBusca').value = r.n; S.pSel = { r: r, txt: r.n }; consultaNcm(); }, consultaNcm);
        $('pCalc').onclick = consultaNcm;
        ['pValor', 'pQtd'].forEach(function (id) { $(id).addEventListener('input', debounce(function () { if (S.pSel && $('pRes').innerHTML) consultaNcm(); }, 250)); });
        ['pOp', 'pPer'].forEach(function (id) { $(id).addEventListener('change', function () { if (S.pSel && $('pRes').innerHTML) consultaNcm(); }); });
        $('pLimpa').onclick = function () { $('pBusca').value = ''; $('pValor').value = '1.000,00'; $('pRes').innerHTML = ''; $('pFuel').hidden = true; S.pSel = null; $('pBusca').focus(); };
        $('pListaGo').onclick = listaProdutos; $('pListaLimpa').onclick = function () { $('pLista').value = ''; $('pListaRes').innerHTML = ''; S.lista.p = []; }; $('pListaCsv').onclick = function () { csvLista('p'); };

        bindSug($('sBusca'), $('sSug'), sugServ, function (r, reset) {
            if (reset) { S.sSel = null; return; }
            var rr = r.nk ? { row: r, ik: r.ik } : { ik: r.it }; $('sBusca').value = r.nk ? r.nbs : r.it; S.sSel = { r: rr, txt: $('sBusca').value }; consultaServ();
        }, consultaServ);
        $('sCalc').onclick = function () { consultaServ(); };
        $('sNbs').addEventListener('change', function () { consultaServ(true); });
        ['sValor'].forEach(function (id) { $(id).addEventListener('input', debounce(function () { if (S.sCur && $('sRes').innerHTML) consultaServ(true); }, 250)); });
        $('sRed').addEventListener('change', function () { if (S.sCur && $('sRes').innerHTML) consultaServ(true); });
        $('sLimpa').onclick = function () { $('sBusca').value = ''; $('sValor').value = '10.000,00'; $('sRed').value = ''; $('sRes').innerHTML = ''; $('sNbsBox').hidden = true; S.sSel = null; S.sCur = null; $('sBusca').focus(); };
        $('sListaGo').onclick = listaServicos; $('sListaLimpa').onclick = function () { $('sLista').value = ''; $('sListaRes').innerHTML = ''; S.lista.s = []; }; $('sListaCsv').onclick = function () { csvLista('s'); };

        $('vCalc').onclick = calcVeic;
        $('vLimpa').onclick = function () { montarIS(); $('vValor').value = ''; $('vImp').value = '0'; $('vIsento').value = '0'; $('vRes').innerHTML = ''; };
        $('cbCalc').onclick = calcComb;
        $('cbLimpa').onclick = function () { $('cbQtd').value = '1.000'; $('cbVal').value = '6.000,00'; $('cbRes').innerHTML = ''; };

        $('qDs').onchange = function () { buscarTabela('filtros'); };
        $('qTxt').addEventListener('input', debounce(function () { buscarTabela(true); }, 200));
        ['qF1', 'qF2', 'qF3'].forEach(function (id) { $(id).onchange = function () { buscarTabela(true); }; });
        $('qPrev').onclick = function () { S.qPage--; buscarTabela(); }; $('qNext').onclick = function () { S.qPage++; buscarTabela(); };
        $('qTab').addEventListener('click', abrirLinha);
        $('qTab').addEventListener('keydown', function (e) { if (e.key === 'Enter') abrirLinha(e); });
        $('qCsv').onclick = function () {
            var ds = DS[$('qDs').value];
            baixarCSV('reforma-' + $('qDs').value + '.csv', ds.cols.map(function (c) { return c[1]; }), S.qRows.slice(0, 20000).map(function (r) { return ds.cols.map(function (c) { return r[c[0]] == null ? '' : r[c[0]]; }); }));
        };
    }

    /* ---------- início ---------- */
    function iniciar() {
        var load = $('rfLoad');
        getJSON(BASE + 'config.json').catch(function () { return {}; }).then(function (c) { S.cfg = c || {}; })
            .then(function () { return Promise.all([carregar('produtos'), carregar('servicos')]); })
            .then(function (r) {
                S.prod = prepProd(r[0]); S.serv = prepServ(r[1]);
                montarTopo(); montarIS(); montarComb(); montarLeia(); montarFiltros(); ligar();
                load.hidden = true;
                var h = (location.hash || '').replace('#', '');
                setTab(['produtos', 'servicos', 'is', 'combustiveis', 'tabelas', 'leia-me'].indexOf(h) > -1 ? h : 'produtos', true);
                var qs = new URLSearchParams(location.search);
                if (qs.get('ncm')) { $('pBusca').value = qs.get('ncm'); consultaNcm(); }
            })
            .catch(function (e) {
                load.className = 'empty err';
                load.textContent = 'Não foi possível carregar a base de dados agora. Atualize a página ou tente novamente em instantes.';
                if (window.console) console.error(e);
            });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
