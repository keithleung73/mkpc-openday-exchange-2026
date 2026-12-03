import {
  CONTINENTS,
  CONTINENT_ORDER,
  EXPERIENCES,
  START_HUBS,
  events,
  flightEdges,
  getNode,
  getTaskTemplate,
  nodes,
  quizzes,
  shortEdges,
  taskTemplates,
} from "./data.js";

const COLORS = ["#ff5a36", "#2ec4b6", "#ffc857", "#c79bff"];
const EXP_CAP = 4;
const ROUND_CAP = 30;

const shortAdj = new Map();
const flightAdj = new Map();
for (const n of nodes) {
  shortAdj.set(n.id, []);
  flightAdj.set(n.id, []);
}
function link(map, a, b) {
  const left = map.get(a);
  const right = map.get(b);
  if (!left.includes(b)) left.push(b);
  if (!right.includes(a)) right.push(a);
}
for (const [a, b] of shortEdges) link(shortAdj, a, b);
for (const [a, b] of flightEdges) link(flightAdj, a, b);
for (const list of shortAdj.values()) list.sort();
for (const list of flightAdj.values()) list.sort();

const distCache = new Map();

export function shortNeighbors(id) {
  return shortAdj.get(id) || [];
}

export function flightNeighbors(id) {
  return flightAdj.get(id) || [];
}

export function continentMeta(id) {
  return CONTINENTS[id];
}

export function continentOrder() {
  return CONTINENT_ORDER;
}

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function emptyProgress() {
  return {
    seen: [],
    continents: [],
    airports: [],
    checkins: [],
    streak: 0,
    lastEat: 0,
    foods: 0,
    quizzes: 0,
    flights: 0,
    photos: 0,
    exps: 0,
    spent: 0,
    left: false,
    done: false,
  };
}

export function createTask(state, templateId) {
  return { uid: state.nextUid++, templateId, progress: emptyProgress() };
}

function say(state, message) {
  state.log.push(message);
  if (state.log.length > 80) state.log.splice(0, state.log.length - 80);
  state._toasts.push(message);
}

export function current(state) {
  return state.players[state.turn];
}

export function liveScore(player) {
  return player.stamps.length * 10 + player.taskPoints + Math.floor(player.funds / 200);
}

export function scoreParts(player) {
  return {
    stamps: player.stamps.length * 10,
    tasks: player.taskPoints,
    funds: Math.floor(player.funds / 200),
    total: liveScore(player),
  };
}

function template(card) {
  return getTaskTemplate(card.templateId);
}

function hasExp(player, kind) {
  return player.experiences.some((card) => card.kind === kind);
}

function removeExp(player, kind) {
  const index = player.experiences.findIndex((card) => card.kind === kind);
  if (index < 0) return false;
  player.experiences.splice(index, 1);
  return true;
}

export function checkinCost(state, player, node = getNode(player.location)) {
  if (!node?.tags.includes("city")) return null;
  if (player.vouchers > 0) return 0;
  let cost = 200;
  if (state.peak === node.continent) cost *= 2;
  if (hasExp(player, "discount")) cost = Math.max(0, cost - 100);
  return cost;
}

export function flightPayCost(player) {
  return hasExp(player, "lounge") ? 150 : 300;
}

function distancesFrom(target) {
  if (distCache.has(target)) return distCache.get(target);
  const dist = new Map([[target, 0]]);
  const queue = [target];
  while (queue.length) {
    const id = queue.shift();
    const base = dist.get(id);
    for (const next of shortNeighbors(id)) {
      if (!dist.has(next)) {
        dist.set(next, base + 1);
        queue.push(next);
      }
    }
  }
  distCache.set(target, dist);
  return dist;
}

export function reachableExact(from, steps) {
  let layer = new Set([from]);
  for (let i = 0; i < steps; i += 1) {
    const next = new Set();
    for (const id of layer) {
      for (const nb of shortNeighbors(id)) next.add(nb);
    }
    layer = next;
  }
  return layer;
}

export function findPath(from, to, steps) {
  if (steps < 0) return null;
  if (steps === 0) return from === to ? [from] : null;
  const dist = distancesFrom(to);
  if ((dist.get(from) ?? Infinity) > steps) return null;
  const path = [from];
  const dfs = (node, left) => {
    if (left === 0) return node === to;
    for (const nb of shortNeighbors(node)) {
      if ((dist.get(nb) ?? Infinity) > left - 1) continue;
      path.push(nb);
      if (dfs(nb, left - 1)) return true;
      path.pop();
    }
    return false;
  };
  return dfs(from, steps) ? path.slice() : null;
}

