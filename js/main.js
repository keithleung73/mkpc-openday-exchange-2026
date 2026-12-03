import { getNode } from "./data.js";
import { chooseAiAction } from "./ai.js";
import { createGame, current, dispatch, findPath } from "./engine.js";
import { placeTokens, render } from "./ui.js";

const ui = {
  screen: "setup",
  setup: {
    count: 2,
    stampTarget: 5,
    seats: [
      { name: "旅客甲", isHuman: true, personality: "rush", home: "hkg" },
      { name: "阿航", isHuman: false, personality: "rush", home: "lhr" },
      { name: "林計", isHuman: false, personality: "calc", home: "jfk" },
      { name: "陳味", isHuman: false, personality: "gourmet", home: "syd" },
    ],
  },
  rules: false,
  pace: 1,
  busy: false,
  toast: "",
  confirmLeave: false,
  tokenXY: null,
  quizLeft: 15,
  quizTimer: null,
  toastTimer: null,
  lastConfig: null,
  lastSeed: null,
  reduce: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
};

let state = null;
let playId = 0;
let locked = false;

function paint() {
  render(state, ui);
  ensureQuizTimer();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function showToast(lines) {
  const text = (lines || []).filter(Boolean).slice(0, 3).join(" ");
  if (!text) return;
  ui.toast = text;
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => {
    ui.toast = "";
    if (playId) paint();
  }, 2200);
}

function clearQuizTimer() {
  clearInterval(ui.quizTimer);
  ui.quizTimer = null;
}

function ensureQuizTimer() {
  if (!state || state.phase !== "quiz" || !current(state).isHuman) {
    clearQuizTimer();
    return;
  }
  if (ui.quizTimer) return;
  ui.quizLeft = 15;
  ui.quizTimer = setInterval(() => {
    ui.quizLeft -= 1;
    const el = document.getElementById("quiz-left");
    if (el) {
      el.textContent = String(Math.max(ui.quizLeft, 0));
      el.classList.toggle("urgent", ui.quizLeft <= 5);
    }
    if (ui.quizLeft <= 0) {
      clearQuizTimer();
      commit({ type: "QUIZ", index: -1 }, playId, { toast: true });
    }
  }, 1000);
}

function thinkTime(phase) {
  if (ui.reduce) return 0;
  const table = { choose: 420, flight: 320, rolled: 280, event: 760, quiz: 820, shop: 520, photo: 420 };
  return (table[phase] || 360) / ui.pace;
}

