(() => {
  "use strict";

  const STORAGE_KEY = "table-stakes-game-v1";
  const defaults = {
    buyIn: 20,
    chipStack: 10000,
    denominations: [25, 100, 500, 1000, 5000],
    players: []
  };

  const colors = ["#72d7aa", "#efc86a", "#ec8e78", "#7eb7df", "#bb91e2", "#81c9c5"];
  const chipColors = ["#d95b52", "#f0ece3", "#3e7fc2", "#272b2a", "#6a4ba3", "#dc9e35", "#3a9a6e"];

  const $ = (selector) => document.querySelector(selector);
  const elements = {
    potValue: $("#potValue"), firstPrize: $("#firstPrize"), secondPrize: $("#secondPrize"),
    payoutNote: $("#payoutNote"), entriesSummary: $("#entriesSummary"), playersSummary: $("#playersSummary"),
    playerList: $("#playerList"), emptyState: $("#emptyState"), clearPlayers: $("#clearPlayers"),
    playerForm: $("#playerForm"), playerName: $("#playerName"), template: $("#playerTemplate"),
    chipBreakdown: $("#chipBreakdown"), chipDescription: $("#chipDescription"), stackTotal: $("#stackTotal"), chipError: $("#chipError"),
    settingsDialog: $("#settingsDialog"), settingsForm: $("#settingsForm"), openSettings: $("#openSettings"), closeSettings: $("#closeSettings"),
    buyIn: $("#buyIn"), chipStack: $("#chipStack"), denominations: $("#denominations"), resetGame: $("#resetGame"),
    confirmDialog: $("#confirmDialog"), confirmTitle: $("#confirmTitle"), confirmMessage: $("#confirmMessage"), confirmAction: $("#confirmAction")
  };

  let state = loadState();
  let pendingConfirmation = null;

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (!saved) return structuredClone(defaults);
      return {
        buyIn: positiveNumber(saved.buyIn, defaults.buyIn),
        chipStack: positiveInteger(saved.chipStack, defaults.chipStack),
        denominations: sanitizeDenominations(saved.denominations) || defaults.denominations,
        players: Array.isArray(saved.players) ? saved.players.filter(validPlayer).map(p => ({ id: String(p.id), name: String(p.name).slice(0, 30), buyIns: positiveInteger(p.buyIns, 1) })) : []
      };
    } catch {
      return structuredClone(defaults);
    }
  }

  function validPlayer(player) { return player && String(player.name || "").trim(); }
  function positiveNumber(value, fallback) { const n = Number(value); return Number.isFinite(n) && n > 0 ? n : fallback; }
  function positiveInteger(value, fallback) { const n = Number(value); return Number.isInteger(n) && n > 0 ? n : fallback; }
  function sanitizeDenominations(values) {
    if (!Array.isArray(values)) return null;
    const clean = [...new Set(values.map(Number).filter(n => Number.isInteger(n) && n > 0 && n <= 1000000))].sort((a,b) => a-b).slice(0, 8);
    return clean.length ? clean : null;
  }
  function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
  function money(value) { return new Intl.NumberFormat(undefined, { style: "currency", currency: "USD", maximumFractionDigits: Number.isInteger(value) ? 0 : 2 }).format(value); }
  function number(value) { return new Intl.NumberFormat().format(value); }
  function plural(count, word) { return `${count} ${word}${count === 1 ? "" : "s"}`; }

  function calculatePayouts() {
    return TableStakesLogic.getPayouts(state.players, state.buyIn);
  }

  function calculateChipBreakdown(target, denominations) {
    return TableStakesLogic.getChipBreakdown(target, denominations);
  }

  function render() {
    const payouts = calculatePayouts();
    elements.potValue.textContent = money(payouts.pot);
    elements.firstPrize.textContent = money(payouts.first);
    elements.secondPrize.textContent = money(payouts.second);
    elements.entriesSummary.textContent = plural(payouts.entries, "entry");
    elements.playersSummary.textContent = plural(state.players.length, "player");
    if (!state.players.length) elements.payoutNote.textContent = "Add players to calculate the prizes.";
    else if (state.players.length === 1) elements.payoutNote.textContent = "Add a second player to activate the runner-up prize.";
    else elements.payoutNote.textContent = `Runner-up prize = highest entry count (${payouts.maxBuyIns}) × ${money(state.buyIn)} buy-in.`;
    renderPlayers();
    renderChips();
    save();
  }

  function renderPlayers() {
    elements.playerList.replaceChildren();
    elements.emptyState.hidden = state.players.length > 0;
    elements.clearPlayers.hidden = state.players.length === 0;
    state.players.forEach((player, index) => {
      const card = elements.template.content.firstElementChild.cloneNode(true);
      card.dataset.id = player.id;
      const avatar = card.querySelector(".avatar");
      avatar.textContent = player.name.trim().charAt(0).toUpperCase();
      avatar.style.setProperty("--avatar-color", colors[index % colors.length]);
      card.querySelector(".player-name").textContent = player.name;
      card.querySelector(".entry-label").textContent = plural(player.buyIns, "entry");
      card.querySelector(".player-total").textContent = money(player.buyIns * state.buyIn);
      card.querySelector(".buyin-count").textContent = player.buyIns;
      card.querySelector(".minus").disabled = player.buyIns <= 1;
      elements.playerList.append(card);
    });
  }

  function renderChips() {
    const breakdown = calculateChipBreakdown(state.chipStack, state.denominations);
    elements.chipDescription.textContent = `Each ${money(state.buyIn)} buy-in receives a stack worth ${number(state.chipStack)}.`;
    elements.chipBreakdown.replaceChildren();
    if (!breakdown) {
      elements.stackTotal.textContent = "Needs setup";
      elements.chipError.hidden = false;
      elements.chipError.textContent = `A stack of ${number(state.chipStack)} cannot be made exactly with these denominations. Adjust them in settings.`;
      return;
    }
    elements.chipError.hidden = true;
    const totalChips = breakdown.reduce((sum, item) => sum + item.count, 0);
    elements.stackTotal.textContent = plural(totalChips, "chip");
    breakdown.forEach((item, index) => {
      const node = document.createElement("div");
      node.className = "chip-item";
      node.innerHTML = `<div class="poker-chip" style="--chip-color:${chipColors[index % chipColors.length]}">${number(item.denomination)}</div><strong>${item.count}×</strong><small>${number(item.denomination)} EACH</small>`;
      elements.chipBreakdown.append(node);
    });
  }

  function addPlayer(name) {
    state.players.push({ id: crypto.randomUUID(), name: name.trim(), buyIns: 1 });
    render();
  }

  function updatePlayer(id, operation) {
    const player = state.players.find(item => item.id === id);
    if (!player) return;
    if (operation === "plus") player.buyIns += 1;
    if (operation === "minus" && player.buyIns > 1) player.buyIns -= 1;
    render();
  }

  function askConfirmation(title, message, actionLabel, callback) {
    elements.confirmTitle.textContent = title;
    elements.confirmMessage.textContent = message;
    elements.confirmAction.textContent = actionLabel;
    pendingConfirmation = callback;
    elements.confirmDialog.showModal();
  }

  elements.playerForm.addEventListener("submit", event => {
    event.preventDefault();
    const name = elements.playerName.value.trim();
    if (!name) return;
    addPlayer(name);
    elements.playerForm.reset();
    elements.playerName.focus();
  });

  elements.playerList.addEventListener("click", event => {
    const card = event.target.closest(".player-card");
    if (!card) return;
    if (event.target.closest(".plus")) updatePlayer(card.dataset.id, "plus");
    if (event.target.closest(".minus")) updatePlayer(card.dataset.id, "minus");
    if (event.target.closest(".remove-player")) {
      const player = state.players.find(item => item.id === card.dataset.id);
      askConfirmation("Remove player?", `${player.name} and all of their buy-ins will be removed from this game.`, "Remove", () => {
        state.players = state.players.filter(item => item.id !== card.dataset.id);
        render();
      });
    }
  });

  elements.clearPlayers.addEventListener("click", () => askConfirmation("Clear the table?", "All players and buy-ins will be removed. Your table settings will stay the same.", "Clear all", () => { state.players = []; render(); }));

  elements.confirmDialog.addEventListener("close", () => {
    if (elements.confirmDialog.returnValue === "confirm" && pendingConfirmation) pendingConfirmation();
    pendingConfirmation = null;
  });

  elements.openSettings.addEventListener("click", () => {
    elements.buyIn.value = state.buyIn;
    elements.chipStack.value = state.chipStack;
    elements.denominations.value = state.denominations.join(", ");
    elements.settingsDialog.showModal();
  });

  elements.closeSettings.addEventListener("click", () => elements.settingsDialog.close());

  elements.settingsForm.addEventListener("submit", event => {
    event.preventDefault();
    if (!elements.settingsForm.reportValidity()) return;
    const denoms = sanitizeDenominations(elements.denominations.value.split(",").map(value => value.trim()));
    if (!denoms) { elements.denominations.setCustomValidity("Enter at least one positive chip denomination."); elements.denominations.reportValidity(); return; }
    elements.denominations.setCustomValidity("");
    state.buyIn = positiveNumber(elements.buyIn.value, state.buyIn);
    state.chipStack = positiveInteger(Number(elements.chipStack.value), state.chipStack);
    state.denominations = denoms;
    elements.settingsDialog.close();
    render();
  });

  elements.denominations.addEventListener("input", () => elements.denominations.setCustomValidity(""));
  elements.resetGame.addEventListener("click", () => {
    elements.settingsDialog.close();
    askConfirmation("Start a new game?", "This removes every player and restores the default buy-in and chip settings.", "Start over", () => { state = structuredClone(defaults); render(); });
  });

  render();

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  }
})();
