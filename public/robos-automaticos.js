(function () {
  "use strict";

  const ORDER = ["o35", "o25", "o25b", "ambas"];
  const FALLBACK_NAMES = { o35: "O3.5", o25: "O2.5 A", o25b: "O2.5 B", ambas: "AMBAS" };
  const STATUS = {
    GREEN: ["GREEN", "green"],
    RED_CICLO: ["RED (3 tiros)", "red"],
    DESCARTADO: ["CANCELADO", "neutral"],
    GREEN_OBS: ["OBSERVAÇÃO GREEN", "green"],
    ABORT: ["ABORTADO", "neutral"]
  };

  const $ = id => document.getElementById(id);
  const number = value => Number.isFinite(Number(value)) ? Number(value) : 0;
  const units = value => {
    const n = number(value);
    return `${n > 0 ? "+" : ""}${n.toFixed(1)}u`;
  };
  const dateTime = value => {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "Horário indisponível" : d.toLocaleString("pt-BR", {
      timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
    });
  };
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function stat(label, value, className) {
    const node = el("div", className || "");
    node.append(el("span", "", label), el("strong", "", value));
    return node;
  }

  function renderCard(key, data) {
    const card = el("article", "rb-auto-card");
    const head = el("header");
    const title = el("div");
    title.append(el("small", "", "ROBÔ AUTOMÁTICO"), el("h3", "", data.nome || FALLBACK_NAMES[key] || key.toUpperCase()));
    const active = Boolean(data.cicloView);
    head.append(title, el("span", `rb-auto-state ${active ? "active" : "watching"}`, active ? "CICLO EM ANDAMENTO" : "EM VIGÍLIA"));
    card.append(head);

    /* placar: SEMANA (zera toda segunda) e MÊS (zera no dia 1) */
    const bloco = (rotulo, p) => {
      p = p || {};
      card.append(el("div", "rb-auto-periodo", rotulo));
      const stats = el("div", "rb-auto-card-stats");
      stats.append(
        stat("SALDO", units(p.saldo), number(p.saldo) >= 0 ? "positive" : "negative"),
        stat("GREEN", String(number(p.greens))),
        stat("RED", String(number(p.reds))),
        stat("CICLOS", String(number(p.ciclos)))
      );
      card.append(stats);
    };
    bloco("SEMANA", data.semana);
    bloco("MÊS", data.mes);

    if (active) {
      const cycle = data.cicloView || {};
      const target = cycle.alvo || {};
      const detail = el("div", "rb-auto-cycle");
      const line = el("div", "rb-auto-cycle-title");
      line.append(el("b", "", cycle.liga || "Liga"), el("span", "", `Tiro ${number(cycle.degrau) + 1} de 3`));
      detail.append(line);
      if (target.h || target.jogo) {
        detail.append(el("p", "", `Próxima entrada: ${target.h || "--:--"} · ${target.jogo || "jogo aguardando"}${target.odd ? ` · odd ${number(target.odd).toFixed(2)}` : ""}`));
      }
      const plan = el("div", "rb-auto-plan");
      const shots = Array.isArray(cycle.plano) && cycle.plano.length ? cycle.plano : (Array.isArray(cycle.tiros) ? cycle.tiros : []);
      shots.forEach((shot, index) => {
        const row = el("div", index === number(cycle.degrau) ? "current" : "");
        row.append(el("b", "", `T${index + 1}`), el("span", "", `${shot.h || "--:--"} · ${shot.jogo || "aguardando"}`), el("em", "", shot.odd ? `@${number(shot.odd).toFixed(2)}` : ""));
        plan.append(row);
      });
      detail.append(plan);
      card.append(detail);
    } else {
      card.append(el("p", "rb-auto-watching", "Aguardando o próximo sinal válido. O painel atualiza automaticamente."));
    }
    card.append(telegramRow(key, card));
    return card;
  }

  /* Telegram por robo: chave liga/desliga em cada card */
  let tg = { conectado: false, configurado: true, ligados: {} };
  async function carregaTg() {
    try {
      const r = await fetch("/api/robo/telegram", { credentials: "same-origin", cache: "no-store" });
      if (r.ok) tg = await r.json();
    } catch (e) {}
  }
  function aviso(card, texto) {
    let a = card.querySelector(".rb-tg-aviso");
    if (!a) { a = el("p", "rb-tg-aviso"); card.append(a); }
    a.innerHTML = texto;
  }
  function telegramRow(key, card) {
    const box = el("div", "rb-tg");
    const lin = el("label", "rb-tg-linha");
    const nome = el("span", "rb-tg-nome");
    nome.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#29a9eb"/><path d="M5.4 11.8l11.1-4.3c.5-.2 1 .1.8.9l-1.9 8.9c-.1.6-.5.8-1 .5l-2.9-2.1-1.4 1.3c-.2.2-.3.3-.6.3l.2-2.9 5.4-4.9c.2-.2 0-.3-.3-.1l-6.7 4.2-2.8-.9c-.6-.2-.6-.6.1-.9z" fill="#fff"/></svg><b>Enviar para o Telegram</b>';
    const chave = el("input", "rb-tg-chave");
    chave.type = "checkbox";
    chave.checked = !!(tg.ligados || {})[key];
    chave.setAttribute("aria-label", "Enviar " + (FALLBACK_NAMES[key] || key) + " para o Telegram");
    const trilho = el("span", "rb-tg-trilho");
    lin.append(nome, chave, trilho);
    box.append(lin, el("p", "rb-tg-desc", "Receba o início, os tiros e o resultado dos novos ciclos."));
    chave.addEventListener("change", async () => {
      const ligar = chave.checked;
      if (ligar && !tg.conectado) {
        chave.checked = false;
        aviso(box, 'Conecte seu Telegram primeiro em <a href="robo-manual.html">Robôs manuais → Telegram</a>.');
        return;
      }
      chave.disabled = true;
      try {
        const r = await fetch("/api/robo/telegram", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mkt: key, ligado: ligar }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.erro || "HTTP " + r.status);
        tg.ligados = j.ligados || tg.ligados;
        aviso(box, ligar ? "Ligado. Os próximos ciclos chegam no seu Telegram." : "Desligado.");
      } catch (e) {
        chave.checked = !ligar;
        aviso(box, "Não deu para salvar agora. Tente de novo.");
      } finally { chave.disabled = false; }
    });
    return box;
  }

  function renderHistory(items) {
    const list = $("rbAutoHistoryList");
    list.replaceChildren();
    $("rbAutoHistoryCount").textContent = String(items.length);
    if (!items.length) {
      list.append(el("div", "rb-auto-empty", "Ainda não há resultados concluídos salvos."));
      return;
    }
    items.slice(0, 80).forEach(item => {
      const row = el("article", "rb-auto-history-row");
      const copy = el("div");
      copy.append(el("h4", "", `${item.nome} · ${dateTime(item.quando)}`), el("p", "", item.detalhe || "Resultado registrado pelo robô."));
      const info = STATUS[item.resultado] || [String(item.resultado || "REGISTRO").replaceAll("_", " "), "neutral"];
      const result = el("div", "rb-auto-history-result");
      result.append(el("span", info[1], info[0]), el("strong", number(item.unidades) >= 0 ? "positive" : "negative", units(item.unidades)));
      row.append(copy, result);
      list.append(row);
    });
  }

  function render(payload) {
    const cards = $("rbAutoCards");
    cards.replaceChildren();
    let active = 0;
    let greens = 0;
    let reds = 0;
    let balance = 0;
    let mG = 0, mR = 0, mS = 0;
    const history = [];

    ORDER.forEach(key => {
      const data = payload && payload[key] ? payload[key] : {};
      const sem = data.semana || {}, mes = data.mes || {};
      if (data.cicloView) active += 1;
      greens += number(sem.greens);
      reds += number(sem.reds);
      balance += number(sem.saldo);
      mG += number(mes.greens); mR += number(mes.reds); mS += number(mes.saldo);
      (Array.isArray(data.historico) ? data.historico : []).forEach(item => history.push({ ...item, nome: data.nome || FALLBACK_NAMES[key] }));
      cards.append(renderCard(key, data));
    });

    history.sort((a, b) => new Date(b.quando).getTime() - new Date(a.quando).getTime());
    $("rbAutoActive").textContent = String(active);
    $("rbAutoGreens").textContent = String(greens);
    $("rbAutoReds").textContent = String(reds);
    $("rbAutoBalance").textContent = units(balance);
    $("rbAutoBalance").className = balance >= 0 ? "positive" : "negative";
    const mesTxt = (id, txt) => {
      const box = $(id).parentElement; let m = box.querySelector(".rb-auto-mes");
      if (!m) { m = el("small", "rb-auto-mes"); box.append(m); }
      m.textContent = txt;
    };
    mesTxt("rbAutoGreens", "mês: " + mG);
    mesTxt("rbAutoReds", "mês: " + mR);
    mesTxt("rbAutoBalance", "mês: " + units(mS));
    document.querySelectorAll(".rb-auto-summary span").forEach(sp => {
      if (/^(GREENS|REDS|SALDO)$/.test(sp.textContent.trim())) sp.textContent = sp.textContent.trim() + " · SEMANA";
    });
    renderHistory(history);
  }

  async function refresh() {
    if (document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("rb-tg-chave")) return;
    await carregaTg();
    try {
      const response = await fetch("/api/robo?view=panel", { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      render(await response.json());
    } catch (error) {
      const cards = $("rbAutoCards");
      cards.replaceChildren(el("div", "rb-auto-empty error", "Não foi possível atualizar agora. Uma nova tentativa será feita automaticamente."));
    }
  }

  refresh();
  window.setInterval(() => { if (!document.hidden) refresh(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
}());
