import { getNode } from "./data.js";
import {
  checkinCost,
  checkinTaskValue,
  current,
  flightNeighbors,
  flightPayCost,
  foodTaskValue,
  landingTaskValue,
  legalActions,
  liveScore,
  reachableExact,
  shortNeighbors,
  taskSnapshot,
} from "./engine.js";

function leading(state, player) {
  const mine = liveScore(player);
  return state.players.every((other) => other.id === player.id || liveScore(other) <= mine);
}

function distance(player, from, to) {
  if (from === to) return 0;
  const lounge = player.experiences.some((card) => card.kind === "lounge");
  const budget = player.tickets + Math.floor((player.funds + (lounge ? 150 : 0)) / 300);
  const seen = new Set([`${from}|${budget}`]);
  const queue = [[from, 0, budget]];
  while (queue.length) {
    const [id, dist, left] = queue.shift();
    const hops = shortNeighbors(id).map((nb) => [nb, left]);
    if (left > 0 && getNode(id).tags.includes("airport")) {
      for (const nb of flightNeighbors(id)) hops.push([nb, left - 1]);
    }
    for (const [nb, nbLeft] of hops) {
      if (nb === to) return dist + 1;
      const key = `${nb}|${nbLeft}`;
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push([nb, dist + 1, nbLeft]);
    }
  }
  return null;
}

function nearby(player, origin) {
  let best = 0;
  const seen = new Set([origin]);
  let layer = [origin];
  for (let dist = 0; dist <= 3; dist += 1) {
    const next = [];
    for (const id of layer) {
      const node = getNode(id);
      if (node.tags.includes("city") && !player.stamps.includes(node.continent)) best = Math.max(best, 32 - dist * 8);
      if (node.tags.includes("quiz") && player.funds < 850) best = Math.max(best, 24 - dist * 6);
      for (const nb of shortNeighbors(id)) {
        if (!seen.has(nb)) {
          seen.add(nb);
          next.push(nb);
        }
      }
    }
    layer = next;
  }
  return best;
}

function wantsToFinish(state, player) {
  return player.stamps.length >= state.stampTarget && leading(state, player);
}

function destinationScore(state, player, nodeId) {
  const node = getNode(nodeId);
  if (wantsToFinish(state, player)) {
    if (nodeId === player.home) return 800;
    const dist = distance(player, nodeId, player.home);
    if (dist != null) return 520 - dist * 36;
    if (node.tags.includes("quiz")) return 190;
    if (node.tags.includes("event")) return 110;
    if (node.tags.includes("airport")) return 40;
    return 15;
  }
  let score = 0;
  const taskWeight = player.personality === "task" ? 1.5 : player.personality === "rush" ? 0.8 : 1;
  score += landingTaskValue(state, player, node) * taskWeight;
  if (node.tags.includes("city") && !player.stamps.includes(node.continent)) {
    const cost = checkinCost(state, player, node);
    const affordable = player.vouchers > 0 || player.funds >= cost;
    score += affordable ? (player.personality === "rush" ? 96 : 80) : 22;
    if (state.peak === node.continent && player.funds < 950) score -= 16;
    score += checkinTaskValue(state, player, node) * 0.35;
  }
  if (node.tags.includes("quiz")) score += player.funds < 700 ? 40 : 14;
  if (node.tags.includes("food") && player.funds >= 100 && player.experiences.length < 4) {
    const food = foodTaskValue(state, player);
    if (food >= 12) score += food;
    else if (player.personality === "gourmet" && player.funds >= 480) score += 20;
  }
  if (node.tags.includes("event")) score += player.funds < 500 ? 14 : 7;
  if (node.tags.includes("airport")) {
    for (const destId of flightNeighbors(nodeId)) {
      if (!player.stamps.includes(getNode(destId).continent)) score += 15;
    }
  }
  score += nearby(player, nodeId);
  if (player.stamps.length >= state.stampTarget) {
    if (nodeId === player.home) score += leading(state, player) ? 190 : -170;
    else if (leading(state, player)) {
      const dist = distance(player, nodeId, player.home);
      if (dist != null) score += Math.max(0, 6 - dist) * 12;
    }
  }
  return score;
}

