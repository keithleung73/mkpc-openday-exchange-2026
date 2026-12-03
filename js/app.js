/* 萬鈞伯裘書院開放日｜環球學習護照／蓋印冒險（開放日精簡版桌遊） */
(function () {
  "use strict";

  var DATA = window.MKPC_TOURS;
  var BOARD = window.MKPC_BOARD;
  var ENGINE = window.MKPC_ENGINE;
  var C = BOARD.constants;
  var MUTE_KEY = "mkpc-openday-2026-mute";
  var SESSION_KEY = "mkpc-openday-2026-board-v2";
  var appEl = document.getElementById("app");

  var reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) document.documentElement.classList.add("reduce-motion");

  var state = {
    screen: "home",
    muted: true,
    game: null,
    overlay: null,
    toast: null,
    toastTimer: null,
    quizUntil: 0,
    quizTimer: null,
    feedback: null,
    lastMissions: [],
    peakNotice: null
  };

  try {
    var savedMute = localStorage.getItem(MUTE_KEY);
    if (savedMute === "0") state.muted = false;
    if (savedMute === "1") state.muted = true;
  } catch (err) {}

  function persistMute() {
    try {
      localStorage.setItem(MUTE_KEY, state.muted ? "1" : "0");
    } catch (err) {}
  }

  function persistGame() {
    try {
      if (!state.game) {
        sessionStorage.removeItem(SESSION_KEY);
        return;
      }
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          screen: state.screen,
          game: ENGINE.serialize(state.game)
        })
      );
    } catch (err) {}
  }

  function restoreGame() {
    try {
      var raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var saved = JSON.parse(raw);
      if (!saved || !saved.game) return null;
      var game = saved.game;
      ENGINE.attachRng(game);
      return { screen: saved.screen || "play", game: game };
    } catch (err) {
      return null;
    }
  }

  function clearSession() {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch (err) {}
  }

  /* ---------- DOM ---------- */
  function el(tag, attrs) {
    var node = document.createElement(tag);
    var k, i, kids, child;
    attrs = attrs || {};
    for (k in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
      if (k === "class") node.className = attrs[k];
      else if (k === "text") node.textContent = attrs[k];
      else if (k === "style" && typeof attrs[k] === "object") {
        for (i in attrs[k]) if (attrs[k][i] != null) node.style[i] = attrs[k][i];
      } else if (k.slice(0, 2) === "on" && typeof attrs[k] === "function") {
        node.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
      } else if (attrs[k] === true) node.setAttribute(k, "");
      else if (attrs[k] === false || attrs[k] == null) continue;
      else node.setAttribute(k, attrs[k]);
    }
    kids = Array.prototype.slice.call(arguments, 2);
    for (i = 0; i < kids.length; i++) {
      child = kids[i];
      if (child == null || child === false) continue;
      if (Array.isArray(child)) node.appendChild(el("span", {}, child));
      else if (typeof child === "string" || typeof child === "number") {
        node.appendChild(document.createTextNode(String(child)));
      } else node.appendChild(child);
    }
    return node;
  }

  function allTours() {
    return (DATA.main || []).concat(DATA.it || []);
  }

  function tourById(id) {
    var list = allTours(), i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function toursFor(node) {
    var out = [], i, t;
    if (!node || !node.tourIds) return out;
    for (i = 0; i < node.tourIds.length; i++) {
      t = tourById(node.tourIds[i]);
      if (t) out.push(t);
    }
    return out;
  }

  /* ---------- Sound ---------- */
  var audio = { ctx: null };

  function ensureAudio() {
    if (state.muted) return null;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!audio.ctx) audio.ctx = new AC();
    if (audio.ctx.state === "suspended") audio.ctx.resume();
    return audio.ctx;
  }

  function tone(freq, t0, dur, type, gain) {
    var ctx = ensureAudio();
    if (!ctx) return;
    var osc = ctx.createOscillator();
    var g = ctx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.08, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function sfx(name) {
    if (state.muted) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    var t = ctx.currentTime;
    if (name === "tap") tone(720, t, 0.06, "triangle", 0.04);
    else if (name === "whoosh") {
      tone(420, t, 0.35, "sine", 0.05);
      tone(280, t + 0.12, 0.4, "triangle", 0.04);
    } else if (name === "stamp") {
      tone(90, t, 0.16, "square", 0.07);
      tone(160, t + 0.04, 0.12, "triangle", 0.05);
    } else if (name === "ok") {
      tone(523, t, 0.16, "sine", 0.07);
      tone(659, t + 0.12, 0.2, "sine", 0.07);
    } else if (name === "dice") {
      tone(200, t, 0.08, "square", 0.04);
      tone(280, t + 0.08, 0.08, "square", 0.04);
      tone(360, t + 0.16, 0.1, "square", 0.05);
    } else if (name === "bad") {
      tone(220, t, 0.18, "triangle", 0.05);
    }
  }

  function toggleMute() {
    state.muted = !state.muted;
    persistMute();
    if (!state.muted) ensureAudio();
    sfx("tap");
    render();
  }

  /* ---------- Game flow helpers ---------- */
  function showToast(text, ms) {
    state.toast = text;
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      state.toast = null;
      render();
    }, ms || 2200);
    render();
  }

  function handleResult(res, opts) {
    opts = opts || {};
    if (!res) return;
    if (!res.ok && res.reason) {
      showToast(res.reason);
      return;
    }
    if (res.missions && res.missions.length) {
      state.lastMissions = res.missions;
      var bits = res.missions.map(function (m) {
        return "「" + m.title + "」+" + m.points + "分";
      });
      showToast("完成任務：" + bits.join("、"), 2600);
      sfx("ok");
    }
    if (res.peakJustSet) {
      var region = ENGINE.regionById(res.peakJustSet);
      state.peakNotice = region ? region.name : res.peakJustSet;
      showToast("旅遊旺季開始：而家係「" + state.peakNotice + "」。呢區打卡費用加倍，完成該區任務 +5 分。", 2800);
    }
    if (res.ended || (state.game && state.game.over)) {
      clearQuizTimer();
      state.screen = "complete";
      state.overlay = null;
      persistGame();
      sfx("ok");
      render();
      return;
    }
    syncOverlayFromGame(opts);
    persistGame();
    render();
  }

  function syncOverlayFromGame(opts) {
    var g = state.game;
    if (!g) return;
    if (g.phase === "gameover" || g.over) {
      state.screen = "complete";
      state.overlay = null;
      return;
    }
    if (g.phase === "delay") {
      state.overlay = { kind: "delay" };
      return;
    }
    if (g.phase === "event" && g.pending) {
      if (opts && opts.keepFeedback && state.overlay && state.overlay.kind === "quiz") return;
      state.overlay = { kind: g.pending.type, pending: g.pending };
      if (g.pending.type === "quiz") startQuizTimer();
      return;
    }
    if (g.phase === "walking") {
      state.overlay = state.overlay && state.overlay.kind === "dice" ? state.overlay : null;
      return;
    }
    if (g.phase === "turn-start") {
      if (!(opts && opts.keepMoveOverlay)) state.overlay = null;
    }
  }

  function clearQuizTimer() {
    if (state.quizTimer) {
      clearInterval(state.quizTimer);
      state.quizTimer = null;
    }
    state.quizUntil = 0;
  }

  function quizTimerPct() {
    if (!state.quizUntil) return 100;
    var left = Math.max(0, state.quizUntil - Date.now());
    return (left / (C.QUIZ_SECONDS * 1000)) * 100;
  }

  function startQuizTimer() {
    if (state.quizUntil) return;
    state.quizUntil = Date.now() + C.QUIZ_SECONDS * 1000;
    if (state.quizTimer) clearInterval(state.quizTimer);
    state.quizTimer = setInterval(function () {
      if (!state.quizUntil) return;
      var fill = document.getElementById("quiz-timer-fill");
      if (fill) fill.style.width = quizTimerPct() + "%";
      if (Date.now() >= state.quizUntil) {
        clearQuizTimer();
        if (state.game && state.game.pending && state.game.pending.type === "quiz") {
          var res = ENGINE.resolveQuiz(state.game, "", true);
          state.feedback = { type: "quiz", timedOut: true, correct: false, answer: res.answer, hint: res.hint };
          sfx("bad");
          setTimeout(function () {
            state.feedback = null;
            handleResult(res);
          }, 1100);
          render();
        }
      }
    }, 200);
  }

  function startNewGame(playerCount) {
    clearQuizTimer();
    state.game = ENGINE.createGame({ playerCount: playerCount });
    state.screen = "play";
    state.overlay = null;
    state.feedback = null;
    state.lastMissions = [];
    persistGame();
    sfx("ok");
    render();
  }

  function replay() {
    clearQuizTimer();
    state.game = null;
    state.screen = "home";
    state.overlay = null;
    state.feedback = null;
    clearSession();
    sfx("tap");
    render();
  }

  function resume() {
    var saved = restoreGame();
    if (!saved) return;
    state.game = saved.game;
    state.screen = saved.game.over ? "complete" : "play";
    syncOverlayFromGame();
    render();
  }

  /* ---------- Actions ---------- */
  function onRoll() {
    if (!state.game) return;
    sfx("dice");
    var p = ENGINE.currentPlayer(state.game);
    var hasStep = p.experience.indexOf("step2") >= 0;
    if (hasStep) {
      state.overlay = { kind: "use-step" };
      render();
      return;
    }
    doRoll(false);
  }

  function doRoll(useStep) {
    var res = ENGINE.beginLandMove(state.game, !!useStep);
    if (!res.ok) {
      showToast(res.reason || "而家唔可以擲骰。");
      return;
    }
    state.overlay = { kind: "dice", dice: res.dice, steps: res.steps, usedCard: res.usedCard };
    persistGame();
    render();
    var wait = reduceMotion ? 200 : 900;
    setTimeout(function () {
      if (state.overlay && state.overlay.kind === "dice") {
        state.overlay = null;
        render();
      }
    }, wait);
  }

  function onTapPin(id) {
    if (!state.game || state.game.phase !== "walking") return;
    sfx("tap");
    var res = ENGINE.takeLandStep(state.game, id);
    handleResult(res);
  }

  function onFlyOpen() {
    if (!state.game) return;
    sfx("tap");
    state.overlay = { kind: "fly-pick" };
    render();
  }

  function onFlyTo(destId, payWith) {
    state.overlay = { kind: "fly", destId: destId, emergency: false };
    render();
    sfx("whoosh");
    var wait = reduceMotion ? 150 : 1050;
    setTimeout(function () {
      var res = ENGINE.beginFlight(state.game, destId, payWith);
      handleResult(res);
    }, wait);
  }

  function onEmergency() {
    state.overlay = { kind: "fly", destId: "hongkong", emergency: true };
    render();
    sfx("whoosh");
    var wait = reduceMotion ? 150 : 1050;
    setTimeout(function () {
      var res = ENGINE.emergencyReturn(state.game);
      handleResult(res);
    }, wait);
  }

  /* ---------- Render pieces ---------- */
  function muteButton() {
    return el(
      "button",
      {
        class: "mute-btn",
        type: "button",
        id: "btn-mute",
        "aria-pressed": state.muted ? "true" : "false",
        "aria-label": state.muted ? "而家靜音，撳呢度開聲" : "而家有聲，撳呢度靜音",
        onClick: toggleMute
      },
      state.muted ? "靜音" : "開聲"
    );
  }

  function renderHome() {
    var saved = restoreGame();
    var hasSave = saved && saved.game && !saved.game.over;
    return el(
      "section",
      { class: "screen screen-home", id: "screen-home", "aria-label": "開始畫面" },
      el(
        "div",
        { class: "home-inner" },
        el(
          "div",
          { class: "home-brand" },
        el("img", {
          class: "hero-logo",
          src: "./assets/school-logo.png",
          width: "168",
          height: "144",
          alt: "萬鈞伯裘書院校徽"
        }),
        el("p", { class: "school-name", text: DATA.school }),
        el("div", { class: "event-tag", text: DATA.event }),
        el("p", { class: "theme-line", text: DATA.theme }),
        el("h1", { class: "game-title", text: "環球學習護照" }),
        el("p", { class: "game-sub", text: "蓋印冒險" }),
        el(
          "p",
          { class: "invite", text: "由香港出發，規劃航線、完成打卡任務、管理旅遊基金。大約五至八分鐘，適合小四至小六即場玩。" }
        )
        ),
        el(
          "div",
          { class: "home-actions" },
        el(
          "div",
          { class: "mode-row" },
          el(
            "button",
            { class: "mode-btn", type: "button", id: "btn-start-1", onClick: function () { startNewGame(1); } },
            el("span", { class: "mode-title", text: "1 人出發" }),
            el("span", { class: "mode-desc", text: "自己規劃航線同打卡" })
          ),
          el(
            "button",
            { class: "mode-btn", type: "button", id: "btn-start-2", onClick: function () { startNewGame(2); } },
            el("span", { class: "mode-title", text: "2 人熱座" }),
            el("span", { class: "mode-desc", text: "同一部 iPad 輪流玩" })
          )
        ),
        hasSave
          ? el(
              "div",
              { class: "btn-row" },
              el("button", { class: "btn btn-ghost", type: "button", id: "btn-resume", onClick: resume }, "繼續未完成嘅旅程")
            )
          : null,
        el(
          "div",
          { class: "rules-box" },
          el("h2", { text: "點樣玩" }),
          el(
            "ul",
            {},
            el("li", { text: "每回合揀陸上／短途擲骰，或者喺機場付 300 元／用機票坐長途航班。" }),
            el("li", { text: "喺特色城市花 200 元深度遊打卡，收集地區護照印章（同區只計一次）。" }),
            el("li", { text: "隨時持有 3 張任務卡，達成就自動計分同補新卡。" }),
            el("li", { text: "集齊 3 個所需地區印章並返回香港，或者玩滿 8 個回合，就會結算。" })
          )
        ),
        el("p", { class: "home-note", text: "玩完之後，請帶住完成畫面去攤位，請老師蓋一個實體印。下一位小朋友開始前，請職員撳「再玩一次」。" }),
        el("p", { class: "home-booth", text: DATA.booth })
        )
      )
    );
  }

  function regionName(id) {
    var r = ENGINE.regionById(id);
    return r ? r.name : id;
  }

  function renderStamps(player) {
    var row = el("div", { class: "stamp-row", "aria-label": "護照印章" });
    var ids = [];
    var k, r;
    for (k in BOARD.regions) ids.push(k);
    ids.sort(function (a, b) {
      var ra = BOARD.regions[a], rb = BOARD.regions[b];
      if (ra.required !== rb.required) return ra.required ? -1 : 1;
      return 0;
    });
    for (k = 0; k < ids.length; k++) {
      r = BOARD.regions[ids[k]];
      if (!r.required && !player.stamps[r.id]) continue;
      row.appendChild(
        el("span", {
          class: "stamp-dot" + (player.stamps[r.id] ? " is-on" : "") + (r.required ? "" : " is-opt"),
          text: r.name
        })
      );
    }
    return row;
  }

  function renderExp(player) {
    var row = el("div", { class: "exp-row" });
    var i, ex;
    if (!player.experience.length) {
      if (player.tickets > 0) {
        row.appendChild(el("span", { class: "exp-pill", text: "機票 ×" + player.tickets }));
      }
      return row;
    }
    if (player.tickets > 0) row.appendChild(el("span", { class: "exp-pill", text: "機票 ×" + player.tickets }));
    for (i = 0; i < player.experience.length; i++) {
      ex = ENGINE.expById(player.experience[i]);
      row.appendChild(el("span", { class: "exp-pill", text: ex ? ex.name : player.experience[i] }));
    }
    return row;
  }

  function typeClass(node) {
    if (node.isStart) return "is-start is-airport";
    if (node.type === "city" && node.airport) return "is-city is-airport";
    if (node.type === "city") return "is-city";
    if (node.type === "food") return "is-food";
    if (node.type === "quiz") return "is-quiz";
    if (node.type === "event") return "is-event";
    if (node.type === "transit") return "is-transit";
    if (node.airport) return "is-airport";
    return "";
  }

  function edgeLine(a, b, dashed) {
    var na = ENGINE.nodeById(a), nb = ENGINE.nodeById(b);
    if (!na || !nb) return null;
    return el("line", {
      x1: String(na.x),
      y1: String(na.y),
      x2: String(nb.x),
      y2: String(nb.y),
      stroke: dashed ? "rgba(111,208,214,0.55)" : "rgba(232,199,107,0.55)",
      "stroke-width": dashed ? "0.45" : "0.55",
      "stroke-dasharray": dashed ? "1.2 1" : null,
      "stroke-linecap": "round"
    });
  }

  function renderMap(game) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "map-svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    svg.setAttribute("aria-hidden", "true");
    var i, e, line;
    function add(elLine) {
      if (!elLine) return;
      var n = document.createElementNS("http://www.w3.org/2000/svg", "line");
      var k;
      for (k = 0; k < elLine.attributes.length; k++) {
        n.setAttribute(elLine.attributes[k].name, elLine.attributes[k].value);
      }
      svg.appendChild(n);
    }
    /* land blobs (示意，不是精確地理) */
    var blobs = [
      "M 36 8 C 58 2, 88 8, 96 28 C 99 48, 86 70, 70 78 C 58 88, 42 86, 38 70 C 32 50, 28 20, 36 8 Z",
      "M 2 16 C 16 10, 22 20, 18 32 C 10 38, 2 30, 2 16 Z",
      "M 2 42 C 16 38, 20 52, 12 58 C 4 60, 0 50, 2 42 Z",
      "M 64 84 C 78 82, 90 92, 84 98 C 70 99, 60 90, 64 84 Z"
    ];
    for (i = 0; i < blobs.length; i++) {
      var p = document.createElementNS("http://www.w3.org/2000/svg", "path");
      p.setAttribute("d", blobs[i]);
      p.setAttribute("fill", "rgba(80, 120, 150, 0.16)");
      p.setAttribute("stroke", "rgba(232,199,107,0.12)");
      p.setAttribute("stroke-width", "0.3");
      svg.appendChild(p);
    }
    for (i = 0; i < BOARD.landEdges.length; i++) {
      e = BOARD.landEdges[i];
      line = edgeLine(e[0], e[1], false);
      add(line);
    }
    for (i = 0; i < BOARD.airEdges.length; i++) {
      e = BOARD.airEdges[i];
      line = edgeLine(e[0], e[1], true);
      add(line);
    }

    var panel = el("div", { class: "map-panel", "aria-label": "示意地圖" });
    panel.appendChild(svg);
    panel.appendChild(el("div", { class: "map-caption", text: "示意地圖" }));
    panel.appendChild(el("div", { class: "map-hint", text: "示意地圖，位置只係大約" }));

    var pins = el("div", { class: "pins" });
    var walking = game.phase === "walking";
    var current = ENGINE.currentPlayer(game);
    var targets = walking ? ENGINE.landNeighbors(current.node) : [];
    var node, cls, stamped, here;
    for (i = 0; i < BOARD.nodes.length; i++) {
      node = BOARD.nodes[i];
      stamped = !!(current.checkedIn[node.id]);
      here = current.node === node.id;
      cls = "pin " + typeClass(node);
      if (stamped) cls += " is-stamped";
      if (here) cls += " is-here";
      if (walking && targets.indexOf(node.id) >= 0) cls += " is-target";
      if (node.optional) cls += " is-optional";
      pins.appendChild(
        el(
          "button",
          {
            class: cls,
            type: "button",
            style: { left: node.x + "%", top: node.y + "%" },
            "data-id": node.id,
            "aria-label": node.name + (walking && targets.indexOf(node.id) >= 0 ? "，可以行去呢度" : ""),
            disabled: walking && targets.indexOf(node.id) < 0 ? true : null,
            onClick: (function (id) {
              return function () { onTapPin(id); };
            })(node.id)
          },
          el("span", { class: "pin-dot" }),
          el("span", { class: "pin-label", text: node.short || node.name })
        )
      );
    }
    panel.appendChild(pins);

    var tokens = el("div", { class: "tokens" });
    for (i = 0; i < game.players.length; i++) {
      node = ENGINE.nodeById(game.players[i].node);
      if (!node) continue;
      var offset = 0;
      if (game.playerCount === 2 && game.players[0].node === game.players[1].node) {
        offset = i === 0 ? -1.6 : 1.6;
      }
      tokens.appendChild(
        el("div", {
          class: "token token-p" + (i + 1),
          style: { left: node.x + offset + "%", top: node.y + 1.2 + "%" },
          text: i === 0 ? "A" : "B",
          "aria-label": game.players[i].name + "喺" + node.name
        })
      );
    }
    panel.appendChild(tokens);
    return panel;
  }

  function renderMissions(player) {
    var row = el("div", { class: "mission-row", "aria-label": "任務卡" });
    var i, m;
    for (i = 0; i < player.missions.length; i++) {
      m = ENGINE.missionById(player.missions[i]);
      if (!m) continue;
      row.appendChild(
        el(
          "article",
          { class: "mission-card" },
          el("div", { class: "pts", text: m.points + " 分" }),
          el("h3", { text: m.title }),
          el("p", { text: m.text })
        )
      );
    }
    return row;
  }

  function renderPlay() {
    var game = state.game;
    var p = ENGINE.currentPlayer(game);
    var node = ENGINE.nodeById(p.node);
    var peak = game.peakRegion ? regionName(game.peakRegion) : "未開始";
    var round = Math.min(C.MAX_ROUNDS, p.turnsTaken + (game.over ? 0 : 1));
    var bannerCls = "turn-banner" + (game.current === 1 ? " is-p2" : "");
    var actions = el("div", { class: "action-bar" });

    if (game.phase === "walking") {
      actions.appendChild(
        el("div", { class: "walk-hint", text: "仲有 " + game.walk.stepsLeft + " 步，請喺地圖點選相連地點。" })
      );
    } else if (game.phase === "turn-start") {
      if (ENGINE.canLandMove(game)) {
        actions.appendChild(
          el("button", { class: "btn btn-primary", type: "button", id: "btn-roll", onClick: onRoll }, "陸上／短途　擲骰")
        );
      }
      if (ENGINE.canFly(game)) {
        actions.appendChild(
          el("button", { class: "btn btn-ghost", type: "button", id: "btn-fly", onClick: onFlyOpen }, "長途航班")
        );
      }
      if (ENGINE.canEmergencyReturn(game)) {
        actions.appendChild(
          el("button", { class: "btn btn-ghost", type: "button", id: "btn-emergency", onClick: onEmergency }, "緊急回港")
        );
      }
    }

    return el(
      "section",
      { class: "screen screen-play", id: "screen-play", "aria-label": "遊戲地圖" },
      el(
        "header",
        { class: "topbar" },
        el("img", { class: "topbar-logo", src: "./assets/school-logo.png", width: "42", height: "42", alt: "萬鈞伯裘書院校徽" }),
        el("h1", { text: "環球學習護照｜蓋印冒險" }),
        el(
          "div",
          { class: "topbar-meta" },
          el("span", { class: "chip", text: "回合 " + round + "／" + C.MAX_ROUNDS }),
          el("span", { class: "chip chip-peak", text: "旺季：" + peak })
        )
      ),
      el(
        "div",
        { class: bannerCls },
        el("div", { class: "who", text: game.playerCount === 1 ? "旅客 A 出發中" : "而家輪到　" + p.name }),
        el("div", { class: "stat" }, "位置：", el("strong", { text: node ? node.name : "" })),
        el("div", { class: "stat" }, "基金：", el("strong", { text: String(p.fund) + " 元" })),
        renderStamps(p),
        renderExp(p)
      ),
      el(
        "div",
        { class: "play-body" },
        renderMap(game),
        el("div", { class: "side-panel" }, renderMissions(p), actions)
      )
    );
  }

  function planeSvg() {
    var wrap = el("div", { class: "plane", "aria-hidden": "true" });
    wrap.innerHTML =
      '<svg viewBox="0 0 64 64" width="88" height="88"><path fill="#ffd700" d="M62 32 L38 36 L26 54 L20 52 L28 36 L4 30 L8 24 L28 28 L40 10 L46 14 L38 28 Z"/></svg>';
    return wrap;
  }

  function officialBlock(node) {
    var tours = toursFor(node);
    var box = el("div", { class: "tour-list" });
    var i, t;
    if (node.extraNote) box.appendChild(el("p", { text: node.extraNote }));
    for (i = 0; i < tours.length; i++) {
      t = tours[i];
      box.appendChild(el("p", { text: "「" + t.officialName + "」　" + (t.dateFull || "") }));
      if (t.blurb) box.appendChild(el("p", { text: t.blurb }));
    }
    if (!tours.length && node.blurb) box.appendChild(el("p", { text: node.blurb }));
    return box;
  }

  function renderOverlay() {
    var ov = state.overlay;
    if (!ov || !state.game) return null;
    var g = state.game;
    var p = ENGINE.currentPlayer(g);
    var node, dest, ev, quiz, cost, canPay;

    if (ov.kind === "dice") {
      return el(
        "div",
        { class: "overlay", id: "overlay-dice" },
        el(
          "div",
          { class: "modal-card" },
          el("p", { class: "kicker", text: "陸上／短途" }),
          el("h2", { text: ov.usedCard ? "擲骰 + 加步卡" : "擲骰" }),
          el("div", { class: "dice-face", text: String(ov.dice) }),
          el("p", { class: "lead", text: "今次可以行 " + ov.steps + " 步。請喺地圖揀相連嘅地點。" })
        )
      );
    }

    if (ov.kind === "use-step") {
      return el(
        "div",
        { class: "overlay", id: "overlay-step" },
        el(
          "div",
          { class: "modal-card" },
          el("p", { class: "kicker", text: "旅遊體驗卡" }),
          el("h2", { text: "要用加步卡嗎？" }),
          el("p", { class: "lead", text: "使用之後，今次擲骰步數會 +2。" }),
          el(
            "div",
            { class: "btn-row" },
            el("button", { class: "btn btn-primary", type: "button", onClick: function () { sfx("tap"); doRoll(true); } }, "使用加步卡"),
            el("button", { class: "btn btn-ghost", type: "button", onClick: function () { sfx("tap"); doRoll(false); } }, "唔使用")
          )
        )
      );
    }

    if (ov.kind === "fly-pick") {
      dest = el("div", { class: "dest-list" });
      var dests = ENGINE.airNeighbors(p.node);
      var i, n, tours, label;
      for (i = 0; i < dests.length; i++) {
        n = ENGINE.nodeById(dests[i]);
        if (!n) continue;
        tours = toursFor(n);
        label = n.name + (n.optional ? "（加碼）" : "");
        dest.appendChild(
          el(
            "div",
            { class: "dest-btn", style: { cursor: "default" } },
            el("div", { text: label }),
            tours[0] ? el("small", { text: tours[0].officialName }) : null,
            el(
              "div",
              { class: "btn-row" },
              p.tickets > 0
                ? el(
                    "button",
                    {
                      class: "btn btn-primary",
                      type: "button",
                      onClick: (function (id) {
                        return function () { onFlyTo(id, "ticket"); };
                      })(n.id)
                    },
                    "用機票飛"
                  )
                : null,
              p.fund >= C.FLIGHT_COST
                ? el(
                    "button",
                    {
                      class: "btn btn-ghost",
                      type: "button",
                      onClick: (function (id) {
                        return function () { onFlyTo(id, "fund"); };
                      })(n.id)
                    },
                    "付 " + C.FLIGHT_COST + " 元"
                  )
                : el("small", { text: "基金不足，未能付款起飛" })
            )
          )
        );
      }
      return el(
        "div",
        { class: "overlay", id: "overlay-flypick" },
        el(
          "div",
          { class: "modal-card" },
          el("p", { class: "kicker", text: "長途航班" }),
          el("h2", { text: "飛去邊度？" }),
          el("p", { class: "meta", text: "可以由國際機場格，付 " + C.FLIGHT_COST + " 元或消耗機票卡，直飛相連機場。" }),
          dest,
          el(
            "div",
            { class: "btn-row" },
            el("button", { class: "btn btn-ghost", type: "button", onClick: function () { state.overlay = null; render(); } }, "返回")
          )
        )
      );
    }

    if (ov.kind === "fly") {
      dest = ENGINE.nodeById(ov.destId);
      return el(
        "div",
        { class: "overlay overlay-fly", id: "overlay-fly" },
        planeSvg(),
        el(
          "div",
          { class: "fly-banner" },
          el("p", { class: "kicker", text: ov.emergency ? "緊急回港" : "長途航班" }),
          el("h2", { text: "飛往　" + (dest ? dest.name : "") })
        )
      );
    }

    if (ov.kind === "city") {
      node = ENGINE.nodeById(ov.pending.nodeId);
      cost = ENGINE.checkinCost(g, node);
      canPay = p.fund >= cost && node && node.region && !p.checkedIn[node.id] || (p.fund >= cost && node && node.region);
      if (node && p.checkedIn[node.id]) canPay = false;
      var alreadyStamp = node && node.region && p.stamps[node.region];
      var year = (toursFor(node)[0] && toursFor(node)[0].year) || "";
      return el(
        "div",
        { class: "overlay", id: "overlay-city" },
        el(
          "div",
          { class: "modal-card" },
          el("p", { class: "kicker", text: alreadyStamp ? "特色城市（呢區已有印章）" : "特色城市　深度遊打卡" }),
          el("h2", { text: node.name }),
          node.region ? el("p", { class: "meta", text: "地區：" + regionName(node.region) + (node.optional ? "（加碼地區）" : "") }) : null,
          officialBlock(node),
          el(
            "div",
            { class: "seal-stage" },
            el(
              "div",
              { class: "seal pre-inked", "aria-hidden": "true" },
              el("div", { class: "seal-school", text: "萬鈞伯裘" }),
              el("div", { class: "seal-city", text: node.stampLabel || node.short }),
              el("div", { class: "seal-year", text: String(year) })
            )
          ),
          p.checkedIn[node.id]
            ? el("p", { class: "lead", text: "你已經喺呢度打過卡喇，可以繼續旅程。" })
            : el("p", { class: "lead", text: "深度遊打卡要花 " + cost + " 元" + (g.peakRegion === node.region ? "（旺季加倍）" : "") + "。基金不足可以只係停靠。" }),
          el(
            "div",
            { class: "btn-row" },
            !p.checkedIn[node.id] && p.fund >= cost
              ? el(
                  "button",
                  {
                    class: "btn btn-primary",
                    type: "button",
                    id: "btn-checkin",
                    onClick: function () {
                      var res = ENGINE.resolveCity(g, true);
                      if (res.ok && res.stamped) sfx("stamp");
                      else if (res.ok) sfx("ok");
                      handleResult(res);
                    }
                  },
                  "深度遊打卡（" + cost + " 元）"
                )
              : null,
            el(
              "button",
              {
                class: "btn btn-ghost",
                type: "button",
                id: "btn-skip-city",
                onClick: function () {
                  sfx("tap");
                  handleResult(ENGINE.resolveCity(g, false));
                }
              },
              p.checkedIn[node.id] ? "繼續" : "只係停靠"
            )
          )
        )
      );
    }

    if (ov.kind === "food") {
      return el(
        "div",
        { class: "overlay", id: "overlay-food" },
        el(
          "div",
          { class: "modal-card" },
          el("p", { class: "kicker", text: "美食／文化體驗" }),
          el("h2", { text: ENGINE.nodeById(ov.pending.nodeId).name }),
          el("p", { class: "lead", text: "花 " + C.FOOD_COST + " 元，即刻獲得一張旅遊體驗卡（加步卡或準時卡）。" }),
          el(
            "div",
            { class: "btn-row" },
            p.fund >= C.FOOD_COST
              ? el(
                  "button",
                  {
                    class: "btn btn-primary",
                    type: "button",
                    onClick: function () {
                      sfx("ok");
                      handleResult(ENGINE.resolveFood(g, true));
                    }
                  },
                  "體驗（" + C.FOOD_COST + " 元）"
                )
              : null,
            el(
              "button",
              {
                class: "btn btn-ghost",
                type: "button",
                onClick: function () {
                  sfx("tap");
                  handleResult(ENGINE.resolveFood(g, false));
                }
              },
              "今次唔體驗"
            )
          )
        )
      );
    }

    if (ov.kind === "quiz") {
      quiz = ENGINE.quizById(ov.pending.quizId);
      var choices = el("div", { class: "choices" });
      var opts = ov.pending.options || (quiz ? quiz.options : []);
      var locked = !!state.feedback;
      opts.forEach(function (opt) {
        var cls = "choice-btn";
        if (state.feedback && state.feedback.type === "quiz") {
          if (opt === state.feedback.answer) cls += " is-right";
          else if (opt === state.feedback.picked && !state.feedback.correct) cls += " is-wrong";
        }
        choices.appendChild(
          el(
            "button",
            {
              class: cls,
              type: "button",
              disabled: locked ? true : null,
              onClick: function () {
                if (state.feedback) return;
                clearQuizTimer();
                var res = ENGINE.resolveQuiz(g, opt, false);
                state.feedback = { type: "quiz", picked: opt, correct: res.correct, answer: res.answer, hint: res.hint };
                sfx(res.correct ? "ok" : "bad");
                render();
                setTimeout(function () {
                  state.feedback = null;
                  handleResult(res);
                }, res.correct ? 900 : 1200);
              }
            },
            opt
          )
        );
      });
      return el(
        "div",
        { class: "overlay", id: "overlay-quiz" },
        el(
          "div",
          { class: "modal-card" },
          el("p", { class: "kicker", text: "文化問答　限時 " + C.QUIZ_SECONDS + " 秒" }),
          el("h2", { text: "官方行程小問題" }),
          el("div", { class: "timer-bar" }, el("span", { id: "quiz-timer-fill", style: { width: quizTimerPct() + "%" } })),
          el("p", { class: "quiz-q", text: quiz ? quiz.q : "" }),
          choices,
          state.feedback
            ? el("p", {
                class: "quiz-hint" + (state.feedback.correct ? " is-ok" : ""),
                text: state.feedback.correct
                  ? "答啱喇！旅遊基金 +" + C.QUIZ_REWARD + " 元。"
                  : (state.feedback.timedOut ? "時間到。" : "今次唔得分。") + " " + (state.feedback.hint || "")
              })
            : null
        )
      );
    }

    if (ov.kind === "event") {
      ev = ENGINE.eventById(ov.pending.eventId);
      var btns = el("div", { class: "btn-row" });
      if (ev && ev.id === "delay") {
        if (p.experience.indexOf("nodelay") >= 0) {
          btns.appendChild(
            el("button", { class: "btn btn-primary", type: "button", onClick: function () { sfx("ok"); handleResult(ENGINE.resolveEvent(g, "card")); } }, "使用準時卡")
          );
        }
        if (p.fund >= C.DELAY_COST) {
          btns.appendChild(
            el("button", { class: "btn btn-ghost", type: "button", onClick: function () { sfx("tap"); handleResult(ENGINE.resolveEvent(g, "pay")); } }, "付 " + C.DELAY_COST + " 元恢復")
          );
        }
        btns.appendChild(
          el("button", { class: "btn btn-ghost", type: "button", onClick: function () { sfx("tap"); handleResult(ENGINE.resolveEvent(g, "wait")); } }, "停一回合")
        );
      } else if (ev && ev.freeSwap) {
        p.missions.forEach(function (mid, idx) {
          var m = ENGINE.missionById(mid);
          btns.appendChild(
            el(
              "button",
              {
                class: "btn btn-ghost",
                type: "button",
                onClick: (function (i) {
                  return function () { sfx("ok"); handleResult(ENGINE.resolveEvent(g, i)); };
                })(idx)
              },
              "更換「" + (m ? m.title : mid) + "」"
            )
          );
        });
        btns.appendChild(
          el("button", { class: "btn btn-primary", type: "button", onClick: function () { sfx("tap"); handleResult(ENGINE.resolveEvent(g, "skip")); } }, "唔更換")
        );
      } else {
        btns.appendChild(
          el("button", { class: "btn btn-primary", type: "button", onClick: function () { sfx("ok"); handleResult(ENGINE.resolveEvent(g, "ok")); } }, "知道喇")
        );
      }
      return el(
        "div",
        { class: "overlay", id: "overlay-event" },
        el(
          "div",
          { class: "modal-card" },
          el("p", { class: "kicker", text: "突發事件" }),
          el("h2", { text: ev ? ev.title : "旅遊見聞" }),
          el("p", { class: "lead", text: ev ? ev.text : "" }),
          btns
        )
      );
    }

    if (ov.kind === "airport") {
      node = ENGINE.nodeById(ov.pending.nodeId);
      var swapBox = el("div", { class: "dest-list" });
      if (p.fund >= C.SWAP_COST) {
        p.missions.forEach(function (mid, idx) {
          var m = ENGINE.missionById(mid);
          swapBox.appendChild(
            el(
              "button",
              {
                class: "dest-btn",
                type: "button",
                onClick: (function (i) {
                  return function () { sfx("ok"); handleResult(ENGINE.resolveAirport(g, { swap: i })); };
                })(idx)
              },
              "花 " + C.SWAP_COST + " 元更換「" + (m ? m.title : mid) + "」"
            )
          );
        });
      }
      return el(
        "div",
        { class: "overlay", id: "overlay-airport" },
        el(
          "div",
          { class: "modal-card" },
          el("p", { class: "kicker", text: node && node.airport ? "國際機場" : "轉運站" }),
          el("h2", { text: node ? node.name : "轉運" }),
          el("p", { class: "lead", text: node && node.airport ? "下一回合可以由呢度坐長途航班。亦可以花 " + C.SWAP_COST + " 元更換一張任務卡。" : "可以花 " + C.SWAP_COST + " 元更換一張任務卡。" }),
          p.fund >= C.SWAP_COST ? swapBox : el("p", { class: "meta", text: "基金不足，未能更換任務卡。" }),
          el(
            "div",
            { class: "btn-row" },
            el("button", { class: "btn btn-primary", type: "button", onClick: function () { sfx("tap"); handleResult(ENGINE.resolveAirport(g, {})); } }, "繼續")
          )
        )
      );
    }

    if (ov.kind === "photo") {
      node = ENGINE.nodeById(ov.pending.nodeId);
      return el(
        "div",
        { class: "overlay", id: "overlay-photo" },
        el(
          "div",
          { class: "modal-card" },
          el("p", { class: "kicker", text: "同行旅伴紅利" }),
          el("h2", { text: "合照留念？" }),
          el("p", { class: "lead", text: "兩位旅客都喺「" + (node ? node.name : "") + "」。合照一次，各得 " + C.PHOTO_BONUS + " 元。" }),
          el(
            "div",
            { class: "btn-row" },
            el("button", { class: "btn btn-primary", type: "button", onClick: function () { sfx("ok"); handleResult(ENGINE.resolvePhoto(g, true)); } }, "合照留念"),
            el("button", { class: "btn btn-ghost", type: "button", onClick: function () { sfx("tap"); handleResult(ENGINE.resolvePhoto(g, false)); } }, "今次唔合照")
          )
        )
      );
    }

    if (ov.kind === "delay") {
      return el(
        "div",
        { class: "overlay", id: "overlay-delay" },
        el(
          "div",
          { class: "modal-card" },
          el("p", { class: "kicker", text: "行李延誤" }),
          el("h2", { text: "呢回合受延誤影響" }),
          el("p", { class: "lead", text: "可以付 " + C.DELAY_COST + " 元即刻出發、使用準時卡，或者跳過呢一回合。" }),
          el(
            "div",
            { class: "btn-row" },
            p.experience.indexOf("nodelay") >= 0
              ? el("button", { class: "btn btn-primary", type: "button", onClick: function () { sfx("ok"); handleResult(ENGINE.resolveDelay(g, "card")); } }, "使用準時卡")
              : null,
            p.fund >= C.DELAY_COST
              ? el("button", { class: "btn btn-ghost", type: "button", onClick: function () { sfx("tap"); handleResult(ENGINE.resolveDelay(g, "pay")); } }, "付 " + C.DELAY_COST + " 元")
              : null,
            el("button", { class: "btn btn-ghost", type: "button", onClick: function () { sfx("tap"); handleResult(ENGINE.resolveDelay(g, "skip")); } }, "跳過呢回合")
          )
        )
      );
    }

    return null;
  }

  function renderComplete() {
    var game = state.game;
    var board = ENGINE.scoreboard(game);
    var confetti = el("div", { class: "confetti", "aria-hidden": "true" });
    var i;
    if (!reduceMotion) {
      for (i = 0; i < 18; i++) {
        confetti.appendChild(
          el("i", {
            style: {
              left: 6 + i * 5 + "%",
              background: i % 3 === 0 ? "#ffd700" : i % 3 === 1 ? "#f7f0dc" : "#6fd0d6",
              animationDelay: (i % 7) * 0.12 + "s"
            }
          })
        );
      }
    }
    var title = "旅程結算";
    if (game.endReason === "return") title = "成功返回香港！";
    else if (game.endReason === "rounds") title = "八個回合完成！";
    var scores = el("div", { class: "score-grid" });
    board.players.forEach(function (s) {
      var win = game.playerCount === 2 && !board.tie && board.winner === s.id;
      scores.appendChild(
        el(
          "div",
          { class: "score-card" + (win ? " is-win" : "") },
          el("h3", { text: s.name + (win ? "　勝出！" : board.tie && game.playerCount === 2 ? "　平手" : "") }),
          el("div", { class: "total", text: s.total + " 分" }),
          game.playerCount === 1 ? el("div", { class: "rating-name", text: s.rating.name }) : null,
          game.playerCount === 1 ? el("p", { class: "meta", text: s.rating.text }) : null,
          el(
            "ul",
            {},
            el("li", { text: "地區印章 " + s.stampCount + " 個　" + s.stamps + " 分" }),
            el("li", { text: "完成任務 " + s.missionCount + " 張　" + s.missions + " 分" }),
            el("li", { text: "剩餘基金 " + s.fundLeft + " 元　" + s.fund + " 分" })
          )
        )
      );
    });
    return el(
      "section",
      { class: "screen overlay complete-wrap", id: "screen-complete", "aria-label": "結算畫面" },
      confetti,
      el(
        "div",
        { class: "modal-card complete-card" },
        el("img", { class: "complete-logo", src: "./assets/school-logo.png", width: "72", height: "62", alt: "萬鈞伯裘書院校徽" }),
        el("p", { class: "kicker", text: DATA.event }),
        el("h2", { class: "congrats", text: title }),
        el("p", { class: "lead", text: game.playerCount === 1 ? "睇下你今轉嘅分數同評級啦！" : (board.tie ? "兩位旅客分數相同，都好叻！" : "最高分者勝出。") }),
        scores,
        el(
          "div",
          { class: "booth-callout" },
          "請帶住呢個畫面，去 1 樓 D-EXPO 第 24 號攤位「環球自主學習計劃」，請老師蓋一個實體印。",
          el("small", { text: "下一位小朋友開始前，請職員撳「再玩一次」。" })
        ),
        el(
          "div",
          { class: "btn-row" },
          el("button", { class: "btn btn-primary", type: "button", id: "btn-replay", onClick: replay }, "再玩一次")
        )
      )
    );
  }

  function render() {
    var root = el("div", { class: "app-root" });
    root.appendChild(el("div", { class: "bg-stars", "aria-hidden": "true" }));
    if (state.screen === "home") root.appendChild(renderHome());
    else if (state.screen === "complete") root.appendChild(renderComplete());
    else root.appendChild(renderPlay());
    var overlay = renderOverlay();
    if (overlay && state.screen === "play") root.appendChild(overlay);
    if (state.toast) root.appendChild(el("div", { class: "toast", text: state.toast }));
    root.appendChild(muteButton());
    appEl.innerHTML = "";
    appEl.appendChild(root);
  }

  function applyShot(name) {
    reduceMotion = true;
    document.documentElement.classList.add("reduce-motion");
    if (name === "home") {
      state.screen = "home";
      state.game = null;
      render();
      return;
    }
    var game;
    if (name === "play" || name === "dice" || name === "move") {
      game = ENGINE.createGame({ playerCount: 2, rng: function () { return 0.15; } });
      game.players[0].node = "shenzhen";
      game.players[0].visited.shenzhen = true;
      game.players[0].fund = 800;
      game.players[1].node = "hongkong";
      game.current = 0;
      game.phase = "turn-start";
      state.game = game;
      state.screen = "play";
      if (name === "dice" || name === "move") {
        var rolled = ENGINE.beginLandMove(game, false);
        state.overlay = name === "dice" ? { kind: "dice", dice: rolled.dice, steps: rolled.steps, usedCard: false } : null;
      }
      render();
      return;
    }
    if (name === "stamp") {
      game = ENGINE.createGame({ playerCount: 1, rng: function () { return 0.2; } });
      game.players[0].node = "shanghai";
      game.players[0].visited.shanghai = true;
      game.phase = "event";
      game.pending = { type: "city", nodeId: "shanghai" };
      game.queue = [];
      state.game = game;
      state.screen = "play";
      state.overlay = { kind: "city", pending: game.pending };
      render();
      return;
    }
    if (name === "mission") {
      game = ENGINE.createGame({ playerCount: 1, rng: function () { return 0.2; } });
      game.players[0].node = "shenzhen";
      game.players[0].visited.shenzhen = true;
      game.players[0].stamps.south = true;
      game.players[0].checkedIn.shenzhen = true;
      game.phase = "turn-start";
      state.game = game;
      state.screen = "play";
      state.toast = "完成任務：「深滬聯線」+15分";
      render();
      return;
    }
    if (name === "complete") {
      game = ENGINE.createGame({ playerCount: 1, rng: function () { return 0.2; } });
      game.players[0].stamps = { south: true, japan: true, uk: true };
      game.players[0].checkedIn = { shenzhen: true, nagoya: true, uk: true };
      game.players[0].completedMissions = [
        { id: "first-checkin", points: 15, peakBonus: 0 },
        { id: "use-air", points: 20, peakBonus: 0 },
        { id: "jp-uk", points: 30, peakBonus: 0 }
      ];
      game.players[0].fund = 400;
      game.players[0].node = "hongkong";
      game.over = true;
      game.endReason = "return";
      game.phase = "gameover";
      state.game = game;
      state.screen = "complete";
      state.overlay = null;
      render();
    }
  }

  function init() {
    var params = new URLSearchParams(window.location.search || "");
    var shot = params.get("shot");
    if (shot) {
      applyShot(shot);
      return;
    }
    var saved = restoreGame();
    if (saved && saved.game && saved.game.over) {
      state.game = saved.game;
      state.screen = "complete";
    } else {
      state.screen = "home";
    }
    render();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    }
  }

  window.MKPC_APP = {
    startNewGame: startNewGame,
    render: render,
    getState: function () { return state; },
    handleResult: handleResult,
    showOverlay: function (ov) { state.overlay = ov; render(); },
    replay: replay
  };

  init();
})();
