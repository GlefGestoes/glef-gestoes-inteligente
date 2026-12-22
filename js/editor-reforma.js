/* Painel: transforma as planilhas .xlsx (baixadas do Google Drive) nos arquivos JSON do site. */
(function () {
    'use strict';
    var RD = window.ReformaDados, $ = function (id) { return document.getElementById(id); };
    var gerados = {};
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

    $('edAbas').innerHTML = 'Abas da planilha de <strong>produtos</strong>: ' + RD.ABAS.produtos.map(esc).join(', ') + '.<br>Abas da planilha de <strong>serviços</strong>: ' + RD.ABAS.servicos.map(esc).join(', ') + '.';

    function ler(file) {
        return file.arrayBuffer().then(function (buf) {
            var wb = XLSX.read(buf, { type: 'array' }), sh = {};
            wb.SheetNames.forEach(function (n) { sh[n] = XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null }); });
            return sh;
        });
    }
    function tipoDe(sh) {
        var n = Object.keys(sh).map(RD.norm);
        if (n.indexOf('tabela ncm') > -1) return 'produtos';
        if (n.indexOf('tabela completa') > -1) return 'servicos';
        return null;
    }
    function faltas(sh, tipo) {
        var tem = Object.keys(sh).map(RD.norm);
        return RD.ABAS[tipo].filter(function (a) { return tem.indexOf(RD.norm(a)) < 0; });
    }
    function download(nome, obj) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([JSON.stringify(obj)], { type: 'application/json' }));
        a.download = nome; document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
    }
    function card(titulo, cls, linhas, avisos) {
        return '<article class="rf-res s-' + cls + '" style="margin-bottom:14px"><h3>' + esc(titulo) + '</h3><dl class="rfacts">' + linhas.map(function (l) { return '<dt>' + esc(l[0]) + '</dt><dd>' + esc(l[1]) + '</dd>'; }).join('') + '</dl>' + avisos.map(function (a) { return '<p class="rf-note warn">' + esc(a) + '</p>'; }).join('') + '</article>';
    }
    function processar(files) {
        gerados = {};
        var res = $('edRes'); res.innerHTML = '<p class="rf-note">Lendo as planilhas...</p>';
        var html = '';
        Promise.all(files.map(function (f) { return ler(f).then(function (sh) { return { f: f, sh: sh }; }); })).then(function (lst) {
            lst.forEach(function (x) {
                var tipo = tipoDe(x.sh);
                if (!tipo) { html += card(x.f.name, 'err', [['Resultado', 'Não reconheci esta planilha (faltam as abas "Tabela NCM" ou "Tabela completa").']], []); return; }
                var av = [], miss = faltas(x.sh, tipo);
                if (miss.length) av.push('Abas não encontradas: ' + miss.join(', ') + '.');
                if (tipo === 'produtos') {
                    var r = RD.normalizarProdutos(x.sh), c = r.contagem;
                    if (c.ncm < 5000) av.push('Poucas linhas na Tabela NCM (' + c.ncm + '). Confira se a planilha está completa.');
                    if (!c.is) av.push('Nenhuma linha lida no Imposto Seletivo.');
                    if (!c.comb) av.push('Nenhuma linha lida em Combustíveis.');
                    gerados['produtos.json'] = r.dados; gerados['enquadramentos.json'] = r.enquadramentos;
                    html += card(x.f.name + ': produtos (NCM)', av.length ? 'warn' : 'ok', [['Referência', r.dados.ref.linhaRef || '—'], ['Códigos NCM', c.ncm], ['Enquadramentos', c.enq], ['Imposto Seletivo', c.is + ' categorias'], ['Critérios de veículos', c.veic], ['Combustíveis', c.comb], ['cClassTrib', c.cclass]], av);
                } else {
                    var s = RD.normalizarServicos(x.sh), k = s.contagem;
                    if (k.tabela < 500) av.push('Poucas linhas na Tabela completa (' + k.tabela + '). Confira se a planilha está completa.');
                    if (!k.reducoes) av.push('Nenhuma linha lida em Reduções LC 214.');
                    gerados['servicos.json'] = s.dados;
                    html += card(x.f.name + ': serviços', av.length ? 'warn' : 'ok', [['Referência', s.dados.ref.linhaRef || '—'], ['Item × NBS', k.tabela], ['Itens da LC 116', k.itens], ['Reduções', k.reducoes], ['cClassTrib (NFS-e)', k.cclass]], av);
                }
            });
            res.innerHTML = html;
            var nomes = Object.keys(gerados), b = $('edBtns');
            b.hidden = !nomes.length;
            b.innerHTML = nomes.map(function (n) { return '<button class="sn-calc-btn btn-calculate" type="button" data-n="' + n + '">Baixar ' + n + '</button>'; }).join('') + (nomes.length > 1 ? '<button class="sn-calc-btn btn-print" type="button" data-n="*">Baixar todos</button>' : '');
        }).catch(function (e) { res.innerHTML = card('Erro', 'err', [['Detalhe', e && e.message || String(e)]], []); });
    }
    $('edArq').addEventListener('change', function () { var f = Array.prototype.slice.call(this.files); if (f.length) processar(f); });
    $('edBtns').addEventListener('click', function (e) {
        var b = e.target.closest('button[data-n]'); if (!b) return;
        var nomes = b.dataset.n === '*' ? Object.keys(gerados) : [b.dataset.n];
        nomes.forEach(function (n, i) { setTimeout(function () { download(n, gerados[n]); }, i * 400); });
    });
})();
