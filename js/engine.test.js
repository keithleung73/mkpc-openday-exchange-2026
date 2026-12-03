import assert from "node:assert/strict";
import test from "node:test";
import { chooseAiAction } from "./ai.js";
import { CONTINENT_ORDER, getNode, nodes, shortEdges } from "./data.js";
import {
  checkinCost,
  createGame,
  current,
  dispatch,
  findPath,
  flightNeighbors,
  legalActions,
  liveScore,
  photoPartners,
  reachableExact,
  shortNeighbors,
} from "./engine.js";

function humans(seed = 1) {
  return createGame({
    seed,
    firstPlayer: 0,
    stampTarget: 5,
    players: [
      { name: "甲", isHuman: true, home: "hkg" },
      { name: "乙", isHuman: true, home: "lhr" },
    ],
  });
}

function zeroRng() {
  return () => 0;
}

test("board connects every city and keeps continents linked", () => {
  for (const node of nodes) assert.ok(shortNeighbors(node.id).length >= 0 && (shortNeighbors(node.id).length + flightNeighbors(node.id).length) >= 1);
  const seen = new Set(["hkg"]);
  const queue = ["hkg"];
  while (queue.length) {
    const id = queue.shift();
    for (const next of [...shortNeighbors(id), ...flightNeighbors(id)]) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  assert.equal(seen.size, nodes.length);
  for (const continent of CONTINENT_ORDER) {
    const ids = nodes.filter((node) => node.continent === continent).map((node) => node.id);
    const local = new Set([ids[0]]);
    const pending = [ids[0]];
    while (pending.length) {
      const id = pending.shift();
      for (const next of shortNeighbors(id)) {
        if (getNode(next).continent !== continent || local.has(next)) continue;
        local.add(next);
        pending.push(next);
      }
    }
    assert.equal(local.size, ids.length, continent);
  }
  const bridges = new Set(shortEdges.filter(([a, b]) => getNode(a).continent !== getNode(b).continent).map(([a, b]) => [a, b].sort().join("|")));
  assert.deepEqual([...bridges].sort(), ["bcn|rak", "bog|mex"]);
});

test("exact walks match a real path", () => {
  for (const node of nodes) {
    for (let steps = 1; steps <= 4; steps += 1) {
      const reach = reachableExact(node.id, steps);
      for (const dest of reach) assert.ok(findPath(node.id, dest, steps), `${node.id} -> ${dest} in ${steps}`);
      if (steps === 2 && node.id === "nbo") assert.equal(reach.has("cpt"), false);
      if (steps === 1 && node.id === "nbo") assert.equal(reach.has("cpt"), true);
    }
  }
});

test("new game deals the opening kit", () => {
  const state = humans();
  assert.equal(state.phase, "pass");
  for (const player of state.players) {
    assert.equal(player.funds, 1000);
    assert.equal(player.tickets, 1);
    assert.equal(player.tasks.length, 3);
    assert.equal(player.location, player.home);
    assert.equal(liveScore(player), 5);
  }
});

test("opening stamp stays on the first turn", () => {
  const state = humans();
  dispatch(state, { type: "ACK_PASS" });
  const before = current(state).funds;
  const result = dispatch(state, { type: "CHECKIN_START" });
  assert.equal(result.ok, true);
  assert.equal(state.phase, "choose");
  assert.deepEqual(current(state).stamps, ["asia"]);
  assert.equal(current(state).funds, before - 200);
  assert.equal(dispatch(state, { type: "CHECKIN_START" }).ok, false);
});

test("short travel, peak prices, and unpaid flight gates", () => {
  const state = humans();
  dispatch(state, { type: "ACK_PASS" });
  state.rng = zeroRng();
  assert.equal(dispatch(state, { type: "ROLL", tailwind: false }).ok, true);
  assert.equal(state.walkSteps, 1);
  assert.equal(dispatch(state, { type: "TRAVEL", destId: "tyo" }).ok, false);
  state.eventDeck = ["pickpocket"];
  current(state).funds = 50;
  assert.equal(dispatch(state, { type: "TRAVEL", destId: "tpe" }).ok, true);
  assert.equal(state.phase, "event");
  assert.equal(state.arrival.event.id, "pickpocket");
  dispatch(state, { type: "EVENT", choice: "ack" });
  assert.equal(state.players[0].funds, 0);
  assert.equal(checkinCost(state, state.players[0], getNode("hkg")), 200);
  state.peak = "asia";
  assert.equal(checkinCost(state, state.players[0], getNode("hkg")), 400);
  state.players[0].experiences.push({ uid: 99, kind: "discount" });
  assert.equal(checkinCost(state, state.players[0], getNode("hkg")), 300);
  state.players[0].vouchers = 1;
  assert.equal(checkinCost(state, state.players[0], getNode("hkg")), 0);
});

test("quiz pays 300 and a flight completes a task without shrinking the hand", () => {
  const state = humans(4);
  state.phase = "choose";
  state.players[0].location = "tyo";
  state.players[0].tasks = [
    { uid: 1, templateId: "quiz-2", progress: blank() },
    { uid: 2, templateId: "fly-1", progress: blank() },
    { uid: 3, templateId: "eu2", progress: blank() },
  ];
  state.rng = zeroRng();
  dispatch(state, { type: "ROLL", tailwind: false });
  dispatch(state, { type: "TRAVEL", destId: "sel" });
  assert.equal(state.phase, "quiz");
  const answer = state.arrival.question.answer;
  const funds = state.players[0].funds;
  dispatch(state, { type: "QUIZ", index: answer });
  assert.equal(state.players[0].funds, funds + 300);
  assert.equal(state.players[0].tasks.find((card) => card.templateId === "quiz-2").progress.quizzes, 1);

  const again = humans(5);
  again.phase = "choose";
  again.players[0].tasks = [
    { uid: 11, templateId: "fly-1", progress: blank() },
    { uid: 12, templateId: "eu2", progress: blank() },
    { uid: 13, templateId: "quiz-2", progress: blank() },
  ];
  dispatch(again, { type: "OPEN_FLIGHT" });
  const flown = dispatch(again, { type: "FLY", destId: "lhr", method: "ticket" });
  assert.equal(flown.ok, true);
  assert.equal(again.players[0].location, "lhr");
  assert.equal(again.players[0].tickets, 0);
  assert.equal(again.players[0].tasks.length, 3);
  assert.equal(again.players[0].completed.some((item) => item.title === "首次跨洲"), true);
  assert.equal(again.players[0].taskPoints, 15);
  assert.equal(dispatch(again, { type: "OPEN_FLIGHT" }).ok, false);
});

test("finale waits until the rest of the round has moved", () => {
  const state = humans(9);
  dispatch(state, { type: "ACK_PASS" });
  const leader = state.players[0];
  leader.stamps = ["asia", "europe", "namerica", "samerica", "africa"];
  leader.location = leader.home;
  state.phase = "shop";
  state.arrival = { didCheckin: false, didFood: false, didSwap: false };
  dispatch(state, { type: "DONE" });
  assert.equal(state.ending, true);
  assert.equal(state.phase, "pass");
  assert.notEqual(state.phase, "gameover");
  dispatch(state, { type: "ACK_PASS" });
  state.phase = "shop";
  state.arrival = { didCheckin: false, didFood: false, didSwap: false };
  dispatch(state, { type: "DONE" });
  assert.equal(state.phase, "gameover");
  assert.equal(state.endedReason, "stamps");
  assert.equal(liveScore(leader), 50 + leader.taskPoints + Math.floor(leader.funds / 200));
});

test("a shared city offers one photo bonus", () => {
  const state = humans(3);
  dispatch(state, { type: "ACK_PASS" });
  state.players[1].location = state.players[0].location;
  const funds = state.players.map((player) => player.funds);
  state.phase = "shop";
  state.arrival = { didCheckin: false, didFood: false, didSwap: false };
  dispatch(state, { type: "DONE" });
  assert.equal(state.phase, "photo");
  assert.equal(photoPartners(state).length, 1);
  dispatch(state, { type: "PHOTO", accept: true });
  assert.equal(state.players[0].funds, funds[0] + 100);
  assert.equal(state.players[1].funds, funds[1] + 100);
});

test("computer opponents finish a full match", () => {
  const summaries = [];
  for (const seed of [1, 2, 3, 7, 11, 18, 24, 42]) {
    const state = createGame({
      seed,
      firstPlayer: 0,
      stampTarget: 5,
      players: [
        { name: "阿航", isHuman: false, personality: "rush", home: "hkg" },
        { name: "林計", isHuman: false, personality: "calc", home: "lhr" },
      ],
    });
    let steps = 0;
    while (state.phase !== "gameover" && steps < 2500) {
      const action = chooseAiAction(state);
      const result = dispatch(state, action);
      assert.equal(result.ok, true, `${seed} ${state.phase} ${JSON.stringify(action)} ${result.error}`);
      steps += 1;
    }
    assert.equal(state.phase, "gameover");
    assert.ok(state.round <= 30);
    summaries.push({ seed, round: state.round, reason: state.endedReason, steps });
  }
  assert.equal(summaries.filter((item) => item.reason === "stamps").length, summaries.length);
  const average = summaries.reduce((sum, item) => sum + item.round, 0) / summaries.length;
  assert.ok(average <= 22, `average round ${average}`);
});

function blank() {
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
