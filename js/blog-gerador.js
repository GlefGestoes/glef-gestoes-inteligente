/* =========================================
   GERADOR DE ARTIGOS DO BLOG (usado pelo editor.html)
   Transforma o texto simples digitado no editor em uma página HTML completa.
   Marcações aceitas no texto: "## Título", "### Subtítulo", "- item de lista",
   **negrito** e [texto do link](https://endereco).
   ========================================= */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(); else root.GlefBlog = factory();
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    var NAV = "    <nav class=\"navbar\">\n        <div class=\"container nav-content\">\n            <a href=\"/\" class=\"logo\">\n                <img src=\"/img/logo.png\" alt=\"GLEF Logo\" class=\"logo-img\">\n                <span class=\"logo-text\">Glef - Gestões Inteligentes</span>\n            </a>\n            <div class=\"hamburger\" id=\"hamburger\"><i class=\"fas fa-bars\"></i></div>\n            <ul class=\"nav-links\" id=\"navLinks\">\n                <li><a href=\"/\">Menu</a></li>\n                <li><a href=\"/#contabil\">Contábil</a></li>\n                <li><a href=\"/#ferramentas\">Ferramentas</a></li>\n                <li><a href=\"/#dev\">Dev</a></li>\n                <li><a href=\"/#dicas\">Dicas</a></li>\n                <li><a href=\"/radar.html\">Radar</a></li>\n                <li><a href=\"/blog/\" class=\"active\" aria-current=\"page\">Blog</a></li>\n                <li><a href=\"/sobre.html\">Sobre</a></li>\n                <li><a href=\"/contato.html\">Contato</a></li>\n            </ul>\n        </div>\n    </nav>";
    var FOOT = "    <footer>\n        <div class=\"container\">\n            <div class=\"copyright\">\n                <p>© 2026 GLEF - Gestões Inteligentes. Todos os direitos reservados. | CNPJ: 49.967.749/0001-00</p>\n                <p class=\"legal-links\"><a href=\"/\">Voltar ao site</a> <span aria-hidden=\"true\">|</span> <a href=\"/privacidade.html\">Política de Privacidade</a> <span aria-hidden=\"true\">|</span> <button type=\"button\" class=\"link-btn\" data-cookie-prefs>Preferências de cookies</button></p>\n            </div>\n        </div>\n    </footer>";
    var GA = "    <script async src=\"https://www.googletagmanager.com/gtag/js?id=G-64R4XPQ2B7\"></script>\n    <script>\n      window.dataLayer = window.dataLayer || [];\n      function gtag(){dataLayer.push(arguments);}\n      gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });\n      try { if (localStorage.getItem('glef_cookies') === 'granted') gtag('consent', 'update', { analytics_storage: 'granted' }); } catch (e) {}\n      gtag('js', new Date());\n      gtag('config', 'G-64R4XPQ2B7');\n    </script>";
    var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function inline(t) {
        t = esc(t);
        t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
        t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
        t = t.replace(/\[([^\]]+)\]\((\/[^\s)]*)\)/g, '<a href="$2">$1</a>');
        return t;
    }
    function corpoParaHtml(txt) {
        var out = [], par = [], list = [];
        function flushP() { if (par.length) { out.push('<p>' + inline(par.join(' ')) + '</p>'); par = []; } }
        function flushL() { if (list.length) { out.push('<ul>' + list.map(function (i) { return '<li>' + inline(i) + '</li>'; }).join('') + '</ul>'); list = []; } }
        String(txt || '').split(/\r?\n/).forEach(function (raw) {
            var l = raw.trim(), m;
            if (!l) { flushP(); flushL(); }
            else if ((m = l.match(/^###\s+(.+)/))) { flushP(); flushL(); out.push('<h3>' + inline(m[1]) + '</h3>'); }
            else if ((m = l.match(/^##\s+(.+)/))) { flushP(); flushL(); out.push('<h2>' + inline(m[1]) + '</h2>'); }
            else if ((m = l.match(/^[-*]\s+(.+)/))) { flushP(); list.push(m[1]); }
            else { flushL(); par.push(l); }
        });
        flushP(); flushL();
        return out.join('\n            ');
    }
    function slugify(s) {
        var t = String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        if (t.length > 60) { t = t.slice(0, 60); var i = t.lastIndexOf('-'); if (i > 25) t = t.slice(0, i); }
        return t.replace(/-+$/g, '');
    }
    function tempoLeitura(txt) { var n = String(txt || '').trim().split(/\s+/).filter(Boolean).length; return Math.max(1, Math.round(n / 200)); }
    function dataExtenso(iso) { var p = String(iso).split('-'); return (+p[2]) + ' de ' + MESES[+p[1] - 1] + ' de ' + p[0]; }
    function wa(t) { return 'https://wa.me/5592984801522?text=' + encodeURIComponent(t); }

    function gerarPost(d) {
        var titulo = esc(d.titulo), resumo = esc(d.resumo), cat = esc(d.categoria), url = 'https://www.glef.com.br/blog/' + d.slug + '.html';
        var leitura = tempoLeitura(d.corpo);
        var ld = JSON.stringify({
            '@context': 'https://schema.org', '@type': 'Article', headline: d.titulo, description: d.resumo,
            datePublished: d.data, dateModified: d.data, inLanguage: 'pt-BR', mainEntityOfPage: url,
            author: { '@type': 'Organization', name: 'Glef - Gestões Inteligentes' },
            publisher: { '@type': 'Organization', name: 'Glef - Gestões Inteligentes', logo: { '@type': 'ImageObject', url: 'https://www.glef.com.br/img/logocomnome.jpeg' } }
        }).replace(/</g, '\\u003c');
        return '<!DOCTYPE html>\n<html lang="pt-BR">\n<head>\n' +
            '    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
            '    <title>' + titulo + ' | Blog Glef</title>\n' +
            '    <meta name="description" content="' + resumo + '">\n' +
            '    <link rel="canonical" href="' + url + '">\n    <meta name="theme-color" content="#111214">\n' +
            '    <meta property="og:type" content="article">\n    <meta property="og:locale" content="pt_BR">\n    <meta property="og:site_name" content="Glef - Gestões Inteligentes">\n' +
            '    <meta property="og:title" content="' + titulo + '">\n    <meta property="og:description" content="' + resumo + '">\n    <meta property="og:url" content="' + url + '">\n' +
            '    <meta property="og:image" content="https://www.glef.com.br/img/logocomnome.jpeg">\n' +
            '    <link rel="icon" href="/img/logoico.ico?v=2" type="image/x-icon">\n' +
            '    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">\n' +
            '    <link rel="stylesheet" href="/css/style.css">\n    <link rel="stylesheet" href="/css/conteudo.css">\n' +
            '    <script type="application/ld+json">' + ld + '</script>\n' + GA + '\n</head>\n<body>\n' + NAV + '\n\n' +
            '    <main class="page">\n        <article class="container post">\n' +
            '            <a class="back-link" href="/blog/">← Voltar ao blog</a>\n' +
            '            <p class="post-cat">' + cat + '</p>\n            <h1>' + titulo + '</h1>\n' +
            '            <p class="post-meta">' + dataExtenso(d.data) + ' · ' + leitura + ' min de leitura · Por Glef</p>\n' +
            '            <div class="post-body">\n            ' + corpoParaHtml(d.corpo) + '\n            </div>\n' +
            '            <aside class="cta-box">\n                <h2>Quer conversar sobre o seu caso?</h2>\n                <p>A Glef ajuda sua empresa com contabilidade, impostos e tecnologia.</p>\n' +
            '                <a class="btn btn-sm" href="' + wa('Olá! Li o artigo "' + d.titulo + '" no blog da Glef e gostaria de conversar.') + '" target="_blank" rel="noopener noreferrer">Falar com a Glef no WhatsApp</a>\n            </aside>\n' +
            '            <p class="post-note">Conteúdo informativo, que não substitui a orientação de um contador. As regras tributárias mudam com frequência; confira sempre a fonte oficial.</p>\n' +
            '        </article>\n    </main>\n\n' + FOOT + '\n\n    <script src="/js/nav.js"></script>\n    <script src="/js/consent.js"></script>\n</body>\n</html>\n';
    }
    function entradaIndice(d) { return { slug: d.slug, titulo: d.titulo, resumo: d.resumo, categoria: d.categoria, data: d.data, leitura: tempoLeitura(d.corpo) }; }
    return { gerarPost: gerarPost, entradaIndice: entradaIndice, slugify: slugify, tempoLeitura: tempoLeitura, corpoParaHtml: corpoParaHtml };
});