function metric(card) {
  const progress = card.progress;
  const task = template(card);
  switch (task.kind) {
    case "visit":
    case "visitSet":
      return progress.seen.length;
    case "visitContinents":
      return progress.continents.length;
    case "visitContinentsSet":
      return task.continents.filter((id) => progress.continents.includes(id)).length;
    case "visitAirports":
      return progress.airports.length;
    case "checkinContinents":
      return progress.checkins.length;
    case "foodStreak":
      return progress.streak;
    case "foodCount":
      return progress.foods;
    case "quiz":
      return progress.quizzes;
    case "flights":
      return progress.flights;
    case "photos":
      return progress.photos;
    case "expGained":
      return progress.exps;
    case "spent":
      return progress.spent;
    case "returnHome":
      return progress.done ? 2 : progress.left ? 1 : 0;
    default:
      return 0;
  }
}

function isComplete(card) {
  const task = template(card);
  const progress = card.progress;
  switch (task.kind) {
    case "visit":
      return progress.seen.length >= task.count;
    case "visitSet":
      return task.ids.every((id) => progress.seen.includes(id));
    case "visitContinents":
      return progress.continents.length >= task.count;
    case "visitContinentsSet":
      return task.continents.every((id) => progress.continents.includes(id));
    case "visitAirports":
      return progress.airports.length >= task.count;
    case "checkinContinents":
      return task.continents.every((id) => progress.checkins.includes(id));
    case "foodStreak":
      return progress.streak >= task.count;
    case "foodCount":
      return progress.foods >= task.count;
    case "quiz":
      return progress.quizzes >= task.count;
    case "flights":
      return progress.flights >= task.count;
    case "photos":
      return progress.photos >= task.count;
    case "expGained":
      return progress.exps >= task.count;
    case "spent":
      return progress.spent >= task.count;
    case "returnHome":
      return progress.done;
    default:
      return false;
  }
}

function applyVisit(card, player, node) {
  const task = template(card);
  const progress = card.progress;
  if (task.kind === "visit" && node.continent === task.continent && !progress.seen.includes(node.id)) {
    progress.seen.push(node.id);
  }
  if (task.kind === "visitSet" && task.ids.includes(node.id) && !progress.seen.includes(node.id)) {
    progress.seen.push(node.id);
  }
  if ((task.kind === "visitContinents" || task.kind === "visitContinentsSet") && !progress.continents.includes(node.continent)) {
    progress.continents.push(node.continent);
  }
  if (task.kind === "visitAirports" && node.tags.includes("airport") && !progress.airports.includes(node.id)) {
    progress.airports.push(node.id);
  }
  if (task.kind === "returnHome") {
    if (node.id !== player.home) progress.left = true;
    else if (progress.left) progress.done = true;
  }
}

function applyCheckin(card, node) {
  const task = template(card);
  if (task.kind !== "checkinContinents") return;
  if (!task.continents.includes(node.continent)) return;
  if (!card.progress.checkins.includes(node.continent)) card.progress.checkins.push(node.continent);
}

function applyFood(card, player) {
  const task = template(card);
  if (task.kind === "foodStreak") {
    card.progress.streak = card.progress.lastEat === player.turnCount - 1 ? card.progress.streak + 1 : 1;
    card.progress.lastEat = player.turnCount;
  }
  if (task.kind === "foodCount") card.progress.foods += 1;
}

function cardPoints(state, card) {
  const task = template(card);
  const bonus = state.peak && task.season.includes(state.peak) ? 5 : 0;
  return { base: task.points, bonus, total: task.points + bonus };
}

function pullTaskId(state) {
  if (state.deck.length === 0) {
    if (state.discard.length === 0) return null;
    state.deck = shuffle(state.discard, state.rng);
    state.discard = [];
  }
  return state.deck.pop();
}

function settleTasks(state, player, credit) {
  const node = getNode(player.location);
  let guard = 0;
  while (guard < 8) {
    guard += 1;
    const card = player.tasks.find((item) => isComplete(item));
    if (!card) return;
    const points = cardPoints(state, card);
    const task = template(card);
    player.taskPoints += points.total;
    player.completed.push({ title: task.title, points: points.total, bonus: points.bonus });
    player.tasks = player.tasks.filter((item) => item.uid !== card.uid);
    state.discard.push(card.templateId);
    const bonusText = points.bonus ? `（含旺季 +${points.bonus}）` : "";
    say(state, `${player.name} 完成任務「${task.title}」，+${points.total} 分${bonusText}。`);
    const nextId = pullTaskId(state);
    if (!nextId) continue;
    const next = createTask(state, nextId);
    player.tasks.push(next);
    if (credit && node) applyVisit(next, player, node);
  }
}

function noteSpend(player, amount) {
  if (amount <= 0) return;
  for (const card of player.tasks) {
    if (template(card).kind === "spent") card.progress.spent += amount;
  }
}

function pay(state, player, amount) {
  if (amount <= 0) return true;
  if (player.funds < amount) return false;
  player.funds -= amount;
  player.spent += amount;
  noteSpend(player, amount);
  return true;
}

