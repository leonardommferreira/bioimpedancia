(() => {
  "use strict";

  const STORAGE_KEY_FORM = "bioimpedancia_form_v1";
  const STORAGE_KEY_HISTORY = "bioimpedancia_history_v1";
  const EPSILON = 0.005; // 5g threshold for "estável"

  const els = {
    prevLabel: document.getElementById("prevLabel"),
    prevWeight: document.getElementById("prevWeight"),
    prevFat: document.getElementById("prevFat"),
    prevMuscle: document.getElementById("prevMuscle"),
    currLabel: document.getElementById("currLabel"),
    currWeight: document.getElementById("currWeight"),
    currFat: document.getElementById("currFat"),
    currMuscle: document.getElementById("currMuscle"),

    validationWarning: document.getElementById("validationWarning"),
    resultsSection: document.getElementById("resultsSection"),
    emptyState: document.getElementById("emptyState"),
    summaryHeadline: document.getElementById("summaryHeadline"),

    kpiMuscle: document.getElementById("kpiMuscle"),
    muscleStatusPill: document.getElementById("muscleStatusPill"),
    muscleDeltaKg: document.getElementById("muscleDeltaKg"),
    muscleDetail: document.getElementById("muscleDetail"),
    musclePctDelta: document.getElementById("musclePctDelta"),

    kpiFat: document.getElementById("kpiFat"),
    fatStatusPill: document.getElementById("fatStatusPill"),
    fatDeltaKg: document.getElementById("fatDeltaKg"),
    fatDetail: document.getElementById("fatDetail"),
    fatPctDelta: document.getElementById("fatPctDelta"),

    weightStatusPill: document.getElementById("weightStatusPill"),
    weightDeltaKg: document.getElementById("weightDeltaKg"),
    weightDetail: document.getElementById("weightDetail"),

    barPrevLabel: document.getElementById("barPrevLabel"),
    barPrevTotal: document.getElementById("barPrevTotal"),
    barPrevMuscle: document.getElementById("barPrevMuscle"),
    barPrevFat: document.getElementById("barPrevFat"),
    barPrevOther: document.getElementById("barPrevOther"),

    barCurrLabel: document.getElementById("barCurrLabel"),
    barCurrTotal: document.getElementById("barCurrTotal"),
    barCurrMuscle: document.getElementById("barCurrMuscle"),
    barCurrFat: document.getElementById("barCurrFat"),
    barCurrOther: document.getElementById("barCurrOther"),

    thPrev: document.getElementById("thPrev"),
    thCurr: document.getElementById("thCurr"),
    breakdownBody: document.getElementById("breakdownBody"),

    btnExample: document.getElementById("btnExample"),
    btnEmptyExample: document.getElementById("btnEmptyExample"),
    btnClear: document.getElementById("btnClear"),
    btnShiftMonth: document.getElementById("btnShiftMonth"),
    btnShare: document.getElementById("btnShare"),
    btnSaveHistory: document.getElementById("btnSaveHistory"),
    btnClearHistory: document.getElementById("btnClearHistory"),

    historyList: document.getElementById("historyList"),
    historyEmpty: document.getElementById("historyEmpty"),
    toast: document.getElementById("toast"),
  };

  let toastTimer = null;
  let lastComputed = null;

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("show");
    }, 2400);
  }

  function parseDecimal(raw) {
    if (typeof raw !== "string") return NaN;
    const cleaned = raw
      .trim()
      .replace(/\s+/g, "")
      .replace(/kg$/i, "")
      .replace(/%$/, "")
      .replace(",", ".");
    if (!cleaned) return NaN;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : NaN;
  }

  function fmtNum(value, decimals = 2) {
    return value.toLocaleString("pt-BR", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  }

  function fmtSignedKg(value) {
    const abs = Math.abs(value);
    if (abs < EPSILON) return "0,00 kg";
    const sign = value > 0 ? "+" : "-";
    return `${sign}${fmtNum(abs, 2)} kg`;
  }

  function fmtKg(value) {
    return `${fmtNum(value, 2)} kg`;
  }

  function fmtSignedPctPoints(value) {
    const abs = Math.abs(value);
    if (abs < 0.005) return "0,0 p.p.";
    const sign = value > 0 ? "+" : "-";
    return `${sign}${fmtNum(abs, 1)} p.p.`;
  }

  function fmtInputValue(num) {
    return String(num).replace(".", ",");
  }

  function computeMonth(weight, fatPct, musclePct) {
    const fatKg = weight * (fatPct / 100);
    const muscleKg = weight * (musclePct / 100);
    const otherKg = weight - fatKg - muscleKg;
    const otherPct = 100 - fatPct - musclePct;
    return { weight, fatPct, musclePct, fatKg, muscleKg, otherKg, otherPct };
  }

  function getDefaultMonthLabels() {
    const now = new Date();
    const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const fmt = (d) =>
      d
        .toLocaleDateString("pt-BR", { month: "short", year: "numeric" })
        .replace(".", "")
        .replace(/^./, (c) => c.toUpperCase());
    return { prev: fmt(prev), curr: fmt(now) };
  }

  function readFormState() {
    return {
      prevLabel: els.prevLabel.value,
      prevWeight: els.prevWeight.value,
      prevFat: els.prevFat.value,
      prevMuscle: els.prevMuscle.value,
      currLabel: els.currLabel.value,
      currWeight: els.currWeight.value,
      currFat: els.currFat.value,
      currMuscle: els.currMuscle.value,
    };
  }

  function saveFormState() {
    try {
      localStorage.setItem(STORAGE_KEY_FORM, JSON.stringify(readFormState()));
    } catch (_) {
      // Ignore storage errors (private mode / quota)
    }
  }

  function loadFormState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_FORM);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object") return;
      els.prevLabel.value = data.prevLabel || "";
      els.prevWeight.value = data.prevWeight || "";
      els.prevFat.value = data.prevFat || "";
      els.prevMuscle.value = data.prevMuscle || "";
      els.currLabel.value = data.currLabel || "";
      els.currWeight.value = data.currWeight || "";
      els.currFat.value = data.currFat || "";
      els.currMuscle.value = data.currMuscle || "";
    } catch (_) {
      // Ignore invalid JSON
    }
  }

  function setCardState(cardEl, pillEl, state, pillText) {
    cardEl.classList.remove("is-good", "is-bad");
    pillEl.classList.remove("good", "bad", "neutral");
    if (state === "good") {
      cardEl.classList.add("is-good");
      pillEl.classList.add("good");
    } else if (state === "bad") {
      cardEl.classList.add("is-bad");
      pillEl.classList.add("bad");
    } else {
      pillEl.classList.add("neutral");
    }
    pillEl.textContent = pillText;
  }

  function buildSummaryHtml(dMuscle, dFat, dWeight) {
    const musclePart =
      dMuscle > EPSILON
        ? `ganhou <strong>${fmtNum(dMuscle, 2)} kg</strong> de músculo`
        : dMuscle < -EPSILON
          ? `perdeu <strong>${fmtNum(Math.abs(dMuscle), 2)} kg</strong> de músculo`
          : `manteve a massa de músculo (<strong>0,00 kg</strong>)`;

    const fatPart =
      dFat < -EPSILON
        ? `perdeu <strong>${fmtNum(Math.abs(dFat), 2)} kg</strong> de gordura`
        : dFat > EPSILON
          ? `ganhou <strong>${fmtNum(dFat, 2)} kg</strong> de gordura`
          : `manteve a gordura (<strong>0,00 kg</strong>)`;

    if (Math.abs(dWeight) < 0.15 && dMuscle > EPSILON && dFat < -EPSILON) {
      return `Você ${musclePart} e ${fatPart} — ótima recomposição corporal, mesmo com a balança quase igual!`;
    }

    return `Você ${musclePart} e ${fatPart}.`;
  }

  function render() {
    const pw = parseDecimal(els.prevWeight.value);
    const pf = parseDecimal(els.prevFat.value);
    const pm = parseDecimal(els.prevMuscle.value);

    const cw = parseDecimal(els.currWeight.value);
    const cf = parseDecimal(els.currFat.value);
    const cm = parseDecimal(els.currMuscle.value);

    const allNumbers = [pw, pf, pm, cw, cf, cm];
    const anyFilled = [
      els.prevWeight.value,
      els.prevFat.value,
      els.prevMuscle.value,
      els.currWeight.value,
      els.currFat.value,
      els.currMuscle.value,
    ].some((v) => v.trim() !== "");

    if (allNumbers.some((n) => Number.isNaN(n))) {
      lastComputed = null;
      els.validationWarning.classList.add("hidden");
      els.resultsSection.classList.add("hidden");
      els.emptyState.classList.remove("hidden");
      if (anyFilled) {
        // Keep silent until all 6 fields are filled unless invalid negative
        if (allNumbers.some((n) => !Number.isNaN(n) && n < 0)) {
          els.validationWarning.textContent = "Informe apenas valores positivos.";
          els.validationWarning.classList.remove("hidden");
        }
      }
      return;
    }

    if (pw <= 0 || cw <= 0) {
      lastComputed = null;
      els.validationWarning.textContent = "O peso precisa ser maior que zero nos dois meses.";
      els.validationWarning.classList.remove("hidden");
      els.resultsSection.classList.add("hidden");
      els.emptyState.classList.add("hidden");
      return;
    }

    if (pf < 0 || pm < 0 || cf < 0 || cm < 0 || pf > 100 || pm > 100 || cf > 100 || cm > 100) {
      lastComputed = null;
      els.validationWarning.textContent = "Os percentuais de gordura e músculo devem estar entre 0% e 100%.";
      els.validationWarning.classList.remove("hidden");
      els.resultsSection.classList.add("hidden");
      els.emptyState.classList.add("hidden");
      return;
    }

    if (pf + pm > 100 || cf + cm > 100) {
      lastComputed = null;
      els.validationWarning.textContent = "A soma de % gordura + % músculo não pode passar de 100%. Verifique os valores digitados.";
      els.validationWarning.classList.remove("hidden");
      els.resultsSection.classList.add("hidden");
      els.emptyState.classList.add("hidden");
      return;
    }

    els.validationWarning.classList.add("hidden");
    els.emptyState.classList.add("hidden");
    els.resultsSection.classList.remove("hidden");

    const prev = computeMonth(pw, pf, pm);
    const curr = computeMonth(cw, cf, cm);

    const dWeight = curr.weight - prev.weight;
    const dFatKg = curr.fatKg - prev.fatKg;
    const dMuscleKg = curr.muscleKg - prev.muscleKg;
    const dOtherKg = curr.otherKg - prev.otherKg;
    const dFatPct = curr.fatPct - prev.fatPct;
    const dMusclePct = curr.musclePct - prev.musclePct;

    const prevName = els.prevLabel.value.trim() || "Anterior";
    const currName = els.currLabel.value.trim() || "Atual";

    lastComputed = {
      prevName,
      currName,
      prev,
      curr,
      dWeight,
      dFatKg,
      dMuscleKg,
      dOtherKg,
      dFatPct,
      dMusclePct,
    };

    // Headline summary
    els.summaryHeadline.innerHTML = buildSummaryHtml(dMuscleKg, dFatKg, dWeight);

    // Muscle KPI (higher is better)
    els.muscleDeltaKg.textContent = fmtSignedKg(dMuscleKg);
    els.muscleDetail.textContent = `${fmtKg(prev.muscleKg)} → ${fmtKg(curr.muscleKg)}`;
    els.musclePctDelta.textContent = `${fmtNum(prev.musclePct, 1)}% → ${fmtNum(curr.musclePct, 1)}% (${fmtSignedPctPoints(dMusclePct)})`;
    if (dMuscleKg > EPSILON) {
      setCardState(els.kpiMuscle, els.muscleStatusPill, "good", "Ganhou");
    } else if (dMuscleKg < -EPSILON) {
      setCardState(els.kpiMuscle, els.muscleStatusPill, "bad", "Perdeu");
    } else {
      setCardState(els.kpiMuscle, els.muscleStatusPill, "neutral", "Estável");
    }

    // Fat KPI (lower is better)
    els.fatDeltaKg.textContent = fmtSignedKg(dFatKg);
    els.fatDetail.textContent = `${fmtKg(prev.fatKg)} → ${fmtKg(curr.fatKg)}`;
    els.fatPctDelta.textContent = `${fmtNum(prev.fatPct, 1)}% → ${fmtNum(curr.fatPct, 1)}% (${fmtSignedPctPoints(dFatPct)})`;
    if (dFatKg < -EPSILON) {
      setCardState(els.kpiFat, els.fatStatusPill, "good", "Perdeu");
    } else if (dFatKg > EPSILON) {
      setCardState(els.kpiFat, els.fatStatusPill, "bad", "Ganhou");
    } else {
      setCardState(els.kpiFat, els.fatStatusPill, "neutral", "Estável");
    }

    // Total Weight KPI
    els.weightDeltaKg.textContent = fmtSignedKg(dWeight);
    els.weightDetail.textContent = `${fmtKg(prev.weight)} → ${fmtKg(curr.weight)}`;
    els.weightStatusPill.textContent =
      dWeight > EPSILON ? "Subiu" : dWeight < -EPSILON ? "Baixou" : "Estável";

    // Stacked bars
    els.barPrevLabel.textContent = prevName;
    els.barPrevTotal.textContent = fmtKg(prev.weight);
    els.barPrevMuscle.style.width = `${prev.musclePct}%`;
    els.barPrevFat.style.width = `${prev.fatPct}%`;
    els.barPrevOther.style.width = `${Math.max(0, prev.otherPct)}%`;

    els.barCurrLabel.textContent = currName;
    els.barCurrTotal.textContent = fmtKg(curr.weight);
    els.barCurrMuscle.style.width = `${curr.musclePct}%`;
    els.barCurrFat.style.width = `${curr.fatPct}%`;
    els.barCurrOther.style.width = `${Math.max(0, curr.otherPct)}%`;

    // Table
    els.thPrev.textContent = prevName;
    els.thCurr.textContent = currName;

    const muscleClass = dMuscleKg > EPSILON ? "delta-good" : dMuscleKg < -EPSILON ? "delta-bad" : "delta-neutral";
    const fatClass = dFatKg < -EPSILON ? "delta-good" : dFatKg > EPSILON ? "delta-bad" : "delta-neutral";

    els.breakdownBody.innerHTML = `
      <tr>
        <td>Músculo</td>
        <td>${fmtKg(prev.muscleKg)}</td>
        <td>${fmtKg(curr.muscleKg)}</td>
        <td class="${muscleClass}">${fmtSignedKg(dMuscleKg)}</td>
      </tr>
      <tr>
        <td>Gordura</td>
        <td>${fmtKg(prev.fatKg)}</td>
        <td>${fmtKg(curr.fatKg)}</td>
        <td class="${fatClass}">${fmtSignedKg(dFatKg)}</td>
      </tr>
      <tr>
        <td>Outros</td>
        <td>${fmtKg(prev.otherKg)}</td>
        <td>${fmtKg(curr.otherKg)}</td>
        <td class="delta-neutral">${fmtSignedKg(dOtherKg)}</td>
      </tr>
      <tr class="row-total">
        <td>Peso total</td>
        <td>${fmtKg(prev.weight)}</td>
        <td>${fmtKg(curr.weight)}</td>
        <td>${fmtSignedKg(dWeight)}</td>
      </tr>
    `;
  }

  /* HISTORY */
  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
      if (!raw) return [];
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory(list) {
    try {
      localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(list));
    } catch (_) {
      showToast("Não foi possível salvar no navegador.");
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderHistory() {
    const list = loadHistory();
    els.historyList.innerHTML = "";

    if (list.length === 0) {
      els.historyEmpty.classList.remove("hidden");
      els.btnClearHistory.classList.add("hidden");
      return;
    }

    els.historyEmpty.classList.add("hidden");
    els.btnClearHistory.classList.remove("hidden");

    list.forEach((item) => {
      const m = computeMonth(item.weight, item.fatPct, item.musclePct);
      const li = document.createElement("li");
      li.className = "history-item";
      li.innerHTML = `
        <div class="history-item-top">
          <span class="history-date">${escapeHtml(item.label)}</span>
          <span class="bar-total">${fmtKg(m.weight)}</span>
        </div>
        <div class="history-metrics">
          <span>Músculo: <strong>${fmtKg(m.muscleKg)}</strong> (${fmtNum(m.musclePct, 1)}%)</span>
          <span>Gordura: <strong>${fmtKg(m.fatKg)}</strong> (${fmtNum(m.fatPct, 1)}%)</span>
        </div>
        <div class="history-actions">
          <button type="button" class="btn-mini" data-action="load-prev" data-id="${escapeHtml(item.id)}">Usar como Anterior</button>
          <button type="button" class="btn-mini" data-action="load-curr" data-id="${escapeHtml(item.id)}">Usar como Atual</button>
          <button type="button" class="btn-mini btn-mini-del" data-action="delete" data-id="${escapeHtml(item.id)}">Excluir</button>
        </div>
      `;
      els.historyList.appendChild(li);
    });
  }

  function saveCurrentToHistory() {
    if (!lastComputed) {
      showToast("Preencha todos os campos primeiro.");
      return;
    }
    const defaults = getDefaultMonthLabels();
    const label = els.currLabel.value.trim() || defaults.curr;
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      label,
      weight: lastComputed.curr.weight,
      fatPct: lastComputed.curr.fatPct,
      musclePct: lastComputed.curr.musclePct,
      savedAt: new Date().toISOString(),
    };
    const list = loadHistory();
    list.unshift(entry);
    saveHistory(list.slice(0, 36));
    renderHistory();
    showToast(`"${label}" salvo no histórico!`);
  }

  /* ACTIONS */
  function fillExample() {
    const defaults = getDefaultMonthLabels();
    // Example where weight stays 80.0 kg, muscle +1.00 kg, fat -1.00 kg
    els.prevLabel.value = defaults.prev;
    els.prevWeight.value = "80,0";
    els.prevFat.value = "30,0";
    els.prevMuscle.value = "30,0";

    els.currLabel.value = defaults.curr;
    els.currWeight.value = "80,0";
    els.currFat.value = "28,75";
    els.currMuscle.value = "31,25";

    saveFormState();
    render();
    showToast("Exemplo preenchido!");
  }

  function clearForm() {
    els.prevLabel.value = "";
    els.prevWeight.value = "";
    els.prevFat.value = "";
    els.prevMuscle.value = "";
    els.currLabel.value = "";
    els.currWeight.value = "";
    els.currFat.value = "";
    els.currMuscle.value = "";
    saveFormState();
    render();
    showToast("Campos limpos.");
  }

  function shiftMonth() {
    const hasCurr =
      els.currWeight.value.trim() ||
      els.currFat.value.trim() ||
      els.currMuscle.value.trim();

    if (!hasCurr) {
      showToast("Preencha o Mês Atual antes de avançar.");
      return;
    }

    els.prevLabel.value = els.currLabel.value;
    els.prevWeight.value = els.currWeight.value;
    els.prevFat.value = els.currFat.value;
    els.prevMuscle.value = els.currMuscle.value;

    els.currLabel.value = "";
    els.currWeight.value = "";
    els.currFat.value = "";
    els.currMuscle.value = "";

    saveFormState();
    render();
    els.currWeight.focus();
    showToast("Mês Atual movido para Mês Anterior!");
  }

  async function shareSummary() {
    if (!lastComputed) return;
    const c = lastComputed;
    const text = [
      `Bioimpedância (${c.prevName} → ${c.currName})`,
      `• Músculo: ${fmtSignedKg(c.dMuscleKg)} (${fmtKg(c.prev.muscleKg)} → ${fmtKg(c.curr.muscleKg)})`,
      `• Gordura: ${fmtSignedKg(c.dFatKg)} (${fmtKg(c.prev.fatKg)} → ${fmtKg(c.curr.fatKg)})`,
      `• Peso total: ${fmtSignedKg(c.dWeight)} (${fmtKg(c.prev.weight)} → ${fmtKg(c.curr.weight)})`,
    ].join("\n");

    if (navigator.share) {
      try {
        await navigator.share({ title: "Resumo de Bioimpedância", text });
        return;
      } catch (_) {
        // User cancelled or share unavailable -> fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(text);
      showToast("Resumo copiado!");
    } catch (_) {
      showToast("Não foi possível copiar automaticamente.");
    }
  }

  /* EVENT LISTENERS */
  const numericOrder = [
    els.prevWeight,
    els.prevFat,
    els.prevMuscle,
    els.currWeight,
    els.currFat,
    els.currMuscle,
  ];

  numericOrder.forEach((input, idx) => {
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const next = numericOrder[idx + 1];
        if (next) {
          next.focus();
          next.select();
        } else {
          input.blur();
        }
      }
    });
  });

  [
    els.prevLabel,
    els.prevWeight,
    els.prevFat,
    els.prevMuscle,
    els.currLabel,
    els.currWeight,
    els.currFat,
    els.currMuscle,
  ].forEach((input) => {
    input.addEventListener("input", () => {
      saveFormState();
      render();
    });
  });

  els.btnExample.addEventListener("click", fillExample);
  els.btnEmptyExample.addEventListener("click", fillExample);
  els.btnClear.addEventListener("click", clearForm);
  els.btnShiftMonth.addEventListener("click", shiftMonth);
  els.btnShare.addEventListener("click", shareSummary);
  els.btnSaveHistory.addEventListener("click", saveCurrentToHistory);

  els.btnClearHistory.addEventListener("click", () => {
    saveHistory([]);
    renderHistory();
    showToast("Histórico apagado.");
  });

  els.historyList.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const action = btn.dataset.action;
    const id = btn.dataset.id;
    const list = loadHistory();
    const item = list.find((x) => x.id === id);

    if (action === "delete") {
      saveHistory(list.filter((x) => x.id !== id));
      renderHistory();
      showToast("Registro excluído.");
      return;
    }

    if (!item) return;

    if (action === "load-prev") {
      els.prevLabel.value = item.label;
      els.prevWeight.value = fmtInputValue(item.weight);
      els.prevFat.value = fmtInputValue(item.fatPct);
      els.prevMuscle.value = fmtInputValue(item.musclePct);
      showToast(`"${item.label}" carregado como Mês Anterior.`);
    } else if (action === "load-curr") {
      els.currLabel.value = item.label;
      els.currWeight.value = fmtInputValue(item.weight);
      els.currFat.value = fmtInputValue(item.fatPct);
      els.currMuscle.value = fmtInputValue(item.musclePct);
      showToast(`"${item.label}" carregado como Mês Atual.`);
    }

    saveFormState();
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  /* INIT */
  loadFormState();
  render();
  renderHistory();
})();
