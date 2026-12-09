/* =========================================
   CARROSSEL 3D DE CLIENTES  (HTML: <section id="clientes"> no index.html)

   - Sem ninguém mexer: gira devagar para o lado, com parallax no fundo.
   - Mouse: passe por cima (desacelera), segure e arraste.
       esquerda/direita = gira   |   cima/baixo = inclina o anel
     Ao soltar, ele continua pela inércia, volta ao nível e retoma o giro sozinho.
   - Celular: toque e segure ~0,2 s, depois arraste (rolar a página continua normal).
   - Teclado: clique no carrossel e use as setas.
   - Máximo de 5 logos. Sem nenhuma logo, a seção é ocultada.
   ========================================= */
(function () {
    'use strict';

    var CONFIG = {
        maxLogos: 5,
        autoSpeed: -12,        // graus por segundo (negativo = as logos passam para a esquerda)
        hoverFactor: 0.35,     // com o mouse por cima, anda a 35% da velocidade
        dragRot: 0.4,          // graus girados por pixel arrastado
        dragTilt: 0.22,        // graus inclinados por pixel arrastado
        baseTilt: -8,          // inclinação padrão (vista levemente de cima)
        tiltLimit: 34,         // inclinação máxima ao arrastar
        resumeDelay: 2200,     // ms parado até voltar a girar sozinho
        tiltReturnDelay: 1400, // ms até o anel voltar ao nível
        radiusFactor: 1.18,    // raio do anel = largura da logo x este fator
        maxVelocity: 360       // limite da inércia (graus por segundo)
    };

    var stage = document.getElementById('clStage');
    var ring = document.getElementById('clRing');
    if (!stage || !ring) return;

    var section = stage.closest('section');

    // ---- 1. Lê as logos do HTML (máx. 5; ignora as sem imagem) -------------
    var all = Array.prototype.slice.call(ring.querySelectorAll('.cl-card'));
    var cards = [];
    all.forEach(function (card) {
        var img = card.querySelector('img');
        var ok = img && img.getAttribute('src') && cards.length < CONFIG.maxLogos;
        if (ok) cards.push(card); else card.parentNode.removeChild(card);
    });
    if (!cards.length) {
        if (section) section.style.display = 'none';
        return;
    }
    var n = cards.length;

    // ---- 2. Monta frente e verso de cada placa -----------------------------
    function shade() { var s = document.createElement('span'); s.className = 'cl-shade'; return s; }
    cards.forEach(function (card) {
        var img = card.querySelector('img');
        var front = document.createElement('span');
        var back = document.createElement('span');
        var backImg = img.cloneNode(true);
        front.className = 'cl-face cl-front';
        back.className = 'cl-face cl-back';
        back.setAttribute('aria-hidden', 'true');
        backImg.alt = '';
        img.draggable = false;
        backImg.draggable = false;
        front.appendChild(img);
        front.appendChild(shade());
        back.appendChild(backImg);
        back.appendChild(shade());
        card.appendChild(front);
        card.appendChild(back);
    });

    // camadas de pontos do fundo (andam em velocidades diferentes = parallax)
    function addDots(selector) {
        var host = stage.querySelector(selector);
        if (!host) return null;
        var dots = document.createElement('i');
        dots.className = 'cl-dots';
        host.appendChild(dots);
        return dots;
    }
    var dotsFar = addDots('.cl-bg-far');
    var dotsNear = addDots('.cl-bg-near');
    var glow = stage.querySelector('.cl-bg-glow');

    // ---- 3. Estado ---------------------------------------------------------
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    var angle = 0;                    // giro do anel (graus)
    var tilt = CONFIG.baseTilt;       // inclinação atual
    var tiltTarget = CONFIG.baseTilt;
    var vel = 0;                      // velocidade (graus/s)
    var hovering = false;
    var dragging = false;
    var resumeAt = 0;
    var tiltReturnAt = 0;
    var suppressClick = false;
    var R = 250, step = 360 / n;
    var lastA = null, lastT = null;

    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function mod(v, m) { return ((v % m) + m) % m; }

    function layout() {
        var w = ring.offsetWidth || 210;
        step = 360 / n;
        R = Math.round(w * (window.innerWidth <= 768 ? 1.0 : CONFIG.radiusFactor));   // celular: anel mais fechado
        cards.forEach(function (card, i) {
            card.style.transform = 'rotateY(' + (i * step) + 'deg) translateZ(' + R + 'px)';
        });
        render(true);
    }

    function render(force) {
        if (!force && lastA !== null && Math.abs(angle - lastA) < 0.01 && Math.abs(tilt - lastT) < 0.01) return;
        lastA = angle; lastT = tilt;

        ring.style.transform = 'translateZ(' + (-R) + 'px) rotateX(' + tilt.toFixed(2) + 'deg) rotateY(' + angle.toFixed(2) + 'deg)';

        // profundidade: as placas que ficam atrás do anel escurecem
        for (var i = 0; i < n; i++) {
            var k = (Math.cos((i * step + angle) * Math.PI / 180) + 1) / 2;   // 1 = de frente, 0 = atrás
            cards[i].style.setProperty('--shade', (0.62 * Math.pow(1 - k, 0.6)).toFixed(3));
        }

        // parallax: o fundo acompanha o giro e a inclinação, mais devagar que as placas
        var dTilt = tilt - CONFIG.baseTilt;
        if (dotsFar) dotsFar.style.transform = 'translate3d(' + mod(angle * 0.55, 26).toFixed(1) + 'px,' + mod(-dTilt * 1.0, 26).toFixed(1) + 'px,0)';
        if (dotsNear) dotsNear.style.transform = 'translate3d(' + mod(angle * 1.5, 78).toFixed(1) + 'px,' + mod(-dTilt * 2.4, 78).toFixed(1) + 'px,0)';
        if (glow) glow.style.transform = 'translate3d(' + (Math.sin(angle * Math.PI / 360) * 46).toFixed(1) + 'px,' + (-dTilt * 1.2).toFixed(1) + 'px,0)';
    }

    // ---- 4. Laço de animação (só roda enquanto o carrossel está na tela) ---
    var raf = 0, running = false, last = 0, lastMoveT = 0;

    function frame(t) {
        raf = requestAnimationFrame(frame);
        var dt = Math.min((t - last) / 1000, 0.05);
        last = t;
        if (dt <= 0) return;

        if (dragging) {
            if (t - lastMoveT > 90) vel *= Math.exp(-dt * 10);      // segurando parado: zera a inércia
        } else {
            var target = 0;
            if (!reduce.matches && t >= resumeAt) target = CONFIG.autoSpeed * (hovering ? CONFIG.hoverFactor : 1);
            var tau = t < resumeAt ? 0.5 : 1.0;                       // 1.0 = retoma o giro com suavidade
            vel += (target - vel) * (1 - Math.exp(-dt / tau));
            angle += vel * dt;
            if (t >= tiltReturnAt) tiltTarget = CONFIG.baseTilt;
        }
        tilt += (tiltTarget - tilt) * (1 - Math.exp(-dt / 0.14));
        render(false);
    }
    function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    // ---- 5. Arrastar (mouse/caneta) e segurar (toque) ----------------------
    var startY = 0, lastX = 0, tiltAtStart = 0, moved = 0;

    function beginDrag(x, y) {
        dragging = true;
        stage.classList.add('is-grabbing');
        lastX = x; startY = y; moved = 0;
        tiltAtStart = tilt;
        tiltTarget = tilt;
        vel = 0;
        lastMoveT = performance.now();
    }
    function moveDrag(x, y) {
        if (!dragging) return;
        var now = performance.now();
        var dx = x - lastX;
        var dA = dx * CONFIG.dragRot;
        angle += dA;
        var dtm = Math.max((now - lastMoveT) / 1000, 0.008);
        vel = clamp(vel * 0.55 + (dA / dtm) * 0.45, -CONFIG.maxVelocity, CONFIG.maxVelocity);
        moved += Math.abs(dx);
        if (Math.abs(y - startY) > 6) moved = Math.max(moved, 7);
        tiltTarget = clamp(tiltAtStart - (y - startY) * CONFIG.dragTilt, -CONFIG.tiltLimit, CONFIG.tiltLimit);
        lastMoveT = now;
        lastX = x;
    }
    function endDrag() {
        if (!dragging) return;
        dragging = false;
        stage.classList.remove('is-grabbing');
        var now = performance.now();
        resumeAt = now + CONFIG.resumeDelay;
        tiltReturnAt = now + CONFIG.tiltReturnDelay;
        if (reduce.matches) vel = 0;
        if (moved > 6) { suppressClick = true; setTimeout(function () { suppressClick = false; }, 60); }
    }

    stage.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch' || e.button !== 0) return;
        beginDrag(e.clientX, e.clientY);
        try { stage.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
    });
    stage.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') moveDrag(e.clientX, e.clientY); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) {
        stage.addEventListener(ev, function (e) { if (e.pointerType !== 'touch') endDrag(); });
    });
    stage.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hovering = true; });
    stage.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hovering = false; });
    stage.addEventListener('dragstart', function (e) { e.preventDefault(); });

    // toque: segurar ~0,2 s ativa o "agarrar"; antes disso o gesto rola a página normalmente
    var holdTimer = 0, holding = false, tx = 0, ty = 0;
    stage.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        tx = e.touches[0].clientX; ty = e.touches[0].clientY; holding = false;
        clearTimeout(holdTimer);
        holdTimer = setTimeout(function () {
            holding = true;
            beginDrag(tx, ty);
            if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) { /* ok */ } }
        }, 200);
    }, { passive: true });
    stage.addEventListener('touchmove', function (e) {
        var t = e.touches[0];
        if (!holding) {
            if (Math.hypot(t.clientX - tx, t.clientY - ty) > 10) clearTimeout(holdTimer);
            return;
        }
        e.preventDefault();
        moveDrag(t.clientX, t.clientY);
    }, { passive: false });
    function touchEnd() { clearTimeout(holdTimer); if (holding) { holding = false; endDrag(); } }
    stage.addEventListener('touchend', touchEnd);
    stage.addEventListener('touchcancel', touchEnd);
    stage.addEventListener('contextmenu', function (e) { if (holding || dragging) e.preventDefault(); });

    // se arrastou, não "clica" na logo por acidente (quando ela tem link)
    stage.addEventListener('click', function (e) {
        if (suppressClick) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    // teclado
    stage.addEventListener('keydown', function (e) {
        var now = performance.now(), used = true;
        if (e.key === 'ArrowLeft') vel = clamp(vel - 140, -CONFIG.maxVelocity, CONFIG.maxVelocity);
        else if (e.key === 'ArrowRight') vel = clamp(vel + 140, -CONFIG.maxVelocity, CONFIG.maxVelocity);
        else if (e.key === 'ArrowUp') tiltTarget = clamp(tiltTarget + 10, -CONFIG.tiltLimit, CONFIG.tiltLimit);
        else if (e.key === 'ArrowDown') tiltTarget = clamp(tiltTarget - 10, -CONFIG.tiltLimit, CONFIG.tiltLimit);
        else used = false;
        if (used) {
            e.preventDefault();
            resumeAt = now + 2500;
            tiltReturnAt = now + 2500;
        }
    });

    // ---- 6. Início ---------------------------------------------------------
    stage.classList.add('is-3d');
    layout();

    var resizeTimer = 0;
    window.addEventListener('resize', function () { clearTimeout(resizeTimer); resizeTimer = setTimeout(layout, 120); });

    if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
            entries[0].isIntersecting && !document.hidden ? start() : stop();
        }, { threshold: 0 }).observe(stage);
        document.addEventListener('visibilitychange', function () {
            if (document.hidden) stop(); else if (stage.getBoundingClientRect().bottom > 0 && stage.getBoundingClientRect().top < window.innerHeight) start();
        });
    } else {
        start();
    }
})();