function gain(player, amount) {
  player.funds += amount;
}

function giveExp(state, player, kind) {
  const picked = kind || EXPERIENCES[Math.floor(state.rng() * EXPERIENCES.length)].kind;
  const info = EXPERIENCES.find((item) => item.kind === picked);
  if (player.experiences.length >= EXP_CAP) {
    gain(player, 80);
    say(state, `${player.name} 的體驗卡已滿，改得 80 元。`);
    return null;
  }
  player.experiences.push({ uid: state.nextUid++, kind: picked });
  for (const card of player.tasks) {
    if (template(card).kind === "expGained") card.progress.exps += 1;
  }
  player.stats.exps += 1;
  say(state, `${player.name} 獲得體驗卡「${info.name}」。`);
  return picked;
}

function flightOptions(state) {
  const player = current(state);
  const node = getNode(player.location);
  if (!node?.tags.includes("airport")) return [];
  const options = [];
  for (const destId of flightNeighbors(player.location)) {
    if (player.tickets > 0) options.push({ type: "FLY", destId, method: "ticket" });
    if (player.funds >= flightPayCost(player)) options.push({ type: "FLY", destId, method: "pay" });
  }
  return options;
}

function shopActions(state) {
  const player = current(state);
  const node = getNode(player.location);
  const arrival = state.arrival || {};
  const actions = [];
  if (node.tags.includes("city") && !arrival.didCheckin) {
    const cost = checkinCost(state, player, node);
    if (player.vouchers > 0 || player.funds >= cost) actions.push({ type: "CHECKIN" });
  }
  if (node.tags.includes("food") && !arrival.didFood && player.funds >= 100 && player.experiences.length < EXP_CAP) {
    actions.push({ type: "FOOD" });
  }
  if (node.tags.includes("airport") && !arrival.didSwap && player.funds >= 100 && (state.deck.length || state.discard.length)) {
    for (const card of player.tasks) actions.push({ type: "SWAP", uid: card.uid });
  }
  actions.push({ type: "DONE" });
  return actions;
}

export function legalActions(state) {
  if (!state || state.phase === "gameover") return [];
  const player = current(state);
  if (state.phase === "pass") return [{ type: "ACK_PASS" }];
  if (state.phase === "choose") {
    const actions = [{ type: "ROLL", tailwind: false }];
    if (hasExp(player, "tailwind")) actions.push({ type: "ROLL", tailwind: true });
    if (flightOptions(state).length) actions.push({ type: "OPEN_FLIGHT" });
    if (player.turnCount === 1 && !player.checkedIn.includes(player.location)) {
      const here = getNode(player.location);
      if (here.tags.includes("city")) {
        const cost = checkinCost(state, player, here);
        if (player.vouchers > 0 || player.funds >= cost) actions.push({ type: "CHECKIN_START" });
      }
    }
    return actions;
  }
  if (state.phase === "flight") {
    return [...flightOptions(state), { type: "CANCEL" }];
  }
  if (state.phase === "rolled") {
    const actions = [];
    for (const destId of reachableExact(player.location, state.walkSteps)) {
      if (findPath(player.location, destId, state.walkSteps)) actions.push({ type: "TRAVEL", destId });
    }
    if (hasExp(player, "reroll") && !state.rerolled) actions.push({ type: "REROLL" });
    return actions;
  }
  if (state.phase === "event") return eventActions(state);
  if (state.phase === "quiz") {
    const hidden = state.arrival?.hideIndex;
    const actions = [];
    for (let index = 0; index < 4; index += 1) {
      if (index !== hidden) actions.push({ type: "QUIZ", index });
    }
    actions.push({ type: "QUIZ", index: -1 });
    return actions;
  }
  if (state.phase === "shop") return shopActions(state);
  if (state.phase === "photo") return [{ type: "PHOTO", accept: true }, { type: "PHOTO", accept: false }];
  return [];
}

function eventActions(state) {
  const player = current(state);
  const event = state.arrival?.event;
  if (!event) return [{ type: "EVENT", choice: "ack" }];
  if (event.mode === "luggage") {
    const actions = [];
    if (player.funds >= 150) actions.push({ type: "EVENT", choice: "pay" });
    if (hasExp(player, "immunity")) actions.push({ type: "EVENT", choice: "immunity" });
    actions.push({ type: "EVENT", choice: "skip" });
    return actions;
  }
  if (event.mode === "delay") {
    if (hasExp(player, "immunity")) {
      return [
        { type: "EVENT", choice: "immunity" },
        { type: "EVENT", choice: "accept" },
      ];
    }
    return [{ type: "EVENT", choice: "ack" }];
  }
  return [{ type: "EVENT", choice: "ack" }];
}

