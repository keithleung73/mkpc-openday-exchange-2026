/* 萬鈞伯裘書院開放日｜環球學習護照／蓋印冒險 */
(function () {
  "use strict";

  var DATA = window.MKPC_TOURS;
  var MUTE_KEY = "mkpc-openday-2026-mute";
  var SESSION_KEY = "mkpc-openday-2026-session";
  var appEl = document.getElementById("app");

  var reduceMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduceMotion) document.documentElement.classList.add("reduce-motion");

  var state = {
    screen: "home",
    mode: "main",
    collected: { main: [], it: [] },
    quizzesDone: [],
    currentId: null,
    pickerIds: null,
    pendingQuiz: null,
    quizWrong: false,
    lastChoice: null,
    stampReady: false,
    revisiting: false,
    muted: true
  };

  try {
    var savedMute = localStorage.getItem(MUTE_KEY);
    if (savedMute === "0") state.muted = false;
    if (savedMute === "1") state.muted = true;
  } catch (e) {}

  try {
    var raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) {
      var saved = JSON.parse(raw);
      if (saved && saved.collected) {
        state.collected.main = saved.collected.main || [];
        state.collected.it = saved.collected.it || [];
        state.quizzesDone = saved.quizzesDone || [];
        state.mode = saved.mode || "main";
        if (saved.screen && saved.screen !== "fly") state.screen = saved.screen;
      }
    }
  } catch (e) {}

  function persist() {
    try {
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({
          screen: state.screen === "fly" ? "board" : state.screen,
          mode: state.mode,
          collected: state.collected,
          quizzesDone: state.quizzesDone
        })
      );
    } catch (e) {}
    try {
      localStorage.setItem(MUTE_KEY, state.muted ? "1" : "0");
    } catch (e) {}
  }

  function listFor(mode) {
    return mode === "it" ? DATA.it : DATA.main;
  }

  function findTour(id) {
    var i, list;
    list = DATA.main;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    list = DATA.it;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function isCollected(id) {
    return state.collected.main.indexOf(id) >= 0 || state.collected.it.indexOf(id) >= 0;
  }

  function count(mode) {
    return state.collected[mode].length;
  }

  function total(mode) {
    return listFor(mode).length;
  }

  function allMainDone() {
    return count("main") >= DATA.main.length;
  }

  function allItDone() {
    return count("it") >= DATA.it.length;
  }

  /* ---------- Sound (Web Audio, no files) ---------- */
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
    if (name === "tap") {
      tone(720, t, 0.06, "triangle", 0.04);
    } else if (name === "whoosh") {
      tone(420, t, 0.35, "sine", 0.05);
      tone(280, t + 0.12, 0.4, "triangle", 0.04);
    } else if (name === "stamp") {
      tone(90, t, 0.16, "square", 0.07);
      tone(160, t + 0.04, 0.12, "triangle", 0.05);
    } else if (name === "ok") {
      tone(523, t, 0.16, "sine", 0.07);
      tone(659, t + 0.12, 0.18, "sine", 0.07);
      tone(784, t + 0.24, 0.28, "sine", 0.08);
    } else if (name === "hint") {
      tone(300, t, 0.14, "sine", 0.05);
    } else if (name === "complete") {
      tone(523, t, 0.18, "sine", 0.07);
      tone(659, t + 0.14, 0.18, "sine", 0.07);
      tone(784, t + 0.28, 0.18, "sine", 0.08);
      tone(1046, t + 0.44, 0.4, "sine", 0.08);
    }
  }

  function toggleMute() {
    state.muted = !state.muted;
    persist();
    if (!state.muted) {
      ensureAudio();
      sfx("tap");
    }
    var btn = document.getElementById("mute-btn");
    if (btn) updateMuteBtn(btn);
  }

  function updateMuteBtn(btn) {
    btn.textContent = state.muted ? "🔇 靜音" : "🔊 聲音開";
    btn.setAttribute("aria-pressed", state.muted ? "true" : "false");
    btn.setAttribute("aria-label", state.muted ? "而家靜音，撳呢度開聲音" : "而家有聲音，撳呢度靜音");
  }

  /* ---------- DOM helpers ---------- */
  function el(tag, props) {
    var node = document.createElement(tag);
    var key, val;
    props = props || {};
    for (key in props) {
      if (!Object.prototype.hasOwnProperty.call(props, key)) continue;
      val = props[key];
      if (key === "class") node.className = val;
      else if (key === "text") node.textContent = val;
      else if (key === "html") node.innerHTML = val;
      else if (key === "style" && typeof val === "object") {
        Object.assign(node.style, val);
      } else if (key.slice(0, 2) === "on" && typeof val === "function") {
        node.addEventListener(key.slice(2).toLowerCase(), val);
      } else if (val === false || val == null) {
        /* skip */
      } else if (val === true) {
        node.setAttribute(key, "");
      } else {
        node.setAttribute(key, String(val));
      }
    }
    var i, child;
    for (i = 2; i < arguments.length; i++) {
      child = arguments[i];
      if (child == null || child === false) continue;
      if (typeof child === "string") node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function planeSvg() {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 64 64");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML =
      '<path fill="#E8C76B" stroke="#08101f" stroke-width="1.2" stroke-linejoin="round" d="M6 34 L44 24 L58 28 L46 36 L28 40 L24 54 L18 42 L6 34Z"/>' +
      '<path fill="#08101f" d="M18 33 L40 26 L42 28 L22 36Z"/>';
    return s;
  }

  function mapSvg() {
    var s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.setAttribute("viewBox", "0 0 1000 620");
    s.setAttribute("class", "map-svg");
    s.setAttribute("preserveAspectRatio", "xMidYMid meet");
    s.setAttribute("aria-hidden", "true");
    var routes = collectedRoutePaths();
    s.innerHTML =
      '<defs>' +
      '<radialGradient id="sea" cx="50%" cy="40%" r="70%">' +
      '<stop offset="0%" stop-color="#1a2a66"/>' +
      '<stop offset="100%" stop-color="#0a1230"/>' +
      "</radialGradient>" +
      '<linearGradient id="land" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="#2a3c74"/>' +
      '<stop offset="100%" stop-color="#1b2a52"/>' +
      "</linearGradient>" +
      '<filter id="glow"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>' +
      "</defs>" +
      '<rect width="1000" height="620" fill="url(#sea)"/>' +
      '<g fill="none" stroke="rgba(232,199,107,0.12)" stroke-width="1">' +
      '<ellipse cx="500" cy="310" rx="420" ry="210"/>' +
      '<ellipse cx="500" cy="310" rx="300" ry="150"/>' +
      '<ellipse cx="500" cy="310" rx="180" ry="90"/>' +
      "</g>" +
      /* USA schematic */
      '<path fill="url(#land)" stroke="#E8C76B" stroke-width="1.2" stroke-opacity="0.45" d="M20 240 C60 220, 100 250, 105 310 C98 365, 50 375, 22 338 C8 300, 6 262, 20 240Z"/>' +
      /* UK */
      '<path fill="url(#land)" stroke="#E8C76B" stroke-width="1.2" stroke-opacity="0.45" d="M110 140 C145 128, 162 158, 154 200 C148 232, 122 238, 108 214 C94 186, 92 156, 110 140Z"/>' +
      '<path fill="url(#land)" stroke="#E8C76B" stroke-width="1" stroke-opacity="0.35" d="M88 175 C102 170, 110 186, 104 200 C94 206, 84 192, 88 175Z"/>' +
      /* Mainland */
      '<path fill="url(#land)" stroke="#E8C76B" stroke-width="1.6" stroke-opacity="0.55" d="M430 200 C500 80, 650 70, 760 130 C790 160, 800 200, 790 250 C800 300, 820 360, 800 420 C780 500, 720 530, 650 540 C580 550, 520 520, 500 470 C470 430, 430 380, 420 320 C400 260, 400 230, 430 200Z"/>' +
      /* Korea */
      '<path fill="url(#land)" stroke="#E8C76B" stroke-width="1.2" stroke-opacity="0.5" d="M818 200 C844 198, 856 230, 846 265 C828 280, 806 250, 806 220 C806 205, 810 200, 818 200Z"/>' +
      /* Japan */
      '<path fill="url(#land)" stroke="#E8C76B" stroke-width="1.4" stroke-opacity="0.55" d="M878 198 C915 210, 948 262, 932 328 C918 368, 896 352, 882 300 C866 248, 862 210, 878 198Z"/>' +
      '<circle cx="900" cy="168" r="16" fill="url(#land)" stroke="#E8C76B" stroke-width="1.1" stroke-opacity="0.5"/>' +
      /* Taiwan */
      '<path fill="url(#land)" stroke="#E8C76B" stroke-width="1.3" stroke-opacity="0.55" d="M800 430 C822 436, 828 474, 816 506 C800 516, 782 492, 788 452 C790 436, 794 428, 800 430Z"/>' +
      /* Indonesia */
      '<path fill="url(#land)" stroke="#E8C76B" stroke-width="1.2" stroke-opacity="0.45" d="M700 530 C770 518, 850 542, 910 562 C885 592, 800 602, 720 578 C688 560, 678 540, 700 530Z"/>' +
      '<ellipse cx="650" cy="555" rx="28" ry="10" fill="url(#land)" stroke="#E8C76B" stroke-width="1" stroke-opacity="0.4"/>' +
      routes +
      '<text x="500" y="600" text-anchor="middle" fill="rgba(247,240,220,0.28)" font-size="16" font-family="sans-serif">The Sky is No Limit</text>';
    return s;
  }

  function collectedRoutePaths() {
    var origin = DATA.origin;
    var list = listFor(state.mode);
    var parts = [];
    var i, t, x1, y1, x2, y2;
    x1 = origin.x * 10;
    y1 = origin.y * 6.2;
    for (i = 0; i < list.length; i++) {
      t = list[i];
      if (!isCollected(t.id)) continue;
      x2 = t.x * 10;
      y2 = t.y * 6.2;
      parts.push(
        '<path d="M' +
          x1 +
          " " +
          y1 +
          " Q " +
          (x1 + x2) / 2 +
          " " +
          (Math.min(y1, y2) - 40) +
          " " +
          x2 +
          " " +
          y2 +
          '" fill="none" stroke="#FFD700" stroke-width="2.4" stroke-dasharray="7 6" opacity="0.85" filter="url(#glow)"/>'
      );
    }
    return parts.join("");
  }

  function uniquePins(list) {
    var map = {};
    var out = [];
    var i, t, key;
    for (i = 0; i < list.length; i++) {
      t = list[i];
      key = t.x + "," + t.y;
      if (!map[key]) {
        map[key] = { x: t.x, y: t.y, tours: [], label: t.cardLabel };
        out.push(map[key]);
      }
      map[key].tours.push(t);
      if (map[key].tours.length > 1) {
        map[key].label = t.city;
        if (t.city === "印尼") map[key].label = "印尼";
        if (t.city === "深圳") map[key].label = "深圳";
        if (t.city === "廣州" || t.city === "廣州增城") map[key].label = "廣州";
      }
    }
    return out;
  }

  function pinStatus(tours) {
    var done = 0;
    var i;
    for (i = 0; i < tours.length; i++) if (isCollected(tours[i].id)) done++;
    if (done === tours.length) return "done";
    if (done > 0) return "open";
    return "open";
  }

  /* ---------- Screens ---------- */
  function muteButton() {
    var btn = el("button", {
      class: "mute-btn",
      id: "mute-btn",
      type: "button"
    });
    updateMuteBtn(btn);
    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      toggleMute();
    });
    return btn;
  }


  function arrivalText(tour) {
    var wrap = el("div");
    var parts = String(tour.blurb).split("。").filter(function (s) { return s.trim(); });
    if (parts.length >= 2) {
      wrap.appendChild(el("p", { class: "arrival-blurb", text: parts.slice(0, -1).join("。") + "。" }));
      wrap.appendChild(el("p", { class: "arrival-place", text: parts[parts.length - 1].trim() + "。" }));
    } else {
      wrap.appendChild(el("p", { class: "arrival-blurb", text: tour.blurb }));
    }
    return wrap;
  }

  function renderHome() {
    return el(
      "section",
      { class: "screen screen-home", id: "screen-home", "aria-label": "開始畫面" },
      el(
        "div",
        { class: "home-inner" },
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
        el("p", { class: "invite", text: "由香港出發，去收集學生交流團電子蓋印啦！大約兩至五分鐘就玩得完。" }),
        el(
          "button",
          { class: "btn btn-primary", type: "button", id: "btn-start" },
          "開始出發"
        ),
        el("p", { class: "home-note", text: "集滿 13 個學生交流團蓋印之後，帶完成畫面去攤位，請老師蓋一個實體印。" }),
        el("p", { class: "home-booth", text: DATA.booth })
      )
    );
  }

  function renderBoard() {
    var mode = state.mode;
    var list = listFor(mode);
    var done = count(mode);
    var max = total(mode);
    var title = mode === "it" ? "比賽／展覽蓋印" : "環球學習護照";
    var section = mode === "it" ? "比賽／展覽（加碼）" : "學生交流團";
    var hint = mode === "it" ? "想去邊度就點一下" : "由香港出發，點選一個地方起飛";

    var pins = el("div", { class: "pins" });
    pins.appendChild(
      el(
        "div",
        {
          class: "pin pin-home",
          style: { left: DATA.origin.x + "%", top: DATA.origin.y + "%" },
          "aria-label": "香港出發點"
        },
        el("span", { class: "pin-dot" }),
        el("span", { class: "pin-label", text: "香港出發" })
      )
    );
    uniquePins(list).forEach(function (pin) {
      var status = pinStatus(pin.tours);
      var allDone = pin.tours.every(function (t) {
        return isCollected(t.id);
      });
      var btn = el(
        "button",
        {
          class: "pin" + (allDone ? " is-done" : " is-open"),
          type: "button",
          style: { left: pin.x + "%", top: pin.y + "%" },
          "data-pin": pin.tours.map(function (t) {
            return t.id;
          }).join(","),
          "aria-label": pin.label + (allDone ? "，已蓋印" : "，出發")
        },
        el("span", { class: "pin-dot" }),
        el("span", { class: "pin-label", text: pin.label })
      );
      pins.appendChild(btn);
    });

    var grid = el("div", { class: "card-grid", id: "card-grid" });
    list.forEach(function (t, idx) {
      var got = isCollected(t.id);
      var card = el(
        "button",
        {
          class: "dest-card" + (got ? " is-done" : ""),
          type: "button",
          "data-id": t.id,
          "aria-label": t.officialName + (got ? "，已蓋印" : "，出發")
        },
        el("span", { class: "num", text: String(idx + 1).padStart(2, "0") }),
        el("span", { class: "city", text: t.cardLabel }),
        el("span", { class: "official", text: t.officialName }),
        el(
          "span",
          { class: "meta", text: t.dateFull + (t.kind ? " · " + t.kind : "") + (t.monthTag ? " · " + t.monthTag : "") }
        ),
        el("span", { class: "cta", text: got ? "已蓋印" : "點擊出發" }),
        got ? el("span", { class: "stamp-badge", text: "已蓋印" }) : null
      );
      grid.appendChild(card);
    });

    var bar = el("div", { class: "progress-bar", "aria-hidden": "true" }, el("span"));
    bar.firstChild.style.width = Math.round((done / max) * 100) + "%";

    return el(
      "section",
      { class: "screen screen-board", id: "screen-board", "aria-label": "護照地圖" },
      el(
        "header",
        { class: "topbar" },
        el("img", {
          class: "topbar-logo",
          src: "./assets/school-logo.png",
          width: "44",
          height: "44",
          alt: ""
        }),
        el("h1", { text: title }),
        el(
          "div",
          { class: "progress-wrap" },
          el("div", { class: "progress-label", text: mode === "it" ? "加碼蓋印" : "交流團蓋印" }),
          el("div", { class: "progress-count", id: "progress-count", text: done + " / " + max }),
          bar
        )
      ),
      el(
        "div",
        { class: "board-body" },
        el(
          "div",
          { class: "map-panel", id: "map-panel" },
          el("div", { class: "map-caption", text: "由香港出發 · " + DATA.theme }),
          mapSvg(),
          pins,
          el("div", { class: "map-hint", text: "示意地圖，位置只係大約" })
        ),
        el(
          "div",
          { class: "cards-panel" },
          el(
            "div",
            { class: "section-head" },
            el("h2", { text: section }),
            el("p", { text: hint })
          ),
          grid
        )
      )
    );
  }

  function renderFly(tour) {
    return el(
      "div",
      { class: "overlay overlay-fly", id: "overlay-fly", role: "dialog", "aria-live": "polite", "aria-label": "飛行中" },
      el("div", { class: "fly-sky" }),
      el("div", { class: "plane", id: "plane" }, planeSvg()),
      el(
        "div",
        { class: "fly-banner" },
        el("p", { class: "kicker", text: "飛行中" }),
        el("h2", { text: tour.cardLabel })
      )
    );
  }

  function sealEl(tour, inked, pre) {
    return el(
      "div",
      {
        class: "seal" + (pre ? " pre-inked" : "") + (inked ? " is-inked" : ""),
        "aria-hidden": inked || pre ? "false" : "true"
      },
      el("div", { class: "seal-school", text: "萬鈞伯裘" }),
      el("div", { class: "seal-city", text: tour.stampLabel }),
      el("div", { class: "seal-year", text: String(tour.year) })
    );
  }

  function renderArrival(tour, already) {
    var inked = already || state.stampReady;
    var card = el(
      "div",
      { class: "arrival-card", id: "arrival-card" },
      el("p", { class: "kicker", text: already ? "已到過呢度" : "你到達啦！" }),
      el("h2", { text: tour.officialName }),
      el("p", { class: "arrival-date", text: tour.dateFull + (tour.kind ? " · " + tour.kind : "") + (tour.monthTag ? " · " + tour.monthTag : "") }),
      el("div", { class: "seal-stage", id: "seal-stage" }, sealEl(tour, inked && !already, already)),
      arrivalText(tour),
      el(
        "button",
        {
          class: "btn btn-primary",
          type: "button",
          id: "btn-continue",
          disabled: inked || already ? false : true
        },
        already ? "返回護照" : "繼續"
      )
    );
    return el(
      "div",
      { class: "overlay", id: "overlay-arrive", role: "dialog", "aria-modal": "true", "aria-label": "到達" },
      card
    );
  }

  function renderPicker(tours) {
    var city = tours[0].city;
    var box = el("div", { class: "picker-card", id: "picker-card" });
    box.appendChild(el("p", { class: "kicker", text: "選擇行程" }));
    box.appendChild(el("h2", { text: city + "有超過一個活動" }));
    box.appendChild(el("p", { text: "你想先去邊一個？" }));
    tours.forEach(function (t) {
      var got = isCollected(t.id);
      box.appendChild(
        el(
          "button",
          {
            class: "choice-btn",
            type: "button",
            "data-id": t.id,
            style: { marginTop: "0", width: "100%" }
          },
          t.officialName + (t.monthTag ? "（" + t.monthTag + "）" : "") + (got ? "  ✓ 已蓋印" : "")
        )
      );
    });
    box.appendChild(
      el("button", { class: "btn btn-ghost", type: "button", id: "btn-picker-back", style: { marginTop: "14px", width: "100%" } }, "返回")
    );
    return el(
      "div",
      { class: "overlay", id: "overlay-picker", role: "dialog", "aria-modal": "true", "aria-label": "選擇行程" },
      box
    );
  }

  function renderQuiz(tour, quiz) {
    var hintText = "";
    var hintClass = "quiz-hint";
    if (state.quizWrong) {
      hintText = "再試一次啦！提示：" + quiz.hint;
    }
    if (state.lastChoice && state.lastChoice === quiz.answer) {
      hintText = "答得啱！";
      hintClass = "quiz-hint is-ok";
    }
    var choices = el("div", { class: "choices" });
    quiz.options.forEach(function (opt) {
      var cls = "choice-btn";
      if (state.lastChoice === opt && opt === quiz.answer) cls += " is-right";
      if (state.lastChoice === opt && opt !== quiz.answer) cls += " is-wrong";
      choices.appendChild(
        el("button", { class: cls, type: "button", "data-choice": opt }, opt)
      );
    });
    var cont = null;
    if (state.lastChoice === quiz.answer) {
      cont = el("button", { class: "btn btn-primary", type: "button", id: "btn-quiz-ok" }, "繼續");
    }
    return el(
      "div",
      { class: "overlay", id: "overlay-quiz", role: "dialog", "aria-modal": "true", "aria-label": "小問題" },
      el(
        "div",
        { class: "quiz-card" },
        el("p", { class: "kicker", text: "小問題" }),
        el("h2", { text: "好淺嘅一題" }),
        el("p", { class: "quiz-q", text: quiz.q }),
        choices,
        el("p", { class: hintClass, id: "quiz-hint", text: hintText }),
        cont
      )
    );
  }

  function miniSeal(tour) {
    return el("div", { class: "mini-seal" }, el("span", { text: tour.stampLabel }));
  }

  function renderComplete(kind) {
    var mainDone = kind === "main" || kind === "both";
    var itDone = kind === "it" || kind === "both";
    var title = mainDone ? "護照集滿！" : "加碼蓋印集滿！";
    var lead = mainDone
      ? "恭喜你！你已經收集晒 13 個學生交流團蓋印。"
      : "恭喜你！比賽／展覽加碼蓋印都集齊啦。";
    if (kind === "both") {
      title = "護照同加碼蓋印都集滿！";
      lead = "恭喜你！13 個學生交流團蓋印，同埋 7 個比賽／展覽蓋印，全部都收集到啦。";
    }
    var sheet = el("div", { class: "stamp-sheet", "aria-label": "已收集蓋印" });
    var list = mainDone ? DATA.main : DATA.it;
    if (kind === "both") list = DATA.main.concat(DATA.it);
    list.forEach(function (t) {
      sheet.appendChild(miniSeal(t));
    });
    if (kind === "both") sheet.style.gridTemplateColumns = "repeat(5, minmax(0, 1fr))";

    var buttons = el("div", { class: "btn-row" });
    if (mainDone && !allItDone()) {
      buttons.appendChild(
        el("button", { class: "btn btn-primary", type: "button", id: "btn-bonus", style: { marginTop: "0" } }, "繼續收集比賽／展覽蓋印")
      );
    }
    buttons.appendChild(
      el("button", { class: "btn btn-ghost", type: "button", id: "btn-replay", style: { marginTop: "0", minWidth: "200px" } }, "再玩一次")
    );

    var confetti = el("div", { class: "confetti", "aria-hidden": "true" });
    if (!reduceMotion) {
      var i, colors;
      colors = ["#E8C76B", "#FFD700", "#FFECB0", "#B89234", "#f7f0dc", "#8b1c28"];
      for (i = 0; i < 28; i++) {
        confetti.appendChild(
          el("i", {
            style: {
              left: Math.random() * 100 + "%",
              background: colors[i % colors.length],
              animationDelay: (Math.random() * 0.8).toFixed(2) + "s",
              animationDuration: (2 + Math.random() * 1.4).toFixed(2) + "s",
              transform: "rotate(" + Math.floor(Math.random() * 180) + "deg)"
            }
          })
        );
      }
    }

    return el(
      "div",
      { class: "overlay complete-wrap", id: "overlay-complete", role: "dialog", "aria-modal": "true", "aria-label": "完成" },
      confetti,
      el(
        "div",
        { class: "complete-card" },
        el("img", {
          src: "./assets/school-logo.png",
          alt: "",
          width: "86",
          height: "74",
          class: "complete-logo",
          style: { margin: "0 auto 4px", width: "72px" }
        }),
        el("h2", { class: "congrats", text: title }),
        el("p", { class: "complete-lead", text: lead }),
        sheet,
        el(
          "div",
          { class: "booth-callout" },
          "帶呢個畫面去攤位，請老師蓋一個實體印",
          el("small", { text: DATA.booth })
        ),
        buttons
      )
    );
  }

  /* ---------- Navigation / game flow ---------- */
  function collect(id) {
    var tour = findTour(id);
    if (!tour) return;
    var mode = DATA.it.some(function (t) { return t.id === id; }) ? "it" : "main";
    if (state.collected[mode].indexOf(id) < 0) {
      state.collected[mode].push(id);
      persist();
    }
  }

  function afterStampContinue(tour) {
    if (tour.quiz && state.quizzesDone.indexOf(tour.id) < 0) {
      state.pendingQuiz = tour;
      state.quizWrong = false;
      state.lastChoice = null;
      state.screen = "quiz";
      persist();
      render();
      return;
    }
    goBoardOrComplete();
  }

  function goBoardOrComplete() {
    if (state.mode === "main" && allMainDone()) {
      state.screen = "complete";
      persist();
      render();
      sfx("complete");
      return;
    }
    if (state.mode === "it" && allItDone()) {
      state.screen = "complete";
      persist();
      render();
      sfx("complete");
      return;
    }
    state.screen = "board";
    state.currentId = null;
    persist();
    render();
  }

  function startFly(id) {
    var tour = findTour(id);
    if (!tour) return;
    if (isCollected(id)) {
      state.currentId = id;
      state.stampReady = true;
      state.revisiting = true;
      state.screen = "arrive";
      persist();
      render();
      return;
    }
    state.currentId = id;
    state.stampReady = false;
    state.revisiting = false;
    state.screen = "fly";
    persist();
    render();
    sfx("whoosh");
    var wait = reduceMotion ? 200 : 1100;
    window.setTimeout(function () {
      if (state.currentId !== id) return;
      collect(id);
      state.screen = "arrive";
      state.stampReady = false;
      render();
      window.setTimeout(function () {
        state.stampReady = true;
        var stage = document.getElementById("seal-stage");
        var btn = document.getElementById("btn-continue");
        if (stage) {
          stage.innerHTML = "";
          stage.appendChild(sealEl(tour, true, false));
        }
        if (btn) btn.disabled = false;
        sfx("stamp");
      }, reduceMotion ? 40 : 180);
    }, wait);
  }

  function handlePinOrCard(idOrIds) {
    var ids = Array.isArray(idOrIds) ? idOrIds : String(idOrIds).split(",");
    var tours = ids.map(findTour).filter(Boolean);
    if (tours.length === 0) return;
    if (tours.length === 1) {
      sfx("tap");
      startFly(tours[0].id);
      return;
    }
    var open = tours.filter(function (t) { return !isCollected(t.id); });
    if (open.length === 1) {
      sfx("tap");
      startFly(open[0].id);
      return;
    }
    sfx("tap");
    state.pickerIds = tours.map(function (t) { return t.id; });
    state.screen = "picker";
    render();
  }

  function replay() {
    state.screen = "home";
    state.mode = "main";
    state.collected = { main: [], it: [] };
    state.quizzesDone = [];
    state.currentId = null;
    state.pickerIds = null;
    state.pendingQuiz = null;
    state.stampReady = false;
    state.revisiting = false;
    persist();
    render();
  }

  function completeKind() {
    if (allMainDone() && allItDone()) return "both";
    if (state.mode === "it" && allItDone()) return "it";
    return "main";
  }

  function render() {
    var root = el("div", { class: "app-root" }, el("div", { class: "bg-stars", "aria-hidden": "true" }));
    if (state.screen === "home") {
      root.appendChild(renderHome());
    } else if (state.screen === "complete") {
      root.appendChild(renderBoard());
      root.appendChild(renderComplete(completeKind()));
    } else {
      root.appendChild(renderBoard());
      if (state.screen === "fly" && state.currentId) {
        root.appendChild(renderFly(findTour(state.currentId)));
      } else if (state.screen === "arrive" && state.currentId) {
        root.appendChild(renderArrival(findTour(state.currentId), !!state.revisiting));
      } else if (state.screen === "picker" && state.pickerIds) {
        root.appendChild(renderPicker(state.pickerIds.map(findTour).filter(Boolean)));
      } else if (state.screen === "quiz" && state.pendingQuiz) {
        root.appendChild(renderQuiz(state.pendingQuiz, state.pendingQuiz.quiz));
      }
    }
    root.appendChild(muteButton());
    appEl.innerHTML = "";
    appEl.appendChild(root);
    bindEvents();
  }

  function bindEvents() {
    var start = document.getElementById("btn-start");
    if (start) {
      start.addEventListener("click", function () {
        sfx("tap");
        ensureAudio();
        state.screen = "board";
        state.mode = state.mode || "main";
        persist();
        render();
      });
    }

    var grid = document.getElementById("card-grid");
    if (grid) {
      grid.addEventListener("click", function (ev) {
        var card = ev.target.closest("[data-id]");
        if (!card) return;
        handlePinOrCard(card.getAttribute("data-id"));
      });
    }
    var map = document.getElementById("map-panel");
    if (map) {
      map.addEventListener("click", function (ev) {
        var pin = ev.target.closest("[data-pin]");
        if (!pin) return;
        handlePinOrCard(pin.getAttribute("data-pin").split(","));
      });
    }

    var cont = document.getElementById("btn-continue");
    if (cont) {
      cont.addEventListener("click", function () {
        if (cont.disabled) return;
        sfx("tap");
        afterStampContinue(findTour(state.currentId));
      });
    }

    var picker = document.getElementById("picker-card");
    if (picker) {
      picker.addEventListener("click", function (ev) {
        var back = ev.target.closest("#btn-picker-back");
        if (back) {
          state.screen = "board";
          state.pickerIds = null;
          render();
          return;
        }
        var choice = ev.target.closest("[data-id]");
        if (!choice) return;
        startFly(choice.getAttribute("data-id"));
      });
    }

    var quiz = document.getElementById("overlay-quiz");
    if (quiz) {
      quiz.addEventListener("click", function (ev) {
        var ok = ev.target.closest("#btn-quiz-ok");
        if (ok) {
          sfx("tap");
          if (state.pendingQuiz && state.quizzesDone.indexOf(state.pendingQuiz.id) < 0) {
            state.quizzesDone.push(state.pendingQuiz.id);
          }
          state.pendingQuiz = null;
          state.lastChoice = null;
          state.quizWrong = false;
          persist();
          goBoardOrComplete();
          return;
        }
        var choice = ev.target.closest("[data-choice]");
        if (!choice || ev.target.closest("#btn-quiz-ok")) return;
        if (state.lastChoice && state.lastChoice === state.pendingQuiz.quiz.answer) return;
        var val = choice.getAttribute("data-choice");
        var quizObj = state.pendingQuiz.quiz;
        state.lastChoice = val;
        if (val === quizObj.answer) {
          state.quizWrong = false;
          sfx("ok");
        } else {
          state.quizWrong = true;
          sfx("hint");
        }
        render();
      });
    }

    var bonus = document.getElementById("btn-bonus");
    if (bonus) {
      bonus.addEventListener("click", function () {
        sfx("tap");
        state.mode = "it";
        state.screen = "board";
        persist();
        render();
      });
    }
    var replayBtn = document.getElementById("btn-replay");
    if (replayBtn) {
      replayBtn.addEventListener("click", function () {
        sfx("tap");
        replay();
      });
    }
  }

  /* Public test hooks for screenshots / stall QA */
  window.MKPC_GAME = {
    getState: function () { return state; },
    start: function () {
      state.screen = "board";
      persist();
      render();
    },
    go: startFly,
    collectAllMain: function () {
      DATA.main.forEach(function (t) { collect(t.id); });
      state.mode = "main";
      state.screen = "complete";
      persist();
      render();
    },
    collectAll: function () {
      DATA.main.forEach(function (t) { collect(t.id); });
      DATA.it.forEach(function (t) { collect(t.id); });
      state.mode = "it";
      state.screen = "complete";
      persist();
      render();
    },
    showQuiz: function (id) {
      var t = findTour(id || "nagoya");
      state.pendingQuiz = t;
      state.quizWrong = false;
      state.lastChoice = null;
      state.screen = "quiz";
      render();
    },
    showArrive: function (id, inked) {
      var t = findTour(id || "nagoya");
      state.currentId = t.id;
      if (inked !== false) collect(t.id);
      state.stampReady = inked !== false;
      state.screen = "arrive";
      render();
    },
    setMuted: function (m) {
      state.muted = !!m;
      persist();
      render();
    },
    replay: replay,
    render: render
  };

  function registerSw() {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("./sw.js").catch(function () {});
  }

  render();
  registerSw();
})();
