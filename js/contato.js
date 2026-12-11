/* =========================================
   FORMULÁRIO DA PÁGINA DE CONTATO - envia por e-mail
   O site é estático (sem servidor), então o envio passa pelo serviço gratuito FormSubmit
   (formsubmit.co), que encaminha a mensagem para o e-mail da Glef.

   PRIMEIRO USO: envie uma mensagem de teste pelo formulário no site publicado. O FormSubmit
   manda um e-mail de confirmação para glef@glef.com.br; clique no link dele (veja também o spam).
   Depois disso, todas as mensagens chegam na caixa de entrada.
   OPCIONAL (recomendado): o FormSubmit envia um endereço "aleatório" no lugar do e-mail.
   Cole-o abaixo em ENDPOINT para esconder o e-mail de robôs de spam.
   ========================================= */
(function () {
    'use strict';
    var ENDPOINT = 'https://formsubmit.co/ajax/glef@glef.com.br';
    var EMAIL = 'glef@glef.com.br';
    var WHATS = 'https://wa.me/5592984801522';

    var form = document.getElementById('contactForm');
    if (!form) return;
    var btn = document.getElementById('sendBtn');
    var box = document.getElementById('formFeedback');

    function show(kind, nodes) {
        box.hidden = false;
        box.className = 'form-feedback ' + kind;
        box.textContent = '';
        nodes.forEach(function (n) { box.appendChild(typeof n === 'string' ? document.createTextNode(n) : n); });
    }
    function link(text, href) {
        var a = document.createElement('a'); a.textContent = text; a.href = href;
        if (/^https?:/.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
        return a;
    }

    form.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = form.name.value.trim(), email = form.email.value.trim(), message = form.message.value.trim();
        var svc = form.service; var servico = svc.options[svc.selectedIndex].text;
        if (!name || !email || !svc.value || !message) { show('err', ['Preencha todos os campos para enviar.']); return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { show('err', ['Confira o seu e-mail: parece que há um erro de digitação.']); return; }
        if (form._honey && form._honey.value) { show('ok', ['Mensagem enviada!']); form.reset(); return; }   // robô: finge sucesso

        var original = btn.textContent;
        btn.disabled = true; btn.textContent = 'Enviando...';
        show('info', ['Enviando a sua mensagem...']);

        var ctrl = ('AbortController' in window) ? new AbortController() : null;
        var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 20000);
        var payload = {
            name: name, email: email, servico: servico, message: message,
            _subject: 'Novo pedido de orçamento pelo site: ' + name,
            _template: 'table', _captcha: 'false'
        };

        fetch(ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(payload),
            signal: ctrl ? ctrl.signal : undefined
        }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
          .then(function (res) {
              if (res.ok && (res.j.success === true || res.j.success === 'true')) {
                  show('ok', ['Mensagem enviada! Responderemos em breve no e-mail que você informou.']);
                  form.reset();
              } else { throw new Error('falha'); }
          })
          .catch(function () {
              var body = 'Nome: ' + name + '\nServiço: ' + servico + '\n\n' + message;
              var mailto = 'mailto:' + EMAIL + '?subject=' + encodeURIComponent('Pedido de orçamento: ' + name) + '&body=' + encodeURIComponent(body);
              show('err', ['Não foi possível enviar agora. Sua mensagem foi mantida no formulário. Você pode ', link('enviar pelo seu aplicativo de e-mail', mailto), ' ou ', link('chamar no WhatsApp', WHATS), '.']);
          })
          .then(function () { clearTimeout(timer); btn.disabled = false; btn.textContent = original; });
    });
})();
