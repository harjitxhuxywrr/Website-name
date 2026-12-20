/*
 * grime-ka-panel-script.js (v7)
 * Frontend UI controller + client-side key gate for Grime Ka Panel.
 * Note: Client-side passwords in static GitHub Pages files are visible in browser source;
 * treat this strictly as a basic UI lock, not real security.
 */
(function () {
  "use strict";

  const ACCESS_KEY = "GR1ME_secret_penal";
  const STORAGE_KEY = "grime_panel_unlocked_v1";

  const $ = (id) => document.getElementById(id);

  const state = {
    running: false,
    timer: null,
    dispatched: 0,
    revivals: 0,
    sessions: [],
  };

  function setUnlocked(unlocked) {
    const overlay = $("gate-overlay");
    const app = $("panel-app");
    if (overlay) overlay.classList.toggle("hidden", unlocked);
    if (app) app.classList.toggle("hidden", !unlocked);
  }

  function verifyKey() {
    const input = $("access-key-input");
    const errorEl = $("gate-error");
    const entered = (input?.value || "").trim();

    if (entered === ACCESS_KEY) {
      try {
        sessionStorage.setItem(STORAGE_KEY, "1");
      } catch (_) {}
      if (errorEl) errorEl.textContent = "";
      if (input) input.value = "";
      setUnlocked(true);
      appendLog("Key verified. Panel unlocked.");
    } else {
      if (errorEl) errorEl.textContent = "Invalid key. Dobara try karein.";
    }
  }

  function lockPanel() {
    stopEngine();
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    setUnlocked(false);
    const errorEl = $("gate-error");
    if (errorEl) errorEl.textContent = "";
    $("access-key-input")?.focus();
  }

  function generateMockSessionId() {
    const uid = String(Math.floor(1000000000 + Math.random() * 9000000000));
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
    let token = "";
    for (let i = 0; i < 36; i += 1) {
      token += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return `${uid}%3A${token}%3A0%3AMOCK`;
  }

  function formatMessage(rawText, targetValue) {
    const target = (targetValue || "").trim() || "target";
    const text = (rawText || "").trim();
    if (!text) return `Hello ${target}`;
    return text.replace(/\bhater\b|\{hater\}|\{target\}/gi, target);
  }

  function parseProxies(rawProxyText) {
    return (rawProxyText || "")
      .split(/[,\n]+/)
      .map((p) => p.trim())
      .filter(Boolean);
  }

  function appendLog(message) {
    const logBox = $("log-box");
    if (!logBox) return;
    const item = document.createElement("div");
    item.className = "log-item";
    const stamp = new Date().toLocaleTimeString();
    item.textContent = `[${stamp}] ${message}`;
    logBox.prepend(item);
  }

  function clearLogs() {
    const logBox = $("log-box");
    if (logBox) logBox.innerHTML = "";
  }

  function renderSessions() {
    const list = $("sessions-list");
    const accountsEl = $("stat-accounts");
    if (accountsEl) accountsEl.textContent = String(state.sessions.length);
    if (!list) return;

    list.innerHTML = "";
    state.sessions.forEach((sess, idx) => {
      const row = document.createElement("div");
      row.className = "session-item";
      row.textContent = `${idx + 1}. ${sess}`;
      list.appendChild(row);
    });
  }

  function syncStats() {
    const dispatchedEl = $("stat-dispatched");
    const revivalsEl = $("stat-revivals");
    const socketsEl = $("stat-sockets");
    const socketsInput = $("sockets-input");

    if (dispatchedEl) dispatchedEl.textContent = String(state.dispatched);
    if (revivalsEl) revivalsEl.textContent = String(state.revivals);
    if (socketsEl && socketsInput) {
      const sockets = Math.max(1, Number(socketsInput.value || 10));
      socketsEl.textContent = String(sockets);
    }
  }

  function setStatus(label, color) {
    const statusEl = $("engine-status");
    if (!statusEl) return;
    statusEl.textContent = label;
    statusEl.style.color = color;
  }

  function startEngine() {
    if (state.running) return;

    const gcLink = ($("gc-link-input")?.value || "").trim() || "NO-GC-LINK";
    const target = ($("target-input")?.value || "").trim() || "target";
    const rawMsg = $("message-input")?.value || "";
    const proxies = parseProxies($("proxy-pool")?.value || "");
    const delaySec = Math.max(1, Number($("delay-input")?.value || 2));

    state.running = true;
    syncStats();
    setStatus("RUNNING", "#22c55e");

    const startBtn = $("start-btn");
    const stopBtn = $("stop-btn");
    if (startBtn) startBtn.disabled = true;
    if (stopBtn) stopBtn.disabled = false;

    const runTick = () => {
      state.dispatched += 1;
      if (state.dispatched % 15 === 0) {
        state.revivals += 1;
      }
      syncStats();

      const activeSession =
        state.sessions.length > 0
          ? state.sessions[(state.dispatched - 1) % state.sessions.length]
          : "NO-SESSION";
      const activeProxy =
        proxies.length > 0
          ? proxies[(state.dispatched - 1) % proxies.length]
          : "DIRECT";
      const formattedMsg = formatMessage(rawMsg, target);

      appendLog(
        `GC=${gcLink} | Target=${target} | Session=${activeSession.slice(0, 18)}... | Proxy=${activeProxy} | MSG="${formattedMsg}"`
      );
    };

    runTick();
    state.timer = window.setInterval(runTick, delaySec * 1000);
  }

  function stopEngine() {
    if (state.timer) {
      window.clearInterval(state.timer);
      state.timer = null;
    }
    state.running = false;
    setStatus("STOPPED", "#ef4444");

    const startBtn = $("start-btn");
    const stopBtn = $("stop-btn");
    if (startBtn) startBtn.disabled = false;
    if (stopBtn) stopBtn.disabled = true;
  }

  function bindEvents() {
    let alreadyUnlocked = false;
    try {
      alreadyUnlocked = sessionStorage.getItem(STORAGE_KEY) === "1";
    } catch (_) {}
    setUnlocked(alreadyUnlocked);

    $("unlock-btn")?.addEventListener("click", verifyKey);
    $("access-key-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") verifyKey();
    });
    $("lock-btn")?.addEventListener("click", lockPanel);

    const mockBtn = $("gen-mock-session-btn");
    const sessionInput = $("session-input");
    if (mockBtn && sessionInput) {
      mockBtn.addEventListener("click", () => {
        sessionInput.value = generateMockSessionId();
        appendLog("Generated mock session ID (UI test only, not a real auth cookie).");
      });
    }

    const addSessionBtn = $("add-session-btn");
    if (addSessionBtn && sessionInput) {
      addSessionBtn.addEventListener("click", () => {
        const value = sessionInput.value.trim();
        if (!value) return;
        state.sessions.push(value);
        sessionInput.value = "";
        renderSessions();
        appendLog(`Session added (total: ${state.sessions.length}).`);
      });
    }

    $("start-btn")?.addEventListener("click", startEngine);
    $("stop-btn")?.addEventListener("click", stopEngine);
    $("clear-log-btn")?.addEventListener("click", clearLogs);
    $("sockets-input")?.addEventListener("change", syncStats);
    syncStats();
    appendLog("Panel ready. All buttons initialized.");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindEvents);
  } else {
    bindEvents();
  }
})();