function sameAction(a, b) {
  return a.type === b.type
    && (a.destId || null) === (b.destId || null)
    && (a.method || null) === (b.method || null)
    && !!a.tailwind === !!b.tailwind
    && (a.index ?? null) === (b.index ?? null)
    && (a.choice || null) === (b.choice || null)
    && (a.uid ?? null) === (b.uid ?? null)
    && (a.accept ?? null) === (b.accept ?? null);
}

export function photoPartners(state) {
  const player = current(state);
  return state.players.filter((other) => {
    if (other.id === player.id || other.location !== player.location) return false;
    return !state.photoLog.includes(photoKey(player.id, other.id, player.location));
  });
}

function photoKey(a, b, nodeId) {
  return `${a < b ? a : b}|${a < b ? b : a}|${nodeId}`;
}

function bumpKind(player, kind, field, amount = 1) {
  for (const card of player.tasks) {
    if (template(card).kind === kind) card.progress[field] += amount;
  }
}

export function taskSnapshot(card, peak) {
  const task = template(card);
  const progress = card.progress;
  let prog = "";
  switch (task.kind) {
    case "visit":
      prog = `${progress.seen.length}/${task.count}`;
      break;
    case "visitSet":
      prog = `${progress.seen.length}/${task.ids.length}`;
      break;
    case "visitContinents":
      prog = `${progress.continents.length}/${task.count}`;
      break;
    case "visitContinentsSet":
      prog = `${task.continents.filter((id) => progress.continents.includes(id)).length}/${task.continents.length}`;
      break;
    case "visitAirports":
      prog = `${progress.airports.length}/${task.count}`;
      break;
    case "checkinContinents":
      prog = `${progress.checkins.length}/${task.continents.length}`;
      break;
    case "foodStreak":
      prog = `${progress.streak}/${task.count}`;
      break;
    case "foodCount":
      prog = `${progress.foods}/${task.count}`;
      break;
    case "quiz":
      prog = `${progress.quizzes}/${task.count}`;
      break;
    case "flights":
      prog = `${progress.flights}/${task.count}`;
      break;
    case "photos":
      prog = `${progress.photos}/${task.count}`;
      break;
    case "expGained":
      prog = `${progress.exps}/${task.count}`;
      break;
    case "spent":
      prog = `${progress.spent}/${task.count}`;
      break;
    case "returnHome":
      prog = progress.done ? "已回到起點" : progress.left ? "已離開起點" : "尚未出發";
      break;
    default:
      prog = "";
  }
  const boosted = !!(peak && task.season.includes(peak));
  return {
    uid: card.uid,
    title: task.title,
    desc: task.desc,
    prog,
    boosted,
    base: task.points,
    pointsLabel: boosted ? `${task.points}+5` : String(task.points),
  };
}

function valueFromClone(state, card, mutate) {
  const copy = structuredClone(card);
  mutate(copy);
  if (isComplete(copy) && !isComplete(card)) return cardPoints(state, card).total;
  if (metric(copy) > metric(card)) return 7;
  return 0;
}

export function landingTaskValue(state, player, node) {
  return player.tasks.reduce((sum, card) => sum + valueFromClone(state, card, (copy) => applyVisit(copy, player, node)), 0);
}

export function checkinTaskValue(state, player, node) {
  return player.tasks.reduce((sum, card) => sum + valueFromClone(state, card, (copy) => applyCheckin(copy, node)), 0);
}

export function foodTaskValue(state, player) {
  return player.tasks.reduce((sum, card) => sum + valueFromClone(state, card, (copy) => applyFood(copy, player)), 0);
}

function rotatePeak(state) {
  const choices = CONTINENT_ORDER.filter((id) => id !== state.peak);
  state.peak = choices[Math.floor(state.rng() * choices.length)];
  say(state, `第 ${state.round} 輪，${CONTINENTS[state.peak].name}進入旅遊旺季：深度遊費用翻倍，該區任務 +5 分。`);
}

function finishGame(state) {
  state.phase = "gameover";
  state.ranking = state.players.slice().sort((a, b) => {
    return liveScore(b) - liveScore(a)
      || b.stamps.length - a.stamps.length
      || b.taskPoints - a.taskPoints
      || b.funds - a.funds
      || a.name.localeCompare(b.name, "zh-Hant");
  }).map((player) => player.id);
}

function startTurn(state) {
  const player = current(state);
  player.turnCount += 1;
  state.modsApplied = false;
  state.modBonus = 0;
  state.modPenalty = 0;
  state.rerolled = false;
  state.roll = null;
  state.walkSteps = 0;
  state.arrival = null;
  if (player.skipNext) {
    player.skipNext = false;
    say(state, `${player.name} 本回合暫停，行李還在路上。`);
    completeTurn(state);
    return;
  }
  const humans = state.players.filter((item) => item.isHuman).length;
  state.phase = player.isHuman && humans >= 2 ? "pass" : "choose";
}