function curvePoint(a, b, t) {
  const mx = (a.x + b.x) / 2 + (a.y - b.y) * 0.08;
  const my = (a.y + b.y) / 2 + (b.x - a.x) * 0.08;
  return {
    x: (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * mx + t * t * b.x,
    y: (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * my + t * t * b.y,
  };
}

async function animate(action, token) {
  if (ui.reduce || !state) return;
  const person = current(state);
  if (action.type === "TRAVEL") {
    const path = findPath(person.location, action.destId, state.walkSteps);
    if (!path) return;
    for (let index = 1; index < path.length; index += 1) {
      if (token !== playId) return;
      const node = getNode(path[index]);
      ui.tokenXY = { [person.id]: { x: node.x, y: node.y } };
      placeTokens(state, ui);
      await sleep(150 / ui.pace);
    }
  } else if (action.type === "FLY") {
    const from = getNode(person.location);
    const to = getNode(action.destId);
    for (let step = 1; step <= 8; step += 1) {
      if (token !== playId) return;
      ui.tokenXY = { [person.id]: curvePoint(from, to, step / 8) };
      placeTokens(state, ui);
      await sleep(42 / ui.pace);
    }
  }
  ui.tokenXY = null;
}

async function runAi(token) {
  let guard = 0;
  while (token === playId && state && state.phase !== "gameover" && !current(state).isHuman && guard < 900) {
    guard += 1;
    ui.busy = true;
    paint();
    await sleep(thinkTime(state.phase));
    if (token !== playId || !state || state.phase === "gameover") break;
    const action = chooseAiAction(state);
    if (!action) break;
    if (action.type === "TRAVEL" || action.type === "FLY") await animate(action, token);
    if (token !== playId) break;
    dispatch(state, action);
    ui.tokenXY = null;
  }
  if (token === playId) {
    ui.busy = false;
    paint();
  }
}

async function commit(action, token, { toast = false } = {}) {
  if (!state || token !== playId || ui.busy || locked) return;
  locked = true;
  try {
    clearQuizTimer();
    if (action.type === "TRAVEL" || action.type === "FLY") {
      ui.busy = true;
      await animate(action, token);
      ui.busy = false;
      if (token !== playId) return;
    }
    const human = current(state).isHuman;
    const result = dispatch(state, action);
    ui.tokenXY = null;
    if (!result.ok) {
      ui.toast = result.error;
      paint();
      return;
    }
    if (toast && human) showToast(result.toasts);
    paint();
    await runAi(token);
  } finally {
    locked = false;
  }
}

function configPlayers(seats) {
  return seats.map((seat) => ({
    name: seat.name,
    isHuman: seat.isHuman,
    personality: seat.personality,
    home: seat.home,
  }));
}

function startGame(seed) {
  playId += 1;
  const token = playId;
  const seats = ui.setup.seats.slice(0, ui.setup.count);
  ui.lastConfig = {
    count: ui.setup.count,
    stampTarget: ui.setup.stampTarget,
    seats: seats.map((seat) => ({ ...seat })),
  };
  state = createGame({
    seed,
    stampTarget: ui.setup.stampTarget,
    players: configPlayers(seats),
  });
  ui.lastSeed = state.seed;
  ui.screen = "game";
  ui.rules = false;
  ui.toast = "";
  ui.confirmLeave = false;
  ui.tokenXY = null;
  clearQuizTimer();
  paint();
  runAi(token);
}

function syncField(el) {
  const seat = ui.setup.seats[Number(el.dataset.seat)];
  if (!seat || !el.dataset.field) return;
  if (el.dataset.field === "isHuman") seat.isHuman = el.value === "yes";
  else seat[el.dataset.field] = el.value;
}

function onClick(event) {
  const el = event.target.closest("[data-action]");
  if (!el || el.disabled) return;
  const action = el.dataset.action;
  if (action === "count") {
    ui.setup.count = Number(el.dataset.count);
    paint();
    return;
  }
  if (action === "target") {
    ui.setup.stampTarget = Number(el.dataset.target);
    paint();
    return;
  }
  if (action === "rules") {
    ui.rules = true;
    paint();
    return;
  }
  if (action === "close-rules") {
    ui.rules = false;
    paint();
    return;
  }
  if (action === "demo") {
    ui.setup.count = 4;
    ui.setup.stampTarget = 5;
    ["阿航", "林計", "陳味", "高標"].forEach((name, index) => {
      ui.setup.seats[index].name = name;
      ui.setup.seats[index].isHuman = false;
      ui.setup.seats[index].personality = ["rush", "calc", "gourmet", "task"][index];
      ui.setup.seats[index].home = ["hkg", "lhr", "jfk", "syd"][index];
    });
    ui.pace = 2.4;
    startGame();
    return;
  }
  if (action === "pace") {
    ui.pace = ui.pace > 1.2 ? 1 : 2.4;
    paint();
    return;
  }
  if (action === "lobby") {
    if (state && state.phase !== "gameover" && !ui.confirmLeave) {
      ui.confirmLeave = true;
      ui.toast = "再按一次「主選單」就離開這局。";
      paint();
      return;
    }
    playId += 1;
    clearQuizTimer();
    state = null;
    ui.screen = "setup";
    ui.busy = false;
    ui.confirmLeave = false;
    ui.toast = "";
    ui.pace = 1;
    paint();
    return;
  }
  if ((action === "again" || action === "rematch") && ui.lastConfig) {
    ui.setup.count = ui.lastConfig.count;
    ui.setup.stampTarget = ui.lastConfig.stampTarget;
    ui.lastConfig.seats.forEach((seat, index) => {
      ui.setup.seats[index] = { ...seat };
    });
    startGame(action === "rematch" ? ui.lastSeed : undefined);
    return;
  }
  if (!state || ui.busy) return;
  const token = playId;
  const table = {
    ack: { type: "ACK_PASS" },
    roll: { type: "ROLL", tailwind: el.dataset.tailwind === "1" },
    reroll: { type: "REROLL" },
    "open-flight": { type: "OPEN_FLIGHT" },
    cancel: { type: "CANCEL" },
    travel: { type: "TRAVEL", destId: el.dataset.dest },
    "fly-pick": null,
    fly: { type: "FLY", destId: el.dataset.dest, method: el.dataset.method },
    event: { type: "EVENT", choice: el.dataset.choice },
    quiz: { type: "QUIZ", index: Number(el.dataset.index) },
    checkin: { type: "CHECKIN" },
    "checkin-start": { type: "CHECKIN_START" },
    food: { type: "FOOD" },
    swap: { type: "SWAP", uid: Number(el.dataset.uid) },
    done: { type: "DONE" },
    photo: { type: "PHOTO", accept: el.dataset.accept === "1" },
  };
  if (action === "fly-pick") {
    const flight = document.querySelector(`[data-action="fly"][data-dest="${el.dataset.dest}"]`);
    if (flight) flight.focus();
    return;
  }
  if (table[action]) commit(table[action], token, { toast: true });
}

function onField(event) {
  const el = event.target;
  if (!el.dataset || !el.dataset.field) return;
  syncField(el);
  if (el.dataset.rerender) paint();
}

document.getElementById("app").addEventListener("click", onClick);
document.getElementById("app").addEventListener("input", onField);
document.getElementById("app").addEventListener("change", onField);
document.getElementById("app").addEventListener("submit", (event) => {
  if (event.target.id !== "setup-form") return;
  event.preventDefault();
  startGame();
});
window.addEventListener("keydown", (event) => {
  if (ui.rules && event.key === "Escape") {
    ui.rules = false;
    paint();
    return;
  }
  if (!state || ui.busy || state.phase !== "quiz" || !current(state).isHuman) return;
  if (event.key >= "1" && event.key <= "4") {
    const index = Number(event.key) - 1;
    if (state.arrival?.hideIndex === index) return;
    commit({ type: "QUIZ", index }, playId, { toast: true });
  }
});

const params = new URLSearchParams(location.search);
if (params.get("demo") === "1") {
  ui.setup.count = 2;
  ui.setup.seats[0].isHuman = false;
  ui.setup.seats[1].isHuman = false;
  ui.pace = 4;
  startGame(7);
} else if (params.get("auto") === "1") {
  ui.pace = params.get("fast") === "1" ? 4 : 1;
  startGame(3);
}

paint();