function bestLanding(state, player, steps) {
  let best = -999;
  let found = false;
  for (const destId of reachableExact(player.location, steps)) {
    found = true;
    best = Math.max(best, destinationScore(state, player, destId));
  }
  return found ? best : -200;
}

function stepsFor(state, player, roll, extra) {
  if (state.modsApplied) return Math.max(1, roll + state.modBonus + extra - state.modPenalty);
  return Math.max(1, roll + extra - (player.movePenalty || 0));
}

function expectedWalk(state, player, extra) {
  let sum = 0;
  for (let roll = 1; roll <= 6; roll += 1) sum += bestLanding(state, player, stepsFor(state, player, roll, extra));
  return sum / 6;
}

function flyScore(state, player, destId, method) {
  const land = destinationScore(state, player, destId);
  if (wantsToFinish(state, player)) {
    const dest = getNode(destId);
    const home = getNode(player.home);
    const lounge = player.experiences.some((card) => card.kind === "lounge");
    const thisFare = method === "pay" ? (lounge ? 150 : 300) : 0;
    const nextFare = method === "ticket" && lounge ? 150 : 300;
    const leftFunds = player.funds - thisFare;
    const ticketsAfter = player.tickets - (method === "ticket" ? 1 : 0);
    const safe = destId === player.home
      || dest.continent === home.continent
      || ticketsAfter > 0
      || leftFunds >= nextFare;
    return land - (safe ? (method === "ticket" ? 6 : 18) : 420);
  }
  if (method === "ticket") return land - (player.personality === "calc" ? 30 : 14);
  const cost = flightPayCost(player);
  let pain = cost / 15;
  const left = player.funds - cost;
  if (left < 180) pain += 50;
  else if (left < 420) pain += 18;
  if (player.personality === "calc") pain += 10;
  if (player.personality === "rush") pain -= 8;
  if (player.stamps.length >= state.stampTarget - 1 && !player.stamps.includes(getNode(destId).continent)) pain -= 12;
  return land - pain;
}

function has(legal, type) {
  return legal.some((action) => action.type === type);
}

function chooseShop(state, player, legal) {
  if (wantsToFinish(state, player)) return legal.find((action) => action.type === "DONE") || legal[0];
  const node = getNode(player.location);
  const checkin = legal.find((action) => action.type === "CHECKIN");
  if (checkin && node.tags.includes("city")) {
    const cost = checkinCost(state, player, node);
    const fresh = !player.stamps.includes(node.continent);
    const taskValue = checkinTaskValue(state, player, node);
    const reserve = player.stamps.length >= state.stampTarget - 1 ? 0 : 160;
    if (fresh && (player.vouchers > 0 || player.funds - cost >= reserve)) return checkin;
    if (taskValue >= 18 && (player.vouchers > 0 || player.funds - cost >= 280)) return checkin;
  }
  const food = legal.find((action) => action.type === "FOOD");
  if (food) {
    const taskValue = foodTaskValue(state, player);
    if (taskValue >= 14) return food;
    if (player.personality === "gourmet" && player.funds >= 520 && player.experiences.length < 2) return food;
  }
  if ((player.personality === "task" || player.personality === "calc") && player.funds >= 900 && player.turnCount >= 4) {
    const swaps = legal.filter((action) => action.type === "SWAP");
    let worst = null;
    for (const action of swaps) {
      const card = player.tasks.find((item) => item.uid === action.uid);
      const snap = taskSnapshot(card, state.peak);
      if ((snap.prog.startsWith("0/") || snap.prog === "尚未出發") && snap.base >= 26) {
        if (!worst || snap.base > worst.base) worst = { action, base: snap.base };
      }
    }
    if (worst) return worst.action;
  }
  return legal.find((action) => action.type === "DONE");
}