function completeTurn(state) {
  const player = current(state);
  if (player.stamps.length >= state.stampTarget && player.location === player.home && !state.ending) {
    state.ending = true;
    state.enderId = player.id;
    state.endedReason = "stamps";
    const othersLeft = state.players.some((other, index) => index !== state.turn && !state.acted[other.id]);
    say(state, othersLeft
      ? `${player.name} 集齊 ${state.stampTarget} 枚印章並回到起點。本輪其餘旅客仍可行動。`
      : `${player.name} 集齊 ${state.stampTarget} 枚印章並回到起點。進入結算。`);
  }
  state.acted[player.id] = true;
  const allDone = state.players.every((other) => state.acted[other.id]);
  if (allDone) {
    if (state.ending || state.round >= ROUND_CAP) {
      if (!state.endedReason) state.endedReason = "cap";
      if (state.endedReason === "cap") say(state, `走到第 ${state.round} 輪，時間到，按目前積分結算。`);
      finishGame(state);
      return;
    }
    state.round += 1;
    state.acted = {};
    if (state.round % 5 === 0) rotatePeak(state);
  }
  state.turn = (state.turn + 1) % state.players.length;
  startTurn(state);
}

function afterShop(state) {
  const partners = photoPartners(state);
  if (partners.length) {
    state.phase = "photo";
    return;
  }
  completeTurn(state);
}

function openShopOrFinish(state) {
  const node = getNode(current(state).location);
  if (node.tags.includes("city") || node.tags.includes("food") || node.tags.includes("airport")) {
    state.phase = "shop";
    return;
  }
  afterShop(state);
}

function beginArrival(state) {
  const player = current(state);
  const node = getNode(player.location);
  for (const card of player.tasks) applyVisit(card, player, node);
  settleTasks(state, player, true);
  state.arrival = { didCheckin: false, didFood: false, didSwap: false, event: null, question: null, hideIndex: null };
  if (node.tags.includes("event")) {
    startEvent(state);
    return;
  }
  if (node.tags.includes("quiz")) {
    startQuiz(state);
    return;
  }
  openShopOrFinish(state);
}

function startEvent(state) {
  if (state.eventDeck.length === 0) state.eventDeck = shuffle(events.map((event) => event.id), state.rng);
  const id = state.eventDeck.pop();
  state.arrival.event = events.find((event) => event.id === id);
  state.phase = "event";
}

function startQuiz(state) {
  const player = current(state);
  const node = getNode(player.location);
  const unused = quizzes.filter((item) => item.nodes.includes(node.id) && !state.usedQuestions.includes(item.id));
  const pool = unused.length ? unused : quizzes.filter((item) => item.nodes.includes(node.id));
  const picked = pool[Math.floor(state.rng() * pool.length)];
  if (!state.usedQuestions.includes(picked.id)) state.usedQuestions.push(picked.id);
  let hideIndex = null;
  if (removeExp(player, "hint")) {
    const wrong = [0, 1, 2, 3].filter((index) => index !== picked.answer);
    hideIndex = wrong[Math.floor(state.rng() * wrong.length)];
    say(state, `${player.name} 使用「在地導遊」，排除了一個錯項。`);
  }
  state.arrival.question = { id: picked.id, q: picked.q, options: picked.options.slice(), answer: picked.answer };
  state.arrival.hideIndex = hideIndex;
  state.phase = "quiz";
}

function continueAfterEvent(state) {
  settleTasks(state, current(state), true);
  const node = getNode(current(state).location);
  if (node.tags.includes("quiz")) {
    startQuiz(state);
    return;
  }
  openShopOrFinish(state);
}

