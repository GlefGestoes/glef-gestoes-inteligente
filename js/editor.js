/* =========================================
   PAINEL DO EDITOR - monta radar.json, posts.json e artigos .html
   Nada é enviado a servidor: os arquivos são gerados no seu navegador.
   ========================================= */
(function () {
    'use strict';
    var $ = function (id) { return document.getElementById(id); };
    var G = window.GlefBlog;
    var radar = null, posts = null, lastPost = null, lastIdx = null;

    function hoje() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function br(s) { var p = String(s).split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }
    function say(id, msg, kind) { var e = $(id); e.textContent = msg; e.className = 'ed-status' + (kind ? ' ' + kind : ''); }
    function download(name, text, type) {
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([text], { type: type || 'application/json' }));
        a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    }
    function val(id) { return $(id).value.trim(); }

    // ---- abas ----
    function tab(which) {
        var r = which === 'radar';
        $('panelRadar').hidden = !r; $('panelBlog').hidden = r;
        $('tabRadar').classList.toggle('active', r); $('tabBlog').classList.toggle('active', !r);
        $('tabRadar').setAttribute('aria-selected', r); $('tabBlog').setAttribute('aria-selected', !r);
    }
    $('tabRadar').addEventListener('click', function () { tab('radar'); });
    $('tabBlog').addEventListener('click', function () { tab('blog'); });

    // ---- carregar arquivos atuais (do próprio site; se falhar, pede o arquivo) ----
    function load(url, ok, fallbackId) {
        fetch(url, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(ok)
            .catch(function () { $(fallbackId).hidden = false; });
    }
    function readFile(inputId, ok) {
        $(inputId).addEventListener('change', function (e) {
            var f = e.target.files[0]; if (!f) return;
            var rd = new FileReader();
            rd.onload = function () { try { ok(JSON.parse(rd.result)); } catch (err) { alert('Este arquivo não é um JSON válido.'); } };
            rd.readAsText(f);
        });
    }

    // ================= RADAR =================
    function renderRadar() {
        var ul = $('rList'); ul.textContent = '';
        if (!radar.itens.length) { var li0 = document.createElement('li'); li0.textContent = 'Nenhuma atualização cadastrada.'; ul.appendChild(li0); }
        radar.itens.forEach(function (it, idx) {
            var li = document.createElement('li'), t = document.createElement('span');
            t.textContent = br(it.data) + ' · ' + it.titulo;
            var b = document.createElement('button'); b.type = 'button'; b.className = 'ed-del'; b.textContent = 'Remover';
            b.addEventListener('click', function () {
                if (confirm('Remover este item do Radar?\n\n' + it.titulo)) { radar.itens.splice(idx, 1); renderRadar(); say('rStatus', 'Item removido. Clique em "Baixar radar.json" e envie à pasta dados do GitHub.', 'ok'); }
            });
            li.appendChild(t); li.appendChild(b); ul.appendChild(li);
        });
    }
    function startRadar(d) { radar = (d && Array.isArray(d.itens)) ? d : { atualizado_em: hoje(), itens: [] }; $('rLoadFallback').hidden = true; renderRadar(); }
    load('/dados/radar.json', startRadar, 'rLoadFallback');
    readFile('rFile', startRadar);
    $('rBlank').addEventListener('click', function () { startRadar(null); });

    $('rAdd').addEventListener('click', function () {
        if (!radar) { say('rStatus', 'Primeiro carregue a lista atual (veja o aviso acima).', 'err'); return; }
        var titulo = val('r_titulo'), resumo = val('r_resumo'), url = val('r_url');
        if (!titulo || !resumo) { say('rStatus', 'Preencha pelo menos o título e o resumo.', 'err'); return; }
        if (!/^https:\/\//i.test(url)) { say('rStatus', 'Informe o link da fonte oficial começando com https:// (todo item do Radar precisa de fonte).', 'err'); return; }
        var item = { id: hoje() + '-' + G.slugify(titulo).slice(0, 40), data: hoje(), categoria: val('r_cat') || 'Outros', prioridade: $('r_prio').value, titulo: titulo, resumo: resumo };
        if (val('r_prazo')) item.prazo = val('r_prazo');
        [['base', 'r_base'], ['vigencia', 'r_vig'], ['publico', 'r_pub'], ['providencia', 'r_prov'], ['fonte_nome', 'r_fonte']].forEach(function (p) { if (val(p[1])) item[p[0]] = val(p[1]); });
        item.fonte_url = url;
        radar.itens.unshift(item); radar.atualizado_em = hoje();
        ['r_titulo', 'r_resumo', 'r_cat', 'r_base', 'r_vig', 'r_pub', 'r_prov', 'r_prazo', 'r_fonte', 'r_url'].forEach(function (id) { $(id).value = ''; });
        renderRadar();
        say('rStatus', 'Adicionado! Agora clique em "Baixar radar.json" e envie o arquivo para a pasta dados do GitHub.', 'ok');
    });
    $('rDownload').addEventListener('click', function () {
        if (!radar) { say('rStatus', 'Nada para baixar ainda.', 'err'); return; }
        radar.atualizado_em = hoje();
        download('radar.json', JSON.stringify(radar, null, 2) + '\n');
        say('rStatus', 'radar.json baixado. Envie para a pasta dados do repositório (substitui o atual).', 'ok');
    });

    // ================= BLOG =================
    $('b_data').value = hoje();
    var slugEdited = false;
    $('b_slug').addEventListener('input', function () { slugEdited = true; });
    $('b_titulo').addEventListener('input', function () { if (!slugEdited) $('b_slug').value = G.slugify($('b_titulo').value); });

    function renderPosts() {
        var ul = $('bList'); ul.textContent = '';
        if (!posts.length) { var li0 = document.createElement('li'); li0.textContent = 'Nenhum artigo ainda.'; ul.appendChild(li0); }
        posts.forEach(function (p, idx) {
            var li = document.createElement('li'), t = document.createElement('span');
            t.textContent = br(p.data) + ' · ' + p.titulo;
            var b = document.createElement('button'); b.type = 'button'; b.className = 'ed-del'; b.textContent = 'Tirar da lista';
            b.addEventListener('click', function () {
                if (confirm('Tirar este artigo da lista do blog?\n(O arquivo ' + p.slug + '.html continua no repositório; apague-o no GitHub se quiser.)')) {
                    posts.splice(idx, 1); renderPosts(); lastIdx = JSON.stringify(posts, null, 2) + '\n'; $('bDlIdx').disabled = false;
                    say('bStatus', 'Removido da lista. Clique em "Baixar posts.json" e envie à pasta blog.', 'ok');
                }
            });
            li.appendChild(t); li.appendChild(b); ul.appendChild(li);
        });
    }
    function startPosts(d) { posts = Array.isArray(d) ? d : []; $('bLoadFallback').hidden = true; renderPosts(); }
    load('/blog/posts.json', startPosts, 'bLoadFallback');
    readFile('bFile', startPosts);
    $('bBlank').addEventListener('click', function () { startPosts([]); });

    $('bGen').addEventListener('click', function () {
        if (!posts) { say('bStatus', 'Primeiro carregue a lista atual (veja o aviso acima).', 'err'); return; }
        var d = { titulo: val('b_titulo'), categoria: val('b_cat') || 'Geral', data: val('b_data') || hoje(), resumo: val('b_resumo'), slug: G.slugify(val('b_slug')), corpo: $('b_corpo').value };
        if (!d.titulo || !d.resumo || !d.corpo.trim()) { say('bStatus', 'Preencha título, resumo e o texto do artigo.', 'err'); return; }
        if (!d.slug) { say('bStatus', 'O nome do arquivo ficou vazio. Informe um título ou um nome.', 'err'); return; }
        var existe = posts.some(function (p) { return p.slug === d.slug; });
        if (existe && !confirm('Já existe um artigo com o nome "' + d.slug + '". Gerar de novo vai substituir o arquivo antigo (a entrada da lista também). Continuar?')) return;
        lastPost = { nome: d.slug + '.html', html: G.gerarPost(d) };
        var novo = posts.filter(function (p) { return p.slug !== d.slug; });
        novo.unshift(G.entradaIndice(d)); posts = novo; renderPosts();
        lastIdx = JSON.stringify(posts, null, 2) + '\n';
        ['bPreview', 'bDlPost', 'bDlIdx'].forEach(function (id) { $(id).disabled = false; });
        say('bStatus', 'Artigo gerado (' + G.tempoLeitura(d.corpo) + ' min de leitura). Use "Pré-visualizar" para conferir, depois baixe os 2 arquivos e envie para a pasta blog do GitHub.', 'ok');
    });
    $('bPreview').addEventListener('click', function () {
        if (!lastPost) return;
        window.open(URL.createObjectURL(new Blob([lastPost.html], { type: 'text/html' })), '_blank');
    });
    $('bDlPost').addEventListener('click', function () { if (lastPost) download(lastPost.nome, lastPost.html, 'text/html'); });
    $('bDlIdx').addEventListener('click', function () { if (lastIdx) download('posts.json', lastIdx); });
})();
