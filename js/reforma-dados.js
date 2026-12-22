/* Reforma Tributária: leitura das planilhas.
   Usado em 3 lugares, sempre com a mesma regra:
   1) editor-reforma.html  -> transforma o .xlsx (baixado do Google Drive) em arquivos JSON;
   2) reforma-tributaria.html -> lê os JSON (e, se ligado, as abas publicadas no Google Drive);
   3) testes.
   As colunas são achadas pelo NOME do cabeçalho, então reordenar colunas na planilha não quebra nada. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.ReformaDados = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    function norm(s) {
        return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
            .toLowerCase().replace(/\s+/g, ' ').trim();
    }
    function txt(v) { return v == null ? '' : String(v).trim(); }

    /* número de verdade, "60%", "0,6", "1.234,56" -> número; qualquer outra coisa volta como texto.
       tracoZero: na planilha o zero das reduções aparece como "-". */
    function num(v, tracoZero) {
        if (typeof v === 'number') return v;
        var s = txt(v);
        if (!s) return null;
        if (/^[-–—]$/.test(s)) return tracoZero ? 0 : null;
        var pct = /%$/.test(s), t = s.replace(/%$/, '').replace(/\s/g, '');
        if (!/^-?[\d.,]+$/.test(t)) return s;
        if (t.indexOf(',') > -1) t = t.replace(/\./g, '').replace(',', '.');
        var n = parseFloat(t);
        if (isNaN(n)) return s;
        return pct ? n / 100 : n;
    }

    /* CSV (Google Drive "Publicar na web") -> matriz de linhas */
    function parseCSV(texto) {
        var rows = [], row = [], cell = '', q = false, i, c;
        for (i = 0; i < texto.length; i++) {
            c = texto[i];
            if (q) {
                if (c === '"') { if (texto[i + 1] === '"') { cell += '"'; i++; } else q = false; }
                else cell += c;
            } else if (c === '"') q = true;
            else if (c === ',') { row.push(cell); cell = ''; }
            else if (c === '\n' || c === '\r') {
                if (c === '\r' && texto[i + 1] === '\n') i++;
                row.push(cell); rows.push(row); row = []; cell = '';
            } else cell += c;
        }
        if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
        return rows;
    }

    /* spec: { chave: [regex do cabeçalho, tipo('t' texto | 'n' número ou texto | 'z' igual 'n' mas "-" vale 0), obrigatória?] } */
    function lerTabela(rows, spec, valida) {
        var chaves = Object.keys(spec), hi = -1, map = null, i, k, j;
        for (i = 0; i < rows.length && hi < 0; i++) {
            var cab = (rows[i] || []).map(norm), m = {}, ok = true;
            for (k = 0; k < chaves.length; k++) {
                var s = spec[chaves[k]], achou = -1;
                for (j = 0; j < cab.length; j++) if (s[0].test(cab[j]) && !usada(m, j)) { achou = j; break; }
                if (achou < 0) { if (s[2]) { ok = false; break; } } else m[chaves[k]] = achou;
            }
            if (ok && Object.keys(m).length) { hi = i; map = m; }
        }
        var out = [];
        out.cab = {};
        if (hi < 0) return out;
        for (k in map) out.cab[k] = txt(rows[hi][map[k]]);
        for (i = hi + 1; i < rows.length; i++) {
            var r = rows[i] || [];
            if (!r.some(function (x) { return txt(x) !== ''; })) { if (out.length) break; else continue; }
            var rec = {}, vazio = true;
            for (k in map) {
                var v = r[map[k]], t = spec[k][1] || 't', val;
                if (t === 't') { val = txt(v); if (val === '') val = null; }
                else val = num(v, t === 'z');
                if (val !== null && val !== '') { rec[k] = val; vazio = false; }
            }
            if (vazio) continue;
            if (valida && !valida(rec)) continue;
            out.push(rec);
        }
        return out;
    }
    function usada(m, j) { for (var k in m) if (m[k] === j) return true; return false; }

    function aba(sheets, re) {
        for (var n in sheets) if (re.test(norm(n))) return sheets[n];
        return null;
    }
    function primeirosTextos(rows, max) {
        var r = [];
        (rows || []).slice(0, 8).forEach(function (l) { (l || []).forEach(function (c) { if (txt(c) && r.length < max) r.push(txt(c)); }); });
        return r;
    }

    function lerInicio(rows) {
        var t = primeirosTextos(rows, 3), menu = [], seg = {}, aviso = '';
        (rows || []).forEach(function (l) {
            l = (l || []).filter(function (x) { return txt(x) !== ''; });
            var a = txt(l[0]), b = txt(l[1]), c = txt(l[2]);
            if (/►/.test(a) && b) menu.push({ aba: a.replace(/\s*►\s*/, ''), desc: b });
            if (/^(lista oficial|mapeamento proprio|regra geral|validar com o contador)/.test(norm(a)) && c) seg[a] = c;
            if (/^material de apoio/i.test(a)) aviso = a;
        });
        var ref = (t[2] || '');
        var d = ref.match(/conferidos em (\d{2}\/\d{2}\/\d{4})/i);
        return { titulo: t[0] || '', subtitulo: t[1] || '', linhaRef: ref, dataRef: d ? d[1] : '', menu: menu, seg: seg, aviso: aviso };
    }
    function lerLeia(rows) {
        var out = [];
        (rows || []).forEach(function (l) {
            l = (l || []).filter(function (x) { return txt(x) !== ''; });
            var a = txt(l[0]), b = txt(l[1]);
            if (a && b && !/^leia-me/i.test(a) && !/◄/.test(b)) out.push({ t: a, x: b });
        });
        return out;
    }
    function lerParametros(rows) {
        var anos = lerTabela(rows, {
            ano: [/^ano$/, 'n', true], cbsRef: [/^cbs de referencia/, 'n', true], cbs: [/^cbs padrao/, 'n', true],
            ibs: [/^ibs padrao/, 'n', true], fonte: [/^fonte/, 't']
        }, function (r) { return /^\d{4}$/.test(String(r.ano)); });
        var trans = lerTabela(rows, {
            ano: [/^ano$/, 't', true], cbs: [/^cbs$/, 't', true], ibs: [/^ibs$/, 't'], icms: [/^icms/, 't', true], sit: [/^situacao/, 't']
        }, function (r) { return /^\d{4}$/.test(String(r.ano)); });
        var nota = '', padrao = 2027, iss = '';
        (rows || []).forEach(function (l) {
            l = (l || []).filter(function (x) { return txt(x) !== ''; });
            var a = txt(l[0]);
            if (/^compras governamentais/i.test(a)) nota = a;
            if (/^ano de referencia/.test(norm(a)) && typeof num(l[1]) === 'number') padrao = num(l[1]);
            if (/^iss/i.test(a) && txt(l[1])) iss = a + ': ' + txt(l[1]) + '. ' + txt(l[2]);
        });
        return { anoPadrao: padrao, anos: anos, transicao: trans, nota: nota, iss: iss };
    }
    function lerNotasRodape(rows, depoisDe) {
        var ativo = false, out = [];
        (rows || []).forEach(function (l) {
            var a = txt((l || []).filter(function (x) { return txt(x) !== ''; })[0]);
            if (depoisDe.test(norm(a))) ativo = true;
            else if (ativo && a.length > 60 && !/^IS\d+$/.test(a)) out.push(a);
        });
        return out;
    }

    var SP = {
        ncm: {
            n: [/^ncm$/, 't', true], d: [/^descricao$/, 't', true], cst: [/^cst$/, 't'], cc: [/^cclasstrib$/, 't', true],
            t: [/^tratamento$/, 't'], ri: [/^reducao ibs$/, 'z'], rc: [/^reducao cbs$/, 'z'], fx: [/^cbs fixa/, 'n'],
            sg: [/^seguranca/, 't'], co: [/^condicao/, 't'], ou: [/^outros cclasstrib/, 't'], is: [/^sujeito ao is/, 't'],
            ci: [/^cod\. is$/, 't'], ai: [/^aliquota is$/, 'n'], io: [/^is . observacoes/, 't'], bl: [/^base legal ibs/, 't'],
            h: [/^descricao completa/, 't']
        },
        enq: {
            n: [/^ncm$/, 't', true], dn: [/^descricao da ncm/, 't'], cc: [/^cclasstrib$/, 't', true], t: [/^tratamento$/, 't'],
            ri: [/^reducao ibs$/, 'z'], rc: [/^reducao cbs$/, 'z'], si: [/^situacao$/, 't', true], pr: [/^produto conforme/, 't'],
            co: [/^condicao$/, 't'], ex: [/^excecao$/, 't'], bl: [/^base legal$/, 't'], or: [/^origem/, 't']
        },
        is: {
            cod: [/^cod\.?$/, 't', true], cat: [/^categoria$/, 't', true], ncm: [/^ncm$/, 't'], ai: [/^aliquota inicial/, 'n'],
            fc: [/^fator de conversao/, 'n'], af: [/^aliquota final/, 'n'], pf: [/^parcela fixa/, 'n'], fi: [/^fator na importacao/, 'n'],
            aim: [/^aliquota na importacao/, 'n'], obs: [/^observacoes/, 't']
        },
        veic: { cr: [/^criterio$/, 't', true], op: [/^opcao$/, 't', true], a1: [/^ajuste . posicao 87/, 'n', true], a2: [/^ajuste . picapes/, 'n', true] },
        comb: {
            cb: [/^combustivel$/, 't', true], ncm: [/^ncm usada/, 't'], un: [/^unidade$/, 't', true], p1: [/^cbs de /, 'n', true],
            p2: [/^cbs a partir/, 'n', true], ibs: [/^ibs em/, 'n'], obs: [/^observacoes/, 't']
        },
        cc: {
            cst: [/^cst$/, 't', true], dcst: [/^descricao do cst/, 't'], cc: [/^cclasstrib$/, 't', true], nome: [/^nome resumido/, 't'],
            desc: [/^descricao completa/, 't'], ri: [/^reducao ibs$/, 'z'], rc: [/^reducao cbs$/, 'z'], bl: [/^base legal/, 't'],
            nfe: [/^nf-e$/, 't'], nfce: [/^nfc-e$/, 't'], nfse: [/^nfs-e$/, 't'], cte: [/^ct-e$/, 't'], ate: [/^vigente ate/, 't'], link: [/^link/, 't']
        },
        srv: {
            it: [/^item lc 116$/, 't', true], di: [/^descricao do item/, 't'], nbs: [/^nbs$/, 't', true], dn: [/^descricao do nbs/, 't'],
            cc: [/^cclasstrib$/, 't', true], t: [/^tratamento$/, 't'], ri: [/^reducao ibs$/, 'z'], rc: [/^reducao cbs$/, 'z'],
            sg: [/^seguranca/, 't'], co: [/^condicao/, 't'], ou: [/^outros cclasstrib/, 't'], lo: [/^local de incidencia/, 't'],
            bl: [/^base legal/, 't'], iv: [/^itens da lc 116 com este nbs/, 't']
        },
        red: {
            r: [/^reducao$/, 't', true], cc: [/^cclasstrib$/, 't', true], q: [/^quem/, 't'], co: [/^condicao$/, 't'],
            art: [/^artigo/, 't'], qt: [/^servicos na tabela/, 'n'], sg: [/^seguranca$/, 't']
        }
    };
    var CHAVES = {
        ncm: ['n', 'd', 'cst', 'cc', 't', 'ri', 'rc', 'fx', 'sg', 'co', 'ou', 'is', 'ci', 'ai', 'io', 'bl', 'h'],
        enq: ['n', 'dn', 'cc', 't', 'ri', 'rc', 'si', 'pr', 'co', 'ex', 'bl', 'or'],
        is: ['cod', 'cat', 'ncm', 'ai', 'fc', 'af', 'pf', 'fi', 'aim', 'obs'],
        veic: ['cr', 'op', 'a1', 'a2'],
        comb: ['cb', 'ncm', 'un', 'p1', 'p2', 'ibs', 'obs'],
        cc: ['cst', 'dcst', 'cc', 'nome', 'desc', 'ri', 'rc', 'bl', 'nfe', 'nfce', 'nfse', 'cte', 'ate', 'link'],
        srv: ['it', 'di', 'nbs', 'dn', 'cc', 't', 'ri', 'rc', 'sg', 'co', 'ou', 'lo', 'bl', 'iv'],
        red: ['r', 'cc', 'q', 'co', 'art', 'qt', 'sg']
    };
    /* colunas de texto repetido: viram índices de um dicionário (o arquivo fica bem menor) */
    var DIC = {
        ncm: ['cst', 'cc', 't', 'sg', 'co', 'ou', 'is', 'ci', 'io', 'bl'],
        enq: ['cc', 't', 'si', 'pr', 'co', 'ex', 'bl', 'or'],
        is: [], veic: ['cr'], comb: ['un'], cc: ['cst', 'dcst', 'bl', 'nfe', 'nfce', 'nfse', 'cte'],
        srv: ['di', 'cc', 't', 'sg', 'co', 'ou', 'lo', 'bl'], red: ['r', 'cc', 'sg']
    };

    function empacotar(regs, tipo) {
        var ks = CHAVES[tipo], dk = DIC[tipo], dic = [], idx = {};
        function d(s) { if (!(s in idx)) { idx[s] = dic.length; dic.push(s); } return idx[s]; }
        var r = regs.map(function (o) {
            return ks.map(function (k) {
                var v = o[k];
                if (v === undefined || v === null) return null;
                return dk.indexOf(k) > -1 && typeof v === 'string' ? d(v) : v;
            });
        });
        var p = { k: ks, c: dk, dic: dic, r: r };
        if (regs.cab) p.cab = regs.cab;
        return p;
    }
    function desempacotar(p) {
        if (!p) return [];
        var out = p.r.map(function (l) {
            var o = {};
            for (var i = 0; i < p.k.length; i++) {
                var v = l[i];
                if (v === null) continue;
                o[p.k[i]] = p.c.indexOf(p.k[i]) > -1 && typeof v === 'number' ? p.dic[v] : v;
            }
            return o;
        });
        if (p.cab) out.cab = p.cab;
        return out;
    }

    function normalizarProdutos(sheets) {
        var ncm = lerTabela(aba(sheets, /^tabela ncm$/), SP.ncm, function (r) { return /^\d{4}/.test(r.n); });
        var is = lerTabela(aba(sheets, /^imposto seletivo$/), SP.is, function (r) { return /^IS\d+/.test(r.cod); });
        var veic = lerTabela(aba(sheets, /^calculadora veiculos$/), SP.veic);
        var comb = lerTabela(aba(sheets, /^combustiveis$/), SP.comb);
        var cc = lerTabela(aba(sheets, /^cclasstrib$/), SP.cc, function (r) { return /^\d{6}$/.test(r.cc); });
        var enq = lerTabela(aba(sheets, /^enquadramentos$/), SP.enq, function (r) { return /^\d{4}/.test(r.n); });
        var ini = lerInicio(aba(sheets, /^inicio$/));
        return {
            dados: {
                versao: 1, geradoEm: new Date().toISOString(), ref: ini,
                params: lerParametros(aba(sheets, /^parametros$/)),
                leia: lerLeia(aba(sheets, /^leia-me$/)),
                notasIS: lerNotasRodape(aba(sheets, /^imposto seletivo$/), /^cod\.?$/i),
                ncm: empacotar(ncm, 'ncm'), is: empacotar(is, 'is'), veic: empacotar(veic, 'veic'),
                comb: empacotar(comb, 'comb'), cclass: empacotar(cc, 'cc')
            },
            enquadramentos: { versao: 1, enq: empacotar(enq, 'enq') },
            contagem: { ncm: ncm.length, enq: enq.length, is: is.length, veic: veic.length, comb: comb.length, cclass: cc.length }
        };
    }
    function normalizarServicos(sheets) {
        var srv = lerTabela(aba(sheets, /^tabela completa$/), SP.srv, function (r) { return /^\d{2}\.\d{2}/.test(r.it); });
        var itens = lerTabela(aba(sheets, /^itens lc 116$/), SP.srv, function (r) { return /^\d{2}\.\d{2}/.test(r.it); });
        var red = lerTabela(aba(sheets, /^reducoes lc 214$/), SP.red);
        var cc = lerTabela(aba(sheets, /^cclasstrib$/), SP.cc, function (r) { return /^\d{6}$/.test(r.cc); });
        var ini = lerInicio(aba(sheets, /^inicio$/));
        return {
            dados: {
                versao: 1, geradoEm: new Date().toISOString(), ref: ini,
                params: lerParametros(aba(sheets, /^parametros$/)),
                leia: lerLeia(aba(sheets, /^leia-me$/)),
                tabela: empacotar(srv, 'srv'), itens: empacotar(itens, 'srv'),
                reducoes: empacotar(red, 'red'), cclass: empacotar(cc, 'cc')
            },
            contagem: { tabela: srv.length, itens: itens.length, reducoes: red.length, cclass: cc.length }
        };
    }

    /* Abas que o site precisa de cada planilha (nomes iguais aos das planilhas) */
    var ABAS = {
        produtos: ['Início', 'Tabela NCM', 'Enquadramentos', 'Imposto Seletivo', 'Calculadora Veículos', 'Combustíveis', 'cClassTrib', 'Parâmetros', 'Leia-me'],
        servicos: ['Início', 'Tabela completa', 'Itens LC 116', 'Reduções LC 214', 'cClassTrib', 'Parâmetros', 'Leia-me']
    };

    return {
        norm: norm, num: num, parseCSV: parseCSV, lerTabela: lerTabela, empacotar: empacotar, desempacotar: desempacotar,
        normalizarProdutos: normalizarProdutos, normalizarServicos: normalizarServicos, ABAS: ABAS
    };
});