function applyAckEvent(state) {
  const player = current(state);
  const event = state.arrival.event;
  const node = getNode(player.location);
  if (event.id === "carnival") {
    gain(player, 200);
    say(state, `${player.name} 遇上嘉年華，獲得 200 元。`);
  } else if (event.id === "blog") {
    gain(player, 150);
    say(state, `${player.name} 的手記爆紅，獲得 150 元。`);
    giveExp(state, player);
  } else if (event.id === "pickpocket") {
    const loss = Math.min(120, player.funds);
    player.funds -= loss;
    say(state, loss ? `${player.name} 遇扒手，失去 ${loss} 元。` : `${player.name} 遇扒手，幸好口袋是空的。`);
  } else if (event.id === "voucher") {
    player.vouchers += 1;
    say(state, `${player.name} 獲得一張免費深度遊券。`);
  } else if (event.id === "upgrade") {
    if (player.tickets < 3) {
      player.tickets += 1;
      say(state, `${player.name} 獲贈一張頭等艙機票。`);
    } else {
      gain(player, 120);
      say(state, `${player.name} 的機票已滿，航空公司改發 120 元。`);
    }
  } else if (event.id === "souvenir") {
    gain(player, 250);
    say(state, `${player.name} 賣出手信，獲得 250 元。`);
  } else if (event.id === "festival") {
    const fellows = state.players.filter((other) => getNode(other.location).continent === node.continent);
    for (const other of fellows) gain(other, 80);
    say(state, `街頭音樂節，${CONTINENTS[node.continent].name}的旅客各獲得 80 元。`);
  } else if (event.id === "guide") {
    giveExp(state, player, "immunity");
  } else if (event.id === "market") {
    giveExp(state, player, "discount");
  } else if (event.id === "storm") {
    const loss = Math.min(80, player.funds);
    player.funds -= loss;
    say(state, loss ? `${player.name} 躲雨花了 ${loss} 元。` : `${player.name} 躲過陣雨，沒有額外開支。`);
  } else if (event.id === "delay") {
    player.movePenalty = Math.max(player.movePenalty || 0, 2);
    say(state, `${player.name} 的下一次短途移動 −2 步。`);
  }
}

function doRoll(state, tailwind) {
  const player = current(state);
  if (tailwind) removeExp(player, "tailwind");
  state.modBonus = tailwind ? 2 : 0;
  state.modPenalty = player.movePenalty || 0;
  player.movePenalty = 0;
  state.modsApplied = true;
  state.roll = 1 + Math.floor(state.rng() * 6);
  state.walkSteps = Math.max(1, state.roll + state.modBonus - state.modPenalty);
  state.phase = "rolled";
  const bits = [`擲出 ${state.roll}`];
  if (state.modBonus) bits.push(`順風 +${state.modBonus}`);
  if (state.modPenalty) bits.push(`延誤 −${state.modPenalty}`);
  say(state, `${player.name}${bits.join("，")}，可走 ${state.walkSteps} 步。`);
}

function doReroll(state) {
  const player = current(state);
  removeExp(player, "reroll");
  state.rerolled = true;
  state.roll = 1 + Math.floor(state.rng() * 6);
  state.walkSteps = Math.max(1, state.roll + state.modBonus - state.modPenalty);
  say(state, `${player.name} 改簽重擲，改為 ${state.roll}，可走 ${state.walkSteps} 步。`);
}

function doTravel(state, destId) {
  const player = current(state);
  player.location = destId;
  const node = getNode(destId);
  say(state, `${player.name} 抵達${node.name}。`);
  beginArrival(state);
}

function doFly(state, destId, method) {
  const player = current(state);
  const dest = getNode(destId);
  if (method === "ticket") {
    player.tickets -= 1;
    say(state, `${player.name} 使用頭等艙機票，飛往${dest.name}。`);
  } else {
    const lounge = hasExp(player, "lounge");
    const cost = lounge ? 150 : 300;
    if (lounge) removeExp(player, "lounge");
    pay(state, player, cost);
    say(state, lounge
      ? `${player.name} 使用貴賓室，支付 ${cost} 元飛往${dest.name}。`
      : `${player.name} 支付 ${cost} 元，飛往${dest.name}。`);
  }
  player.stats.flights += 1;
  bumpKind(player, "flights", "flights", 1);
  player.location = destId;
  beginArrival(state);
}

function doCheckin(state) {
  const player = current(state);
  const node = getNode(player.location);
  const usedVoucher = player.vouchers > 0;
  const cost = checkinCost(state, player, node);
  if (usedVoucher) player.vouchers -= 1;
  else {
    if (hasExp(player, "discount")) removeExp(player, "discount");
    pay(state, player, cost);
  }
  if (state.arrival) state.arrival.didCheckin = true;
  if (!player.checkedIn.includes(node.id)) player.checkedIn.push(node.id);
  const fresh = !player.stamps.includes(node.continent);
  if (fresh) player.stamps.push(node.continent);
  player.stats.checkins += 1;
  for (const card of player.tasks) applyCheckin(card, node);
  const place = CONTINENTS[node.continent].name;
  if (usedVoucher) say(state, fresh ? `${player.name} 用招待券蓋上${place}印章。` : `${player.name} 用招待券打卡，${place}印章早已蓋過。`);
  else say(state, fresh ? `${player.name} 支付 ${cost} 元，蓋上${place}印章。` : `${player.name} 支付 ${cost} 元打卡。${place}印章已有，這次用來推進任務。`);
  settleTasks(state, player, true);
}

function doFood(state) {
  const player = current(state);
  pay(state, player, 100);
  state.arrival.didFood = true;
  player.stats.foods += 1;
  for (const card of player.tasks) applyFood(card, player);
  say(state, `${player.name} 花 100 元品嚐${getNode(player.location).name}的味道。`);
  giveExp(state, player);
  settleTasks(state, player, true);
}

