/* ============================================================================
 * GRAFICO FLUTUANTE: botao "⧉" nos controles do grafico. O grafico (com infobar
 * e MACD) vira uma janela por cima do site: arrasta pela barra, redimensiona
 * pelo canto e redesenha no novo tamanho. Posicao e tamanho ficam salvos.
 * ========================================================================== */
(function () {
  'use strict';
  var LS = 'amd_grafico_flutuante', LS_POS = 'amd_grafico_pos';
  var alvo = null, lugar = null, janela = null, obs = null, t = null;
  /* Encaixe: 'livre' (janela solta), 'baixo' (faixa no rodape) ou 'lado'
     (coluna na direita). Encaixado, o site ganha uma margem do mesmo tamanho,
     entao a grade continua visivel e rola normalmente ao lado do grafico. */
  var LS_DOCK = 'amd_grafico_dock', LS_DOCK_TAM = 'amd_grafico_dock_tam';
  var dock = 'livre', dockTam = {};
  try { dock = localStorage.getItem(LS_DOCK) || 'livre'; dockTam = JSON.parse(localStorage.getItem(LS_DOCK_TAM) || '{}') || {}; } catch (e) {}

  function limpaMargem() { document.body.style.paddingBottom = ''; document.body.style.paddingRight = ''; }
  function aplicaDock() {
    if (!janela) return;
    limpaMargem();
    janela.classList.toggle('gf-dock', dock !== 'livre');
    janela.querySelectorAll('[data-dock]').forEach(function (b) { b.classList.toggle('on', b.dataset.dock === dock); });
    var W = window.innerWidth, H = window.innerHeight;
    if (dock === 'baixo') {
      var h = Math.round(Math.min(Math.max(220, dockTam.baixo || H * 0.42), H - 140));
      janela.style.left = '0px'; janela.style.top = (H - h) + 'px';
      janela.style.width = W + 'px'; janela.style.height = h + 'px';
      document.body.style.paddingBottom = h + 'px';
    } else if (dock === 'lado') {
      var w = Math.round(Math.min(Math.max(380, dockTam.lado || W * 0.42), W - 320));
      janela.style.left = (W - w) + 'px'; janela.style.top = '0px';
      janela.style.width = w + 'px'; janela.style.height = H + 'px';
      document.body.style.paddingRight = w + 'px';
    } else {
      var pos = null; try { pos = JSON.parse(localStorage.getItem(LS_POS) || 'null'); } catch (e) {}
      var p = limita(pos ? pos.x : 40, pos ? pos.y : 50, pos ? pos.w : Math.min(1300, W - 80), pos ? pos.h : Math.min(720, H - 100));
      janela.style.left = p.x + 'px'; janela.style.top = p.y + 'px';
      janela.style.width = p.w + 'px'; janela.style.height = p.h + 'px';
    }
    redesenha();
  }
  function mudaDock(novo) {
    dock = novo;
    try { localStorage.setItem(LS_DOCK, dock); } catch (e) {}
    aplicaDock();
  }

  function redesenha() {
    clearTimeout(t);
    t = setTimeout(function () { try { if (typeof window.renderChart === 'function') window.renderChart(); } catch (e) {} }, 120);
  }
  function salva() {
    if (!janela || dock !== 'livre') return;
    try {
      localStorage.setItem(LS_POS, JSON.stringify({ x: parseInt(janela.style.left, 10), y: parseInt(janela.style.top, 10),
        w: janela.offsetWidth, h: janela.offsetHeight }));
    } catch (e) {}
  }
  function limita(x, y, w, h) {
    w = Math.min(Math.max(360, w), window.innerWidth - 8);
    h = Math.min(Math.max(260, h), window.innerHeight - 8);
    x = Math.max(4, Math.min(window.innerWidth - w - 4, x));
    y = Math.max(4, Math.min(window.innerHeight - 40, y));
    return { x: x, y: y, w: w, h: h };
  }

  function flutuar() {
    alvo = document.querySelector('.chart-main');
    if (!alvo || janela) return;
    lugar = document.createElement('div');
    lugar.className = 'gf-lugar';
    lugar.innerHTML = '<span>📈 Gráfico em janela flutuante</span> <button type="button" class="gf-btn">⤓ voltar aqui</button>';
    lugar.querySelector('button').addEventListener('click', fixar);
    alvo.parentNode.insertBefore(lugar, alvo);

    janela = document.createElement('div');
    janela.className = 'gf-janela';
    janela.innerHTML = '<div class="gf-bar"><span class="gf-sel">📈 <select class="gf-liga" title="Liga"></select><select class="gf-merc" title="Mercado"></select></span><span class="gf-acoes">' +
      '<button type="button" class="gf-btn" data-t="-" title="Diminuir janela">－ menor</button>' +
      '<button type="button" class="gf-btn" data-t="+" title="Aumentar janela">＋ maior</button>' +
      '<button type="button" class="gf-btn" data-dock="baixo" title="Grafico embaixo, grade em cima">▁ embaixo</button>' +
      '<button type="button" class="gf-btn" data-dock="lado" title="Grafico na direita, grade na esquerda">▕ lado</button>' +
      '<button type="button" class="gf-btn" data-dock="livre" title="Janela solta para arrastar">⧉ solta</button>' +
      '<button type="button" class="gf-btn" data-t="fixar">⤓ fixar</button></span></div>' +
      '<div class="gf-corpo"></div><div class="gf-grip" title="Arraste para mudar o tamanho">◢</div>';
    janela.querySelectorAll('[data-t]').forEach(function (b) {
      b.addEventListener('click', function () {
        var t = b.dataset.t;
        if (t === 'fixar') return fixar();
        if (dock !== 'livre') {
          var f2 = t === '+' ? 1.15 : 1 / 1.15;
          var atual = dock === 'baixo' ? janela.offsetHeight : janela.offsetWidth;
          dockTam[dock] = Math.round(atual * f2);
          try { localStorage.setItem(LS_DOCK_TAM, JSON.stringify(dockTam)); } catch (e) {}
          return aplicaDock();
        }
        var w = janela.offsetWidth, h = janela.offsetHeight, x = parseInt(janela.style.left, 10) || 0, y = parseInt(janela.style.top, 10) || 0;
        if (t === 'max') { w = window.innerWidth - 40; h = window.innerHeight - 40; x = 20; y = 20; }
        else { var f = t === '+' ? 1.15 : 1 / 1.15; w = Math.round(w * f); h = Math.round(h * f); }
        var p = limita(x, y, w, h);
        janela.style.left = p.x + 'px'; janela.style.top = p.y + 'px'; janela.style.width = p.w + 'px'; janela.style.height = p.h + 'px';
        redesenha(); salva();
      });
    });
    janela.querySelectorAll('[data-dock]').forEach(function (b) {
      b.addEventListener('click', function () { mudaDock(b.dataset.dock); });
    });
    grip();
    seletores();
    janela.querySelector('.gf-corpo').appendChild(alvo);
    document.body.appendChild(janela);
    alvo.classList.add('cm-float');

    aplicaDock();
    arraste();
    if ('ResizeObserver' in window) { obs = new ResizeObserver(function () { redesenha(); salva(); }); obs.observe(janela); }
    try { localStorage.setItem(LS, '1'); } catch (e) {}
    botao();
    redesenha();
  }

  function fixar() {
    if (!janela || !alvo || !lugar) return;
    if (obs) { obs.disconnect(); obs = null; }
    limpaMargem();
    alvo.classList.remove('cm-float');
    lugar.parentNode.insertBefore(alvo, lugar);
    lugar.remove(); janela.remove();
    lugar = null; janela = null;
    try { localStorage.setItem(LS, '0'); } catch (e) {}
    botao();
    redesenha();
  }


  /* canto de redimensionar (funciona com mouse e dedo) */
  function grip() {
    var g = janela.querySelector('.gf-grip'), ini = null;
    var down = function (e) {
      if (dock !== 'livre') return;
      var q = e.touches ? e.touches[0] : e;
      ini = { x: q.clientX, y: q.clientY, w: janela.offsetWidth, h: janela.offsetHeight }; e.preventDefault(); e.stopPropagation();
    };
    var move = function (e) {
      if (!ini || !janela) return;
      var q = e.touches ? e.touches[0] : e;
      var p = limita(parseInt(janela.style.left, 10) || 0, parseInt(janela.style.top, 10) || 0, ini.w + q.clientX - ini.x, ini.h + q.clientY - ini.y);
      janela.style.width = p.w + 'px'; janela.style.height = p.h + 'px';
      if (e.cancelable) e.preventDefault();
    };
    var up = function () { if (ini) { ini = null; redesenha(); salva(); } };
    g.addEventListener('mousedown', down); g.addEventListener('touchstart', down, { passive: false });
    window.addEventListener('mousemove', move); window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('mouseup', up); window.addEventListener('touchend', up);
  }

  /* trocar liga e mercado direto na janela (usa os mesmos menus do grafico) */
  function seletores() {
    var sl = janela.querySelector('.gf-liga'), sm = janela.querySelector('.gf-merc');
    [sl, sm].forEach(function (x) { x.addEventListener('mousedown', function (e) { e.stopPropagation(); }); x.addEventListener('touchstart', function (e) { e.stopPropagation(); }, { passive: true }); });
    sl.innerHTML = [].slice.call(document.querySelectorAll('#cligaMenu button[data-liga]')).map(function (b) {
      return '<option value="' + b.dataset.liga + '">' + b.textContent.trim() + '</option>'; }).join('');
    var mercados = function () {
      try { if (typeof window.renderMenuChart === 'function' && !document.querySelector('#cmktMenu button[data-m]')) window.renderMenuChart(); } catch (e) {}
      return [].slice.call(document.querySelectorAll('#cmktMenu button[data-m]')).map(function (b) { return b.dataset.m; });
    };
    sm.innerHTML = mercados().map(function (m) { return '<option>' + m + '</option>'; }).join('');
    sl.addEventListener('change', function () {
      var b = document.querySelector('#cligaMenu button[data-liga="' + sl.value + '"]') || document.querySelector('[data-liga="' + sl.value + '"]');
      if (b) b.click();
      redesenha();
    });
    sm.addEventListener('change', function () {
      var b = [].slice.call(document.querySelectorAll('#cmktMenu button[data-m]')).filter(function (x) { return x.dataset.m === sm.value; })[0];
      if (b) b.click();
      var m = document.getElementById('cmktMenu'); if (m) m.hidden = true;
      redesenha();
    });
    sincroniza();
  }
  function sincroniza() {
    if (!janela) return;
    var sl = janela.querySelector('.gf-liga'), sm = janela.querySelector('.gf-merc');
    try { var lg = window.Real && window.Real.liga ? String(window.Real.liga()).toLowerCase() : ''; if (lg && sl.value !== lg && document.activeElement !== sl) sl.value = lg; } catch (e) {}
    try { var mk = (typeof state !== 'undefined' && state.mercado) || ''; if (mk && sm.value !== mk && document.activeElement !== sm) {
      if (![].some.call(sm.options, function (o) { return o.value === mk; })) sm.insertAdjacentHTML('beforeend', '<option>' + mk + '</option>');
      sm.value = mk; } } catch (e) {}
  }
  setInterval(sincroniza, 1500);
  function arraste() {
    var bar = janela.querySelector('.gf-bar'), ini = null;
    var down = function (e) {
      if (e.target.closest && e.target.closest('button, select')) return;
      if (dock !== 'livre') return;
      var q = e.touches ? e.touches[0] : e, r = janela.getBoundingClientRect();
      ini = { dx: q.clientX - r.left, dy: q.clientY - r.top }; e.preventDefault();
    };
    var move = function (e) {
      if (!ini || !janela) return;
      var q = e.touches ? e.touches[0] : e;
      var p = limita(q.clientX - ini.dx, q.clientY - ini.dy, janela.offsetWidth, janela.offsetHeight);
      janela.style.left = p.x + 'px'; janela.style.top = p.y + 'px';
      if (e.cancelable) e.preventDefault();
    };
    var up = function () { if (ini) { ini = null; salva(); } };
    bar.addEventListener('mousedown', down); bar.addEventListener('touchstart', down, { passive: false });
    window.addEventListener('mousemove', move); window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('mouseup', up); window.addEventListener('touchend', up);
  }

  function botao() {
    var b = document.getElementById('chartFloat');
    if (!b) {
      var ref = document.getElementById('chartNow');
      if (!ref || !ref.parentNode) return;
      b = document.createElement('button');
      b.type = 'button'; b.id = 'chartFloat';
      b.addEventListener('click', function () { janela ? fixar() : flutuar(); });
      ref.parentNode.insertBefore(b, ref.nextSibling);
    }
    b.textContent = janela ? '⤓' : '⧉';
    b.title = janela ? 'Voltar o gráfico para o lugar' : 'Gráfico em janela flutuante (arrasta e redimensiona)';
  }

  window.addEventListener('resize', function () {
    if (!janela) return;
    if (dock !== 'livre') return aplicaDock();
    var p = limita(parseInt(janela.style.left, 10) || 0, parseInt(janela.style.top, 10) || 0, janela.offsetWidth, janela.offsetHeight);
    janela.style.left = p.x + 'px'; janela.style.top = p.y + 'px';
  });

  function init() {
    botao();
    try { if (localStorage.getItem(LS) === '1') flutuar(); } catch (e) {}
  }
  window.GraficoFlutuante = { flutuar: flutuar, fixar: fixar };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 1500); });
  else setTimeout(init, 1500);
})();
