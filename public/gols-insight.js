/* ============================================================================
 * ⚽ GOLS INSIGHT  (chip "Gols Insight" liga/desliga)
 * ----------------------------------------------------------------------------
 * Le o grafico ACUMULADO 00h de 5+ (termometro), Over 2.5 e Over 3.5 da liga
 * aberta e da o veredito: ambiente de gols, vies 2.5 / 3.5, forca e observacao.
 * Ordem da leitura: tendencia do 5+ (MM9 x MM21) -> cruzamentos -> topos e
 * fundos -> RSI e MACD -> posicao no topo/fundo do dia -> 2.5 e 3.5 vs 5+.
 * ========================================================================== */
(function () {
  'use strict';
  var LS = 'amd_gols_insight_visto', ultimoHtml = '';
  var MERC = { m5: '5+ Gols', m25: 'Over 2.5', m35: 'Over 3.5' };

  function chip() {
    return [].slice.call(document.querySelectorAll('#overlays .chip'))
      .filter(function (c) { return c.textContent.trim() === 'Gols Insight'; })[0];
  }
  function ligado() { var c = chip(); return !!(c && c.classList.contains('on')); }
  function liga() {
    try { if (window.Real && typeof window.Real.liga === 'function' && window.Real.liga()) return String(window.Real.liga()).toLowerCase().slice(0, 3); } catch (e) {}
    return '';
  }

  /* ---------- indicadores ---------- */
  function sma(a, p, i) { if (i < p - 1) return NaN; var t = 0; for (var k = i - p + 1; k <= i; k++) t += a[k]; return t / p; }
  function ema(a, p) { var k = 2 / (p + 1), out = [], e = a[0]; a.forEach(function (v, i) { e = i ? v * k + e * (1 - k) : v; out.push(e); }); return out; }
  function rsi(a, p) {
    if (a.length < p + 1) return NaN;
    var g = 0, l = 0;
    for (var i = a.length - p; i < a.length; i++) { var d = a[i] - a[i - 1]; if (d > 0) g += d; else l -= d; }
    if (!g && !l) return 50; if (!l) return 100;
    return 100 - 100 / (1 + g / l);
  }
  function pivos(a) {
    var H = [], L = [];
    for (var i = 2; i < a.length - 2; i++) {
      if (a[i] > a[i - 1] && a[i] >= a[i - 2] && a[i] > a[i + 1] && a[i] >= a[i + 2]) H.push(a[i]);
      if (a[i] < a[i - 1] && a[i] <= a[i - 2] && a[i] < a[i + 1] && a[i] <= a[i + 2]) L.push(a[i]);
    }
    return { H: H, L: L };
  }

  function le(line) {
    var n = line.length, i = n - 1;
    if (n < 25) return null;
    var m9 = sma(line, 9, i), m21 = sma(line, 21, i), m9a = sma(line, 9, i - 3);
    /* cruzamento mais recente nos ultimos 15 pontos */
    var cruz = null, ha = null;
    for (var k = Math.max(21, n - 15); k < n; k++) {
      var d0 = sma(line, 9, k - 1) - sma(line, 21, k - 1), d1 = sma(line, 9, k) - sma(line, 21, k);
      if (d0 <= 0 && d1 > 0) { cruz = 'golden'; ha = n - 1 - k; }
      if (d0 >= 0 && d1 < 0) { cruz = 'death'; ha = n - 1 - k; }
    }
    var p = pivos(line.slice(-60)), est = 'lateral';
    if (p.H.length >= 2 && p.L.length >= 2) {
      var tS = p.H[p.H.length - 1] > p.H[p.H.length - 2], fS = p.L[p.L.length - 1] > p.L[p.L.length - 2];
      est = tS && fS ? 'alta' : !tS && !fS ? 'baixa' : 'lateral';
    }
    var e12 = ema(line, 12), e26 = ema(line, 26), macd = e12.map(function (v, j) { return v - e26[j]; });
    var sig = ema(macd, 9), hist = macd[i] - sig[i];
    var lo = Math.min.apply(null, line), hi = Math.max.apply(null, line);
    var pos = hi > lo ? (line[i] - lo) / (hi - lo) * 100 : 50;
    var r = rsi(line, 14);
    var dir = line[i] > line[Math.max(0, i - 3)] ? 1 : line[i] < line[Math.max(0, i - 3)] ? -1 : 0;
    /* placar da tendencia: -9 .. +9 */
    var s = 0;
    var dz = 0.05; /* zona morta: diferenca minima de 0,05 pp */
    s += m9 - m21 > dz ? 2 : m21 - m9 > dz ? -2 : 0;
    s += m9 - m9a > dz / 2 ? 1 : m9a - m9 > dz / 2 ? -1 : 0;
    if (cruz === 'golden') s += 1; else if (cruz === 'death') s -= 1;
    s += est === 'alta' ? 1 : est === 'baixa' ? -1 : 0;
    s += r > 55 ? 1 : r < 45 ? -1 : 0;
    s += hist > 0 ? 1 : -1;
    s += pos >= 70 ? 1 : pos <= 30 ? -1 : 0;
    s += dir;
    return { v: line[i], m9: m9, m21: m21, sobe9: m9 > m9a, cruz: cruz, ha: ha, est: est, rsi: r, hist: hist, pos: pos, dir: dir, s: s };
  }

  function rotAmb(x) { return x >= 5 ? 'Muitos gols (forte)' : x >= 2 ? 'Levemente ofensivo' : x > -2 ? 'Neutro / Lateral' : x > -5 ? 'Levemente truncado' : 'Poucos gols (forte)'; }
  function rotVies(x) { return x >= 4 ? 'Forte Over' : x >= 1.5 ? 'Leve Over' : x > -1.5 ? 'Neutro' : x > -4 ? 'Leve Under' : 'Forte Under'; }
  function classe(x) { return x >= 1.5 ? 'gi-up' : x <= -1.5 ? 'gi-down' : 'gi-mid'; }

  function analisa(lg) {
    if (!window.AcumGuard || !window.AcumGuard.serieHoje) return null;
    var s5 = window.AcumGuard.serieHoje(lg, MERC.m5), s25 = window.AcumGuard.serieHoje(lg, MERC.m25), s35 = window.AcumGuard.serieHoje(lg, MERC.m35);
    if (!s5 || !s25 || !s35) return null;
    var a5 = le(s5.line), a25 = le(s25.line), a35 = le(s35.line);
    return { n: s5.line.length, a5: a5, a25: a25, a35: a35 };
  }

  function observacao(r, amb, v25, v35) {
    var a = r.a5, t = [];
    if (a.cruz === 'death' && a.ha <= 10) t.push('5+ com Death Cross recente');
    else if (a.cruz === 'golden' && a.ha <= 10) t.push('5+ com Golden Cross recente');
    else t.push('5+ ' + (a.m9 > a.m21 ? 'com MM9 acima da MM21' : 'com MM9 abaixo da MM21'));
    if (a.pos <= 15) t.push('no fundo do dia'); else if (a.pos >= 85) t.push('no topo do dia');
    var f1 = t.join(' e ') + '.';
    var f2 = '';
    if (r.a35.s * a.s > 0 && Math.abs(r.a35.s) >= 3) f2 = '3.5 confirma o 5+';
    else if (r.a25.s * a.s < 0) f2 = '2.5 diverge do 5+ (' + (r.a25.s > 0 ? 'segurando' : 'mais fraco') + ')';
    if (a.rsi <= 32) f2 += (f2 ? '; ' : '') + 'RSI ' + a.rsi.toFixed(0) + ' em sobrevenda, pode respirar — só vale com o 5+ voltando acima da MM9';
    else if (a.rsi >= 68) f2 += (f2 ? '; ' : '') + 'RSI ' + a.rsi.toFixed(0) + ' esticado, cuidado com correção';
    return f1 + (f2 ? ' ' + f2.charAt(0).toUpperCase() + f2.slice(1) + '.' : '');
  }


  /* ---------- janela flutuante (arrastavel, posicao salva) ---------- */
  var LS_FLUT = 'amd_gi_flutuante', LS_POS = 'amd_gi_pos', ancora = null;
  function alternaFlutuante(forcar) {
    var b = document.getElementById('golsInsight'); if (!b) return;
    var vira = forcar === true ? true : !b.classList.contains('gi-float');
    var btn = b.querySelector('[data-acao]');
    if (vira) {
      document.body.appendChild(b);
      b.classList.add('gi-float');
      var pos = null; try { pos = JSON.parse(localStorage.getItem(LS_POS) || 'null'); } catch (e) {}
      var x = pos ? pos.x : window.innerWidth - 460, y = pos ? pos.y : 90;
      posiciona(b, x, y);
      if (btn) { btn.textContent = '⤓ fixar'; btn.title = 'Voltar para baixo do gráfico'; }
    } else {
      b.classList.remove('gi-float'); b.style.left = b.style.top = '';
      if (ancora && ancora.pai) ancora.pai.insertBefore(b, ancora.depois ? ancora.depois.nextSibling : null);
      if (btn) { btn.textContent = '⧉ flutuar'; btn.title = 'Virar janela flutuante (arraste pela barra)'; }
    }
    try { localStorage.setItem(LS_FLUT, vira ? '1' : '0'); } catch (e) {}
  }
  function posiciona(b, x, y) {
    var w = b.offsetWidth || 420, h = b.offsetHeight || 200;
    x = Math.max(4, Math.min(window.innerWidth - Math.min(w, window.innerWidth) - 4, x));
    y = Math.max(4, Math.min(window.innerHeight - 40, y));
    b.style.left = x + 'px'; b.style.top = y + 'px';
    return { x: x, y: y };
  }
  function ligaArraste(b) {
    var bar = b.querySelector('.gi-bar'), ini = null;
    var down = function (e) {
      if (!b.classList.contains('gi-float') || (e.target.closest && e.target.closest('button'))) return;
      var p = e.touches ? e.touches[0] : e, r = b.getBoundingClientRect();
      ini = { dx: p.clientX - r.left, dy: p.clientY - r.top }; e.preventDefault();
    };
    var move = function (e) {
      if (!ini) return;
      var p = e.touches ? e.touches[0] : e;
      posiciona(b, p.clientX - ini.dx, p.clientY - ini.dy); if (e.cancelable) e.preventDefault();
    };
    var up = function () {
      if (!ini) return; ini = null;
      try { localStorage.setItem(LS_POS, JSON.stringify({ x: parseInt(b.style.left, 10), y: parseInt(b.style.top, 10) })); } catch (e) {}
    };
    bar.addEventListener('mousedown', down); bar.addEventListener('touchstart', down, { passive: false });
    window.addEventListener('mousemove', move); window.addEventListener('touchmove', move, { passive: false });
    window.addEventListener('mouseup', up); window.addEventListener('touchend', up);
    window.addEventListener('resize', function () { if (b.classList.contains('gi-float')) posiciona(b, parseInt(b.style.left, 10) || 0, parseInt(b.style.top, 10) || 0); });
  }
  function box() {
    var b = document.getElementById('golsInsight');
    if (b) return b;
    var ref = document.getElementById('traderBox') || document.getElementById('tendencia');
    if (!ref || !ref.parentNode) return null;
    b = document.createElement('div'); b.id = 'golsInsight'; b.className = 'gols-insight';
    b.innerHTML = '<div class="gi-bar"><span class="gi-titulo">⚽ Gols Insight</span>' +
      '<button type="button" class="gi-btn" data-acao="flutuar" title="Virar janela flutuante (arraste pela barra)">⧉ flutuar</button></div>' +
      '<div class="gi-body"></div>';
    ref.parentNode.insertBefore(b, ref.nextSibling);
    ancora = { pai: ref.parentNode, depois: ref };
    b.querySelector('[data-acao]').addEventListener('click', function (e) { e.stopPropagation(); alternaFlutuante(); });
    ligaArraste(b);
    try { if (localStorage.getItem(LS_FLUT) === '1') setTimeout(function () { alternaFlutuante(true); }, 0); } catch (e) {}
    return b;
  }

  function desenha() {
    var b = box(); if (!b) return;
    if (!ligado()) { b.hidden = true; return; }
    b.hidden = false;
    var lg = liga(), r = lg ? analisa(lg) : null, html;
    if (!r || !r.a5 || !r.a25 || !r.a35) {
      html = '<div class="gi-l">Aguardando jogos do dia (mínimo 25 no gráfico 00h)…</div>';
    } else {
      var a5 = r.a5, base = a5.s + 0.3 * (r.a25.s + r.a35.s) / 2;
      var v25 = a5.s * 0.45 + r.a25.s * 0.55, v35 = a5.s * 0.6 + r.a35.s * 0.5;
      var forca = Math.abs(base) >= 5 ? 'Forte' : Math.abs(base) >= 2 ? 'Moderada' : 'Fraca'; /* alinhado com o ambiente */
      var aviso = r.n < 60 ? ' <span class="gi-aviso">· só ' + r.n + ' jogos no dia, leitura fraca</span>' : '';
      var fmt = function (a) { return a.v.toFixed(1) + '% · MM9 ' + a.m9.toFixed(2) + (a.m9 > a.m21 ? ' > ' : ' < ') + 'MM21 ' + a.m21.toFixed(2) + ' · RSI ' + a.rsi.toFixed(0) + ' · ' + (a.dir > 0 ? '▲' : a.dir < 0 ? '▼' : '▬'); };
      html = (aviso ? '<div class="gi-l">' + aviso + '</div>' : '') +
        '<div class="gi-l"><span class="gi-k">Ambiente de Gols:</span> <b class="' + classe(base) + '">' + rotAmb(base) + '</b></div>' +
        '<div class="gi-l"><span class="gi-k">Viés 2.5:</span> <b class="' + classe(v25) + '">' + rotVies(v25) + '</b></div>' +
        '<div class="gi-l"><span class="gi-k">Viés 3.5:</span> <b class="' + classe(v35) + '">' + rotVies(v35) + '</b></div>' +
        '<div class="gi-l"><span class="gi-k">Força da tendência:</span> <b>' + forca + '</b></div>' +
        '<div class="gi-l"><span class="gi-k">Observação:</span> ' + observacao(r) + '</div>' +
        '<div class="gi-dados">5+ ' + fmt(a5) + (a5.cruz ? ' · ' + (a5.cruz === 'golden' ? 'Golden' : 'Death') + ' há ' + a5.ha + 'j' : '') +
        ' │ 2.5 ' + fmt(r.a25) + ' │ 3.5 ' + fmt(r.a35) + '</div>';
    }
    if (html !== ultimoHtml) { b.querySelector('.gi-body').innerHTML = html; ultimoHtml = html; }
    var tt = b.querySelector('.gi-titulo'); if (tt) tt.textContent = '⚽ Gols Insight' + (lg ? ' · ' + lg.toUpperCase() : '');
  }

  function init() {
    var c = chip();
    if (c && !localStorage.getItem(LS)) { c.classList.add('on'); localStorage.setItem(LS, '1'); }
    document.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('#overlays .chip, [data-liga], .chart-liga')) setTimeout(function () { ultimoHtml = ''; desenha(); }, 700);
    });
    desenha(); setInterval(desenha, 5000);
  }
  window.GolsInsight = { desenha: desenha, analisa: analisa };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 1800); });
  else setTimeout(init, 1800);
})();