function doSwap(state, uid) {
  const player = current(state);
  const card = player.tasks.find((item) => item.uid === uid);
  pay(state, player, 100);
  state.arrival.didSwap = true;
  const previous = template(card).title;
  player.tasks = player.tasks.filter((item) => item.uid !== uid);
  state.discard.push(card.templateId);
  const nextId = pullTaskId(state);
  if (nextId) {
    const next = createTask(state, nextId);
    player.tasks.push(next);
    applyVisit(next, player, getNode(player.location));
    say(state, `${player.name} 支付 100 元，把「${previous}」換成「${template(next).title}」。`);
  }
  settleTasks(state, player, true);
}

function doQuiz(state, index) {
  const player = current(state);
  const question = state.arrival.question;
  player.stats.quizzes += 1;
  if (index === question.answer) {
    player.stats.correct += 1;
    gain(player, 300);
    bumpKind(player, "quiz", "quizzes", 1);
    say(state, `${player.name} 答對了，獲得 300 元。`);
    settleTasks(state, player, true);
  } else if (index < 0) {
    say(state, `${player.name} 問答超時。正確答案是「${question.options[question.answer]}」。`);
  } else {
    say(state, `${player.name} 答錯了。正確答案是「${question.options[question.answer]}」。`);
  }
  openShopOrFinish(state);
}

function doEvent(state, choice) {
  const player = current(state);
  const event = state.arrival.event;
  if (event.mode === "luggage") {
    if (choice === "pay") {
      pay(state, player, 150);
      say(state, `${player.name} 支付 150 元，行李加急找回。`);
    } else if (choice === "immunity") {
      removeExp(player, "immunity");
      say(state, `${player.name} 使用「免除延誤」，行李問題化解了。`);
    } else {
      player.skipNext = true;
      say(state, `${player.name} 決定下回合暫停，等行李回來。`);
    }
    settleTasks(state, player, true);
    continueAfterEvent(state);
    return;
  }
  if (event.mode === "delay") {
    if (choice === "immunity") {
      removeExp(player, "immunity");
      say(state, `${player.name} 使用「免除延誤」，行程沒有被拖慢。`);
    } else {
      player.movePenalty = Math.max(player.movePenalty || 0, 2);
      say(state, `${player.name} 接受延誤，下一次短途移動 −2 步。`);
    }
    continueAfterEvent(state);
    return;
  }
  applyAckEvent(state);
  settleTasks(state, current(state), true);
  continueAfterEvent(state);
}

function doPhoto(state, accept) {
  const player = current(state);
  const partners = photoPartners(state);
  if (accept) {
    gain(player, 100 * partners.length);
    for (const other of partners) {
      gain(other, 100);
      state.photoLog.push(photoKey(player.id, other.id, player.location));
    }
    player.stats.photos += 1;
    bumpKind(player, "photos", "photos", 1);
    const names = partners.map((other) => other.name).join("、");
    say(state, `${player.name} 與${names}在${getNode(player.location).name}合照，雙方各得 100 元。`);
    settleTasks(state, player, true);
  } else {
    for (const other of partners) state.photoLog.push(photoKey(player.id, other.id, player.location));
    say(state, `${player.name} 揮手錯過了合照。`);
  }
  completeTurn(state);
}

function applyAction(state, action) {
  switch (action.type) {
    case "ACK_PASS":
      state.phase = "choose";
      return;
    case "ROLL":
      doRoll(state, !!action.tailwind);
      return;
    case "REROLL":
      doReroll(state);
      return;
    case "OPEN_FLIGHT":
      state.phase = "flight";
      return;
    case "CANCEL":
      state.phase = "choose";
      return;
    case "FLY":
      doFly(state, action.destId, action.method);
      return;
    case "TRAVEL":
      doTravel(state, action.destId);
      return;
    case "EVENT":
      doEvent(state, action.choice);
      return;
    case "QUIZ":
      doQuiz(state, action.index);
      return;
    case "CHECKIN":
      doCheckin(state);
      return;
    case "CHECKIN_START":
      doCheckin(state);
      state.phase = "choose";
      return;
    case "FOOD":
      doFood(state);
      return;
    case "SWAP":
      doSwap(state, action.uid);
      return;
    case "DONE":
      afterShop(state);
      return;
    case "PHOTO":
      doPhoto(state, !!action.accept);
      return;
    default:
      return;
  }
}

export function dispatch(state, action) {
  if (!state || state.phase === "gameover") return { ok: false, error: "遊戲已結束", toasts: [] };
  const legal = legalActions(state);
  if (!legal.some((item) => sameAction(item, action))) return { ok: false, error: "現在不能這樣做", toasts: [] };
  state._toasts = [];
  applyAction(state, action);
  state.rev += 1;
  return { ok: true, toasts: state._toasts.splice(0) };
}

