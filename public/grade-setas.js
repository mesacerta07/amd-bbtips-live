/* ============================================================================
 * SETAS NA GRADE: em cima de cada resultado, uma seta dizendo se o grafico
 * acumulado 00h do mercado da grade estava SUBINDO (▲ verde) ou DESCENDO
 * (▼ vermelha) logo apos aquele jogo. Direcao = inclinacao da MM9 do 00h
 * (antes de 9 jogos no dia usa a propria linha). Usa os dados do AcumGuard.
 * ========================================================================== */
(function () {
  'use strict';
  /* seta de jogo ja fechado fica CONGELADA: resultado novo nao muda o passado */
  var agendado = false, fixas = {};

  function liga() {
    try { if (window.Real && typeof window.Real.liga === 'function' && window.Real.liga()) return window.Real.liga(); } catch (e) {}
    return (window.state && window.state.liga) || '';
  }
  /* o MESMO mercado que pinta a grade (botao "Mercado:" da grade) */
  function mercado() {
    var b = document.getElementById('mktBtn');
    var t = b ? String(b.textContent || '').replace(/Mercado:\s*/i, '').replace(/[\u2304\u02c5\u25be\u25bc]/g, '').trim() : '';
    if (t) return t;
    try { return (typeof state !== 'undefined' && (state.gradeMercado || state.mercado)) || 'Over 2.5'; } catch (e) { return 'Over 2.5'; }
  }

  function aplica() {
    agendado = false;
    if (!window.AcumGuard || typeof window.AcumGuard.setas !== 'function') return;
    var merc = mercado();
    var mapa = window.AcumGuard.setas(liga(), merc);
    if (!window.AcumGuard.regra(merc)) mapa = {}; /* mercado sem regra (HT, Casa...): sem seta */
    var cels = document.querySelectorAll('#grade .match[data-real="1"]');
    for (var i = 0; i < cels.length; i++) {
      var el = cels[i], j = el.__realJogo, seta = el.querySelector('.seta-mm');
      var d = null;
      if (j && j.resolvido && j.slot) {
        var iso = new Date(Number(j.slot)).toISOString();
        var k = iso.slice(0, 10) + '|' + iso.slice(11, 16) + '|' + (j.timeA || '') + '|' + (j.timeB || '');
        var kf = liga() + '|' + merc + '|' + k;
        if (kf in fixas) d = fixas[kf];
        else if (k in mapa) { d = mapa[k]; fixas[kf] = d; }
      }
      if (d === null) { if (seta) seta.remove(); continue; }
      if (!seta) { seta = document.createElement('span'); seta.className = 'seta-mm'; el.appendChild(seta); }
      var txt = d > 0 ? '▲' : d < 0 ? '▼' : '▬';
      var cls = 'seta-mm ' + (d > 0 ? 'sobe' : d < 0 ? 'desce' : 'lado');
      if (seta.textContent !== txt) seta.textContent = txt;
      if (seta.className !== cls) seta.className = cls;
      seta.title = 'Gráfico 00h (' + mercado() + ') ' + (d > 0 ? 'subindo' : d < 0 ? 'descendo' : 'de lado') + ' (últimos 3 jogos) após este jogo';
    }
  }
  function agenda() { if (!agendado) { agendado = true; setTimeout(aplica, 300); } }

  function init() {
    var grade = document.getElementById('grade');
    if (grade && 'MutationObserver' in window) {
      new MutationObserver(function (ms) {
        for (var i = 0; i < ms.length; i++) {
          var t = ms[i].target;
          if (t && t.classList && t.classList.contains('seta-mm')) continue;
          if (ms[i].addedNodes.length === 1 && ms[i].addedNodes[0].classList && ms[i].addedNodes[0].classList.contains('seta-mm')) continue;
          agenda(); return;
        }
      }).observe(grade, { childList: true, subtree: true, characterData: true });
    }
    setInterval(aplica, 5000);
    agenda();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 1500); });
  else setTimeout(init, 1500);
})();
