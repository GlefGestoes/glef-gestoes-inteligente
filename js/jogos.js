/* =========================================
   PÁGINA DE JOGOS - abre o jogo escolhido dentro da página.
   Para ADICIONAR um jogo novo: coloque o arquivo .html em /jogos, copie um cartão
   ("jg-card") em jogos.html e acrescente uma linha em JOGOS aqui embaixo.
   ========================================= */
(function () {
    'use strict';

    var JOGOS = {
        'rua-sem-saida': { titulo: 'Rua Sem Saída: Armadilhas', src: '/jogos/rua-sem-saida.html', dica: 'Teclado: setas ◀ ▶ para andar e ▲ (ou espaço) para pular. Celular: use os botões na tela.' },
        'rio-sem-saida': { titulo: 'Rio Sem Saída', src: '/jogos/rio-sem-saida.html', dica: 'Teclado: setas ▲ ▼ ◀ ▶ para nadar. Celular: use os botões na tela. Toque na tela do jogo para começar.' }
    };

    var player = document.getElementById('jgPlayer');
    if (!player) return;
    var frame = document.getElementById('jgFrame');
    var title = document.getElementById('jgTitle');
    var help = document.getElementById('jgHelp');
    var btnFs = document.getElementById('jgFs');
    var btnNew = document.getElementById('jgNew');
    var btnClose = document.getElementById('jgClose');
    var atual = null;

    function marcarCartao(id) {
        document.querySelectorAll('.jg-card').forEach(function (c) { c.classList.toggle('is-open', c.getAttribute('data-jogo') === id); });
    }
    function focar() {
        try { frame.focus(); frame.contentWindow.focus(); } catch (e) { /* ok */ }
    }

    function abrir(id, rolar) {
        var j = JOGOS[id]; if (!j) return;
        atual = id;
        title.textContent = j.titulo;
        help.textContent = j.dica;
        frame.title = 'Jogo: ' + j.titulo;
        btnNew.href = j.src; btnNew.target = '_blank'; btnNew.rel = 'noopener';
        player.hidden = false;
        frame.onload = focar;
        frame.src = j.src;
        marcarCartao(id);
        try { history.replaceState(null, '', '#' + id); } catch (e) { /* ok */ }
        if (rolar !== false) player.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
        setTimeout(focar, 300);
    }

    function fechar() {
        sairTelaCheia();
        frame.onload = null;
        frame.src = 'about:blank';     // para o jogo de verdade (libera processador e bateria)
        player.hidden = true;
        atual = null; marcarCartao(null);
        try { history.replaceState(null, '', location.pathname); } catch (e) { /* ok */ }
    }

    // ---- tela cheia (API nativa; no iPhone usa um modo equivalente por CSS) ----
    function emTelaCheia() { return document.fullscreenElement === player || player.classList.contains('is-fs'); }
    function atualizarRotulo() { btnFs.textContent = emTelaCheia() ? 'Sair da tela cheia' : 'Tela cheia'; }
    function entrarTelaCheia() {
        if (player.requestFullscreen) {
            player.requestFullscreen().then(atualizarRotulo).catch(function () { pseudoCheia(true); });
        } else { pseudoCheia(true); }
        setTimeout(focar, 200);
    }
    function pseudoCheia(on) {
        player.classList.toggle('is-fs', on);
        document.body.classList.toggle('jg-lock', on);
        atualizarRotulo();
    }
    function sairTelaCheia() {
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
        pseudoCheia(false);
    }
    btnFs.addEventListener('click', function () { if (emTelaCheia()) sairTelaCheia(); else entrarTelaCheia(); });
    document.addEventListener('fullscreenchange', function () { atualizarRotulo(); setTimeout(focar, 150); });

    btnClose.addEventListener('click', fechar);
    document.querySelectorAll('[data-jogo-abrir]').forEach(function (b) {
        b.addEventListener('click', function (e) { e.preventDefault(); abrir(b.getAttribute('data-jogo-abrir')); });
    });

    // link direto: jogos.html#rio-sem-saida abre o jogo
    var h = (location.hash || '').replace('#', '');
    if (JOGOS[h]) abrir(h, false);
})();