function creditStart(state, player) {
  const home = getNode(player.home);
  for (const card of player.tasks) applyVisit(card, player, home);
  settleTasks(state, player, true);
}

export function createGame(options = {}) {
  const seed = options.seed ?? Math.floor(Math.random() * 1e9);
  const rng = typeof options.rng === "function" ? options.rng : makeRng(seed);
  const specs = options.players || [];
  if (specs.length < 2 || specs.length > 4) throw new Error("players must be 2-4");
  const stampTarget = options.stampTarget === 4 ? 4 : 5;
  const state = {
    seed,
    rng,
    stampTarget,
    round: 1,
    turn: 0,
    phase: "choose",
    players: [],
    peak: null,
    ending: false,
    enderId: null,
    endedReason: null,
    acted: {},
    deck: [],
    discard: [],
    eventDeck: [],
    usedQuestions: [],
    photoLog: [],
    log: [],
    _toasts: [],
    nextUid: 1,
    rev: 0,
    arrival: null,
    roll: null,
    walkSteps: 0,
    rerolled: false,
    modsApplied: false,
    modBonus: 0,
    modPenalty: 0,
    ranking: [],
  };
  state.deck = shuffle(taskTemplates.map((task) => task.id), rng);
  state.eventDeck = shuffle(events.map((event) => event.id), rng);
  state.players = specs.map((spec, index) => {
    const home = START_HUBS.includes(spec.home) ? spec.home : "hkg";
    return {
      id: `p${index}`,
      name: (spec.name || `旅客${"甲乙丙丁"[index]}`).trim().slice(0, 8) || `旅客${index + 1}`,
      isHuman: !!spec.isHuman,
      personality: ["rush", "calc", "gourmet", "task"].includes(spec.personality) ? spec.personality : "calc",
      color: COLORS[index],
      home,
      location: home,
      funds: 1000,
      tickets: 1,
      vouchers: 0,
      stamps: [],
      checkedIn: [],
      tasks: [],
      experiences: [],
      completed: [],
      taskPoints: 0,
      spent: 0,
      skipNext: false,
      movePenalty: 0,
      turnCount: 0,
      stats: { quizzes: 0, correct: 0, flights: 0, foods: 0, photos: 0, checkins: 0, exps: 0 },
    };
  });
  for (let round = 0; round < 3; round += 1) {
    for (const player of state.players) {
      const id = pullTaskId(state);
      if (id) player.tasks.push(createTask(state, id));
    }
  }
  for (const player of state.players) creditStart(state, player);
  const first = Number.isInteger(options.firstPlayer) ? options.firstPlayer : Math.floor(rng() * state.players.length);
  state.turn = ((first % state.players.length) + state.players.length) % state.players.length;
  say(state, `牌局 #${seed} 開始。集齊 ${stampTarget} 枚不同大洲的印章，再回到自己的起點。`);
  startTurn(state);
  state._toasts = [];
  return state;
}

export function hint(state) {
  if (!state || state.phase === "gameover") return "";
  const player = current(state);
  const node = getNode(player.location);
  if (state.phase === "pass") return "手牌只在你的回合顯示。看清楚名字再開始。";
  if (state.phase === "choose") {
    if (player.stamps.length >= state.stampTarget) {
      const ahead = state.players.every((other) => other.id === player.id || liveScore(other) <= liveScore(player));
      if (player.location === player.home) return "你已在起點，而且印章齊了。這回合結束就會結算。";
      return ahead
        ? "你目前領先。回到自己的起點就能結束這局，把分數鎖住。"
        : "印章已齊，但你還未領先。踏入自己的起點會結束全局，想追分就先別回家。";
    }
    if (player.turnCount === 1) return "第一回合可以在起點蓋章，也可以先擲骰看看附近。";
    if (player.funds < 300 && player.tickets === 0) return "旅費見緊。文化問答答對有 300 元，答錯沒有懲罰。";
    if (node.tags.includes("airport")) return "你在國際機場。短途免費，跨洲航班要 300 元或一張機票。";
    return "短途沿實線走，岔路由你決定目的地。只有最後停下的格子會觸發。";
  }
  if (state.phase === "rolled") return `點選高亮城市，走完 ${state.walkSteps} 步。中途格子不會觸發。`;
  if (state.phase === "flight") return "虛線是跨洲航班，落地後會觸發該機場的格子。";
  if (state.phase === "shop" && player.stamps.length >= state.stampTarget && player.location === player.home) {
    return "再按結束停留，就會觸發終局。";
  }
  if (state.phase === "shop") return "深度遊才會蓋印章；造訪本身已算進部分任務。";
  if (state.phase === "quiz") return "限時 15 秒。答對 300 元，答錯或超時都沒有懲罰。";
  return "";
}
