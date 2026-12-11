/* Menu das páginas internas (Radar, Blog, Calculadora): hambúrguer no celular e barra que encolhe ao rolar. */
(function () {
    'use strict';
    var hamburger = document.getElementById('hamburger');
    var navLinks = document.getElementById('navLinks');
    var nav = document.querySelector('.navbar');

    function setIcon(open) {
        var icon = hamburger && hamburger.querySelector('i');
        if (!icon) return;
        icon.classList.remove(open ? 'fa-bars' : 'fa-times');
        icon.classList.add(open ? 'fa-times' : 'fa-bars');
    }
    if (hamburger && navLinks) {
        hamburger.addEventListener('click', function () {
            navLinks.classList.toggle('active');
            setIcon(navLinks.classList.contains('active'));
        });
        navLinks.querySelectorAll('a').forEach(function (a) {
            a.addEventListener('click', function () { navLinks.classList.remove('active'); setIcon(false); });
        });
    }
    function onScroll() {
        if (!nav) return;
        nav.style.padding = window.scrollY > 50 ? '10px 0' : '15px 0';
        nav.style.backgroundColor = window.scrollY > 50 ? 'rgba(10, 10, 10, 0.98)' : 'rgba(17, 18, 20, 0.95)';
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
})();