function chooseEvent(legal) {
  if (legal.some((action) => action.choice === "pay")) return legal.find((action) => action.choice === "pay");
  if (legal.some((action) => action.choice === "immunity")) return legal.find((action) => action.choice === "immunity");
  if (legal.some((action) => action.choice === "accept")) return legal.find((action) => action.choice === "accept");
  return legal.find((action) => action.choice === "ack") || legal[0];
}

function fallback(legal) {
  return legal.find((action) => !(action.type === "QUIZ" && action.index < 0)) || legal[0];
}

export function chooseAiAction(state) {
  const legal = legalActions(state);
  if (!legal.length) return null;
  const player = current(state);
  if (state.phase === "pass") return legal[0];
  if (state.phase === "quiz") {
    const accuracy = { calc: 0.84, task: 0.78, gourmet: 0.7, rush: 0.66 }[player.personality] || 0.72;
    const boost = state.arrival?.hideIndex == null ? 0 : 0.1;
    const known = state.rng() < accuracy + boost;
    if (known) {
      const right = legal.find((action) => action.index === state.arrival.question.answer);
      if (right) return right;
    }
    const options = legal.filter((action) => action.index >= 0 && action.index !== state.arrival.question.answer);
    const pool = options.length ? options : legal.filter((action) => action.index >= 0);
    return pool[Math.floor(state.rng() * pool.length)];
  }
  if (state.phase === "event") return chooseEvent(legal);
  if (state.phase === "photo") return legal.find((action) => action.accept) || legal[0];
  if (state.phase === "shop") return chooseShop(state, player, legal) || fallback(legal);
  if (state.phase === "flight") {
    let best = null;
    let bestScore = -Infinity;
    for (const action of legal) {
      if (action.type !== "FLY") continue;
      const score = flyScore(state, player, action.destId, action.method);
      if (score > bestScore) {
        bestScore = score;
        best = action;
      }
    }
    return best || legal.find((action) => action.type === "CANCEL") || legal[0];
  }
  if (state.phase === "rolled") {
    const reroll = legal.find((action) => action.type === "REROLL");
    if (reroll) {
      const currentScore = bestLanding(state, player, state.walkSteps);
      let sum = 0;
      for (let roll = 1; roll <= 6; roll += 1) sum += bestLanding(state, player, stepsFor(state, player, roll, 0));
      if (sum / 6 > currentScore + 8) return reroll;
    }
    let best = null;
    let bestScore = -Infinity;
    for (const action of legal) {
      if (action.type !== "TRAVEL") continue;
      const score = destinationScore(state, player, action.destId);
      if (score > bestScore) {
        bestScore = score;
        best = action;
      }
    }
    return best || fallback(legal);
  }
  if (state.phase === "choose") {
    const opening = legal.find((action) => action.type === "CHECKIN_START");
    if (opening) {
      const cost = checkinCost(state, player, getNode(player.location));
      if (player.vouchers > 0 || player.funds - cost >= 300) return opening;
    }
    let walk = expectedWalk(state, player, 0);
    let rollAction = legal.find((action) => action.type === "ROLL" && !action.tailwind) || legal[0];
    if (has(legal, "ROLL") && legal.some((action) => action.type === "ROLL" && action.tailwind)) {
      const boosted = expectedWalk(state, player, 2);
      if (boosted > walk + 4) {
        walk = boosted;
        rollAction = legal.find((action) => action.type === "ROLL" && action.tailwind);
      }
    }
    let bestFly = -Infinity;
    for (const destId of flightNeighbors(player.location)) {
      for (const method of ["ticket", "pay"]) {
        const offered = legalActions({ ...state, phase: "flight" }).some((action) => action.type === "FLY" && action.destId === destId && action.method === method);
        if (!offered) continue;
        bestFly = Math.max(bestFly, flyScore(state, player, destId, method));
      }
    }
    const margin = player.personality === "rush" ? -8 : player.personality === "calc" ? 16 : 5;
    if (has(legal, "OPEN_FLIGHT") && bestFly > walk + margin) return legal.find((action) => action.type === "OPEN_FLIGHT");
    return rollAction;
  }
  return fallback(legal);
}
