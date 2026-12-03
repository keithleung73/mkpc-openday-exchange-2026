/* 環球旅遊電子桌遊：純邏輯，唔依賴 DOM，方便自測。 */
(function (root) {
  "use strict";

  function getBoard() {
    var board = root.MKPC_BOARD;
    if (!board) throw new Error("MKPC_BOARD missing");
    return board;
  }

  function nodeById(id) {
    var nodes = getBoard().nodes;
    var i;
    for (i = 0; i < nodes.length; i++) if (nodes[i].id === id) return nodes[i];
    return null;
  }

  function missionById(id) {
    var list = getBoard().missions;
    var i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function expById(id) {
    var list = getBoard().experiences;
    var i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function eventById(id) {
    var list = getBoard().events;
    var i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function quizById(id) {
    var list = getBoard().quizzes;
    var i;
    for (i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function regionById(id) {
    return getBoard().regions[id] || null;
  }

  function requiredRegionIds() {
    var regions = getBoard().regions;
    var ids = [];
    var k;
    for (k in regions) if (regions[k].required) ids.push(k);
    return ids;
  }

  function buildAdj(edges) {
    var map = {};
    var i, a, b;
    function add(from, to) {
      if (!map[from]) map[from] = [];
      if (map[from].indexOf(to) < 0) map[from].push(to);
    }
    for (i = 0; i < edges.length; i++) {
      a = edges[i][0];
      b = edges[i][1];
      add(a, b);
      add(b, a);
    }
    return map;
  }

  var landAdj = null;
  var airAdj = null;

  function ensureAdj() {
    if (!landAdj) {
      landAdj = buildAdj(getBoard().landEdges);
      airAdj = buildAdj(getBoard().airEdges);
    }
  }

  function landNeighbors(id) {
    ensureAdj();
    return (landAdj[id] || []).slice();
  }

  function airNeighbors(id) {
    ensureAdj();
    return (airAdj[id] || []).slice();
  }

  function shuffle(arr, rng) {
    var a = arr.slice();
    var i, j, t;
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(rng() * (i + 1));
      t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function defaultRng() {
    return Math.random();
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function playerName(i) {
    return i === 0 ? "旅客 A" : "旅客 B";
  }

  function emptyPlayer(i) {
    var C = getBoard().constants;
    return {
      id: i,
      name: playerName(i),
      node: "hongkong",
      fund: C.START_FUND,
      tickets: C.START_TICKETS,
      stamps: {},
      checkedIn: {},
      visited: { hongkong: true },
      missions: [],
      completedMissions: [],
      experience: [],
      delayed: false,
      foodStreak: 0,
      foodStreakDone: false,
      lastTurnFood: false,
      usedFlight: false,
      expEver: 0,
      photos: {},
      turnsTaken: 0
    };
  }

  function drawFrom(deck, discard, rng) {
    if (!deck.length) {
      if (!discard.length) return null;
      var recycled = shuffle(discard, rng);
      deck.push.apply(deck, recycled);
      discard.length = 0;
    }
    return deck.length ? deck.pop() : null;
  }

  function dealMissions(game, player, count) {
    var i, id;
    for (i = 0; i < count; i++) {
      id = drawFrom(game.missionDeck, game.missionDiscard, game.rng);
      if (id) player.missions.push(id);
    }
  }

  function apiFor(game) {
    return {
      visited: function (p, id) {
        return !!p.visited[id];
      },
      checkedIn: function (p, id) {
        return !!p.checkedIn[id];
      },
      checkedInCount: function (p) {
        var n = 0, k;
        for (k in p.checkedIn) if (p.checkedIn[k]) n++;
        return n;
      },
      countVisited: function (p, ids) {
        var n = 0, i;
        for (i = 0; i < ids.length; i++) if (p.visited[ids[i]]) n++;
        return n;
      },
      requiredRegionsVisited: function (p) {
        var set = {};
        var k, node, region;
        for (k in p.visited) {
          if (!p.visited[k]) continue;
          node = nodeById(k);
          if (!node || !node.region) continue;
          region = regionById(node.region);
          if (region && region.required) set[node.region] = true;
        }
        var n = 0;
        for (k in set) n++;
        return n;
      },
      hasExp: function (p, type) {
        var i;
        for (i = 0; i < p.experience.length; i++) if (p.experience[i] === type) return true;
        return false;
      },
      spendExp: function (p, type) {
        var i = p.experience.indexOf(type);
        if (i >= 0) p.experience.splice(i, 1);
      },
      grantExp: function (p, type) {
        p.experience.push(type);
        p.expEver += 1;
      },
      swapMission: function (p, index, cost) {
        swapMissionInternal(game, p, index, cost);
      }
    };
  }

  function swapMissionInternal(game, player, index, cost) {
    if (index < 0 || index >= player.missions.length) return { ok: false, reason: "沒有呢張任務卡。" };
    if (cost > 0 && player.fund < cost) return { ok: false, reason: "旅遊基金不足。" };
    if (cost > 0) player.fund -= cost;
    var oldId = player.missions[index];
    game.missionDiscard.push(oldId);
    var nid = drawFrom(game.missionDeck, game.missionDiscard, game.rng);
    if (nid) player.missions[index] = nid;
    else player.missions.splice(index, 1);
    return { ok: true, newId: player.missions[index] || null };
  }

  function checkMissions(game) {
    var player = currentPlayer(game);
    var api = apiFor(game);
    var completed = [];
    var i, mission, pts, peakBonus, keep;
    keep = [];
    for (i = 0; i < player.missions.length; i++) {
      mission = missionById(player.missions[i]);
      if (!mission) continue;
      if (mission.check(player, api)) {
        pts = mission.points;
        peakBonus = 0;
        if (game.peakRegion && mission.regions && mission.regions.indexOf(game.peakRegion) >= 0) {
          peakBonus = getBoard().constants.PEAK_MISSION_BONUS;
        }
        player.completedMissions.push({
          id: mission.id,
          points: pts,
          peakBonus: peakBonus
        });
        game.missionDiscard.push(mission.id);
        completed.push({ id: mission.id, title: mission.title, points: pts + peakBonus, peakBonus: peakBonus });
      } else {
        keep.push(mission.id);
      }
    }
    player.missions = keep;
    if (completed.length) dealMissions(game, player, getBoard().constants.HAND_SIZE - player.missions.length);
    return completed;
  }

  function currentPlayer(game) {
    return game.players[game.current];
  }

  function stampCountRequired(player) {
    var ids = requiredRegionIds();
    var n = 0, i;
    for (i = 0; i < ids.length; i++) if (player.stamps[ids[i]]) n++;
    return n;
  }

  function checkinCost(game, node) {
    var C = getBoard().constants;
    var cost = C.CHECKIN_COST;
    if (node.region && game.peakRegion === node.region) cost *= 2;
    return cost;
  }

  function canFly(game) {
    var p = currentPlayer(game);
    var node = nodeById(p.node);
    if (!node || !node.airport) return false;
    if (airNeighbors(p.node).length === 0) return false;
    var C = getBoard().constants;
    return p.tickets > 0 || p.fund >= C.FLIGHT_COST;
  }

  function canEmergencyReturn(game) {
    var p = currentPlayer(game);
    var node = nodeById(p.node);
    if (!node || !node.airport) return false;
    if (p.node === "hongkong") return false;
    if (airNeighbors(p.node).indexOf("hongkong") < 0) {
      /* 例如名古屋—首爾後再去唔到香港：只要冇錢飛，都允許緊急回港 */
      if (canFly(game)) return false;
      return landNeighbors(p.node).length === 0 || !canFly(game);
    }
    return !canFly(game);
  }

  function canLandMove(game) {
    var p = currentPlayer(game);
    return landNeighbors(p.node).length > 0;
  }

  function arrivalQueue(game, nodeId, fromPhotoCheck) {
    var node = nodeById(nodeId);
    var q = [];
    if (!node) return q;
    if (node.type === "city") q.push({ type: "city", nodeId: nodeId });
    if (node.type === "food") q.push({ type: "food", nodeId: nodeId });
    if (node.type === "quiz") q.push({ type: "quiz", nodeId: nodeId });
    if (node.type === "event") q.push({ type: "event", nodeId: nodeId });
    if (node.type === "airport" || node.type === "transit" || node.airport) {
      q.push({ type: "airport", nodeId: nodeId });
    }
    if (!fromPhotoCheck && game.playerCount === 2) {
      var other = game.players[1 - game.current];
      if (other && other.node === nodeId && node.type === "city" && !currentPlayer(game).photos[nodeId]) {
        q.push({ type: "photo", nodeId: nodeId });
      }
    }
    return q;
  }

  function startArrival(game, nodeId) {
    var p = currentPlayer(game);
    p.visited[nodeId] = true;
    var node = nodeById(nodeId);
    if (node && node.type === "food") {
      if (p.lastTurnFood) p.foodStreakDone = true;
      p.foodStreak += 1;
      p.lastTurnFood = true;
    } else {
      p.lastTurnFood = false;
    }
    game.queue = arrivalQueue(game, nodeId);
    var missions = checkMissions(game);
    return nextQueue(game, missions);
  }

  function nextQueue(game, alreadyMissions) {
    var missions = alreadyMissions || checkMissions(game);
    if (game.queue && game.queue.length) {
      game.pending = game.queue.shift();
      if (game.pending.type === "quiz") prepareQuiz(game);
      if (game.pending.type === "event") prepareEvent(game);
      game.phase = "event";
      return { phase: "event", pending: game.pending, missions: missions };
    }
    game.pending = null;
    return endTurn(game, missions);
  }

  function prepareQuiz(game) {
    var id = drawFrom(game.quizDeck, game.quizDiscard, game.rng);
    if (!id) {
      game.quizDeck = shuffle(getBoard().quizzes.map(function (q) { return q.id; }), game.rng);
      id = game.quizDeck.pop();
    }
    var quiz = quizById(id);
    var options = quiz ? shuffle(quiz.options, game.rng) : [];
    game.pending.quizId = id;
    game.pending.options = options;
  }

  function prepareEvent(game) {
    var id = drawFrom(game.eventDeck, game.eventDiscard, game.rng);
    if (!id) {
      game.eventDeck = shuffle(getBoard().events.map(function (e) { return e.id; }), game.rng);
      id = game.eventDeck.pop();
    }
    game.pending.eventId = id;
    game.eventDiscard.push(id);
  }

  function finishIfNeeded(game) {
    var C = getBoard().constants;
    var p = currentPlayer(game);
    if (stampCountRequired(p) >= 3 && p.node === "hongkong") {
      game.over = true;
      game.endReason = "return";
      return true;
    }
    var i, allDone = true;
    for (i = 0; i < game.players.length; i++) {
      if (game.players[i].turnsTaken < C.MAX_ROUNDS) allDone = false;
    }
    if (allDone) {
      game.over = true;
      game.endReason = "rounds";
      return true;
    }
    return false;
  }

  function maybePeak(game) {
    var C = getBoard().constants;
    var minTurns = C.MAX_ROUNDS;
    var i;
    for (i = 0; i < game.players.length; i++) {
      if (game.players[i].turnsTaken < minTurns) minTurns = game.players[i].turnsTaken;
    }
    if (minTurns > 0 && minTurns % C.PEAK_EVERY === 0 && game.lastPeakAt !== minTurns) {
      var ids = [];
      var k, regions = getBoard().regions;
      for (k in regions) ids.push(k);
      var pick = ids[Math.floor(game.rng() * ids.length)];
      game.peakRegion = pick;
      game.lastPeakAt = minTurns;
      game.peakJustSet = pick;
    }
  }

  function endTurn(game, missions) {
    var p = currentPlayer(game);
    p.turnsTaken += 1;
    var peakBefore = game.peakRegion;
    maybePeak(game);
    finishIfNeeded(game);
    var ended = game.over;
    var peakJustSet = game.peakJustSet || null;
    game.peakJustSet = null;
    if (!ended) {
      if (game.playerCount === 2) game.current = 1 - game.current;
      game.phase = "turn-start";
      var np = currentPlayer(game);
      if (np.delayed) game.phase = "delay";
    } else {
      game.phase = "gameover";
    }
    return {
      phase: game.phase,
      missions: missions || [],
      ended: ended,
      endReason: game.endReason,
      peakJustSet: peakJustSet,
      peakBefore: peakBefore
    };
  }

  function createGame(opts) {
    opts = opts || {};
    var board = getBoard();
    var rng = opts.rng || defaultRng;
    var count = opts.playerCount === 2 ? 2 : 1;
    landAdj = null;
    airAdj = null;
    ensureAdj();
    var game = {
      version: 2,
      playerCount: count,
      players: [],
      current: 0,
      peakRegion: null,
      lastPeakAt: 0,
      peakJustSet: null,
      missionDeck: [],
      missionDiscard: [],
      eventDeck: [],
      eventDiscard: [],
      quizDeck: [],
      quizDiscard: [],
      phase: "turn-start",
      pending: null,
      queue: [],
      walk: null,
      over: false,
      endReason: null,
      rng: rng
    };
    var i;
    for (i = 0; i < count; i++) game.players.push(emptyPlayer(i));
    game.missionDeck = shuffle(board.missions.map(function (m) { return m.id; }), rng);
    game.eventDeck = shuffle(board.events.map(function (e) { return e.id; }), rng);
    game.quizDeck = shuffle(board.quizzes.map(function (q) { return q.id; }), rng);
    for (i = 0; i < count; i++) dealMissions(game, game.players[i], board.constants.HAND_SIZE);
    return game;
  }

  function serialize(game) {
    var copy = clone(game);
    delete copy.rng;
    return copy;
  }

  function attachRng(game, rng) {
    game.rng = rng || defaultRng;
    return game;
  }

  function beginLandMove(game, useStepCard) {
    if (game.over) return { ok: false, reason: "遊戲已結束。" };
    if (game.phase !== "turn-start") return { ok: false, reason: "而家唔係選擇移動嘅時候。" };
    if (!canLandMove(game)) return { ok: false, reason: "呢度冇陸路／短途可以行，請改用長途航班。" };
    var p = currentPlayer(game);
    var usedCard = false;
    if (useStepCard && p.experience.indexOf("step2") >= 0) {
      p.experience.splice(p.experience.indexOf("step2"), 1);
      usedCard = true;
    }
    var dice = 1 + Math.floor(game.rng() * 6);
    var steps = dice + (usedCard ? 2 : 0);
    game.phase = "walking";
    game.walk = { dice: dice, steps: steps, stepsLeft: steps, usedCard: usedCard, path: [p.node] };
    return { ok: true, dice: dice, steps: steps, usedCard: usedCard, neighbors: landNeighbors(p.node) };
  }

  function takeLandStep(game, nodeId) {
    if (game.phase !== "walking" || !game.walk) return { ok: false, reason: "而家唔係步行移動。" };
    var p = currentPlayer(game);
    var neigh = landNeighbors(p.node);
    if (neigh.indexOf(nodeId) < 0) return { ok: false, reason: "呢度行唔到。" };
    p.node = nodeId;
    game.walk.path.push(nodeId);
    game.walk.stepsLeft -= 1;
    if (game.walk.stepsLeft > 0) {
      return { ok: true, arrived: false, stepsLeft: game.walk.stepsLeft, neighbors: landNeighbors(p.node), nodeId: nodeId };
    }
    game.walk = null;
    var result = startArrival(game, nodeId);
    result.ok = true;
    result.arrived = true;
    result.nodeId = nodeId;
    return result;
  }

  function emergencyReturn(game) {
    if (game.over) return { ok: false, reason: "遊戲已結束。" };
    if (game.phase !== "turn-start") return { ok: false, reason: "而家唔係選擇移動嘅時候。" };
    if (!canEmergencyReturn(game)) return { ok: false, reason: "而家唔需要緊急回港。" };
    var p = currentPlayer(game);
    p.node = "hongkong";
    p.usedFlight = true;
    var result = startArrival(game, "hongkong");
    result.ok = true;
    result.arrived = true;
    result.nodeId = "hongkong";
    result.emergency = true;
    return result;
  }

  function beginFlight(game, destId, payWith) {
    if (game.over) return { ok: false, reason: "遊戲已結束。" };
    if (game.phase !== "turn-start") return { ok: false, reason: "而家唔係選擇移動嘅時候。" };
    var p = currentPlayer(game);
    var here = nodeById(p.node);
    if (!here || !here.airport) return { ok: false, reason: "要身處國際機場格先可以坐長途航班。" };
    var dests = airNeighbors(p.node);
    if (dests.indexOf(destId) < 0) return { ok: false, reason: "呢條長途航線未開通。" };
    var C = getBoard().constants;
    if (payWith === "ticket") {
      if (p.tickets < 1) return { ok: false, reason: "冇機票卡。" };
      p.tickets -= 1;
    } else {
      if (p.fund < C.FLIGHT_COST) return { ok: false, reason: "旅遊基金不足。" };
      p.fund -= C.FLIGHT_COST;
    }
    p.node = destId;
    p.usedFlight = true;
    game.phase = "flying";
    var result = startArrival(game, destId);
    result.ok = true;
    result.arrived = true;
    result.nodeId = destId;
    result.paid = payWith === "ticket" ? "ticket" : "fund";
    return result;
  }

  function resolveCity(game, doCheckin) {
    if (game.phase !== "event" || !game.pending || game.pending.type !== "city") {
      return { ok: false, reason: "而家唔係城市打卡。" };
    }
    var p = currentPlayer(game);
    var node = nodeById(game.pending.nodeId);
    var stamped = false;
    var cost = 0;
    var already = !!(node && p.checkedIn[node.id]);
    if (doCheckin && node && node.region) {
      cost = checkinCost(game, node);
      if (p.fund < cost) return { ok: false, reason: "旅遊基金不足，可以選擇只係停靠。" };
      p.fund -= cost;
      p.checkedIn[node.id] = true;
      if (!p.stamps[node.region]) {
        p.stamps[node.region] = true;
        stamped = true;
      }
    }
    var missions = checkMissions(game);
    var done = nextQueue(game, missions);
    done.ok = true;
    done.stamped = stamped;
    done.cost = doCheckin ? cost : 0;
    done.already = already;
    done.region = node ? node.region : null;
    return done;
  }

  function resolveFood(game, buy) {
    if (game.phase !== "event" || !game.pending || game.pending.type !== "food") {
      return { ok: false, reason: "而家唔係美食體驗。" };
    }
    var p = currentPlayer(game);
    var C = getBoard().constants;
    var got = null;
    if (buy) {
      if (p.fund < C.FOOD_COST) return { ok: false, reason: "旅遊基金不足，可以放棄體驗。" };
      p.fund -= C.FOOD_COST;
      var types = getBoard().experiences.map(function (e) { return e.id; });
      got = types[Math.floor(game.rng() * types.length)];
      p.experience.push(got);
      p.expEver += 1;
    }
    var missions = checkMissions(game);
    var done = nextQueue(game, missions);
    done.ok = true;
    done.got = got;
    return done;
  }

  function resolveQuiz(game, choice, timedOut) {
    if (game.phase !== "event" || !game.pending || game.pending.type !== "quiz") {
      return { ok: false, reason: "而家唔係文化問答。" };
    }
    var quiz = quizById(game.pending.quizId);
    var correct = false;
    var C = getBoard().constants;
    if (!timedOut && quiz && choice === quiz.answer) {
      correct = true;
      currentPlayer(game).fund += C.QUIZ_REWARD;
    }
    if (quiz) game.quizDiscard.push(quiz.id);
    var missions = checkMissions(game);
    var done = nextQueue(game, missions);
    done.ok = true;
    done.correct = correct;
    done.answer = quiz ? quiz.answer : "";
    done.hint = quiz ? quiz.hint : "";
    done.reward = correct ? C.QUIZ_REWARD : 0;
    return done;
  }

  function resolveEvent(game, choice) {
    if (game.phase !== "event" || !game.pending || game.pending.type !== "event") {
      return { ok: false, reason: "而家唔係突發事件。" };
    }
    var ev = eventById(game.pending.eventId);
    var p = currentPlayer(game);
    var api = apiFor(game);
    var applied = {};
    if (ev) {
      if (ev.choice) applied = ev.applyChoice(p, choice, api) || {};
      else applied = ev.apply(p, api) || {};
    }
    var missions = checkMissions(game);
    var done = nextQueue(game, missions);
    done.ok = true;
    done.applied = applied;
    done.eventId = ev ? ev.id : null;
    return done;
  }

  function resolveAirport(game, action) {
    if (game.phase !== "event" || !game.pending || game.pending.type !== "airport") {
      return { ok: false, reason: "而家唔係機場事件。" };
    }
    var p = currentPlayer(game);
    var C = getBoard().constants;
    var swapped = null;
    if (action && action.swap != null) {
      var res = swapMissionInternal(game, p, action.swap, C.SWAP_COST);
      if (!res.ok) return res;
      swapped = res.newId;
    }
    var missions = checkMissions(game);
    var done = nextQueue(game, missions);
    done.ok = true;
    done.swapped = swapped;
    return done;
  }

  function resolvePhoto(game, accept) {
    if (game.phase !== "event" || !game.pending || game.pending.type !== "photo") {
      return { ok: false, reason: "而家唔係合照。" };
    }
    var C = getBoard().constants;
    var a = currentPlayer(game);
    var b = game.players[1 - game.current];
    var nodeId = game.pending.nodeId;
    if (accept && b && !a.photos[nodeId]) {
      a.fund += C.PHOTO_BONUS;
      b.fund += C.PHOTO_BONUS;
      a.photos[nodeId] = true;
      b.photos[nodeId] = true;
    } else if (!accept) {
      a.photos[nodeId] = true;
      if (b) b.photos[nodeId] = true;
    }
    var missions = checkMissions(game);
    var done = nextQueue(game, missions);
    done.ok = true;
    done.accepted = !!accept;
    return done;
  }

  function resolveDelay(game, action) {
    if (game.phase !== "delay") return { ok: false, reason: "而家唔係處理延誤。" };
    var p = currentPlayer(game);
    var C = getBoard().constants;
    if (action === "card") {
      var idx = p.experience.indexOf("nodelay");
      if (idx < 0) return { ok: false, reason: "冇準時卡。" };
      p.experience.splice(idx, 1);
      p.delayed = false;
      game.phase = "turn-start";
      return { ok: true, phase: "turn-start", skipped: false, used: "card" };
    }
    if (action === "pay") {
      if (p.fund < C.DELAY_COST) return { ok: false, reason: "旅遊基金不足，要停一回合。" };
      p.fund -= C.DELAY_COST;
      p.delayed = false;
      game.phase = "turn-start";
      return { ok: true, phase: "turn-start", skipped: false, used: "pay" };
    }
    p.delayed = false;
    p.lastTurnFood = false;
    return endTurn(game, []);
  }

  function scorePlayer(player) {
    var C = getBoard().constants;
    var stampPts = 0;
    var k;
    for (k in player.stamps) if (player.stamps[k]) stampPts += C.STAMP_POINTS;
    var missionPts = 0;
    var i, cm;
    for (i = 0; i < player.completedMissions.length; i++) {
      cm = player.completedMissions[i];
      missionPts += (cm.points || 0) + (cm.peakBonus || 0);
    }
    var fundPts = Math.floor(player.fund / C.FUND_PER_POINT);
    var total = stampPts + missionPts + fundPts;
    var ratings = getBoard().ratings;
    var rating = ratings[0];
    for (i = 0; i < ratings.length; i++) {
      if (total >= ratings[i].min) rating = ratings[i];
    }
    return {
      stamps: stampPts,
      stampCount: stampPts / C.STAMP_POINTS,
      missions: missionPts,
      missionCount: player.completedMissions.length,
      fund: fundPts,
      fundLeft: player.fund,
      total: total,
      rating: rating
    };
  }

  function scoreboard(game) {
    var list = game.players.map(function (p) {
      var s = scorePlayer(p);
      s.id = p.id;
      s.name = p.name;
      return s;
    });
    var winner = null;
    var tie = false;
    if (list.length === 2) {
      if (list[0].total > list[1].total) winner = 0;
      else if (list[1].total > list[0].total) winner = 1;
      else tie = true;
    }
    return { players: list, winner: winner, tie: tie, reason: game.endReason };
  }

  function publicView(game) {
    var C = getBoard().constants;
    var p = currentPlayer(game);
    var node = nodeById(p.node);
    return {
      playerCount: game.playerCount,
      current: game.current,
      phase: game.phase,
      over: game.over,
      endReason: game.endReason,
      peakRegion: game.peakRegion,
      peakName: game.peakRegion ? getBoard().regions[game.peakRegion].name : null,
      round: Math.min(C.MAX_ROUNDS, Math.max(1, (p.turnsTaken || 0) + (game.over ? 0 : 1))),
      maxRounds: C.MAX_ROUNDS,
      node: node,
      canFly: game.phase === "turn-start" && canFly(game),
      canLandMove: game.phase === "turn-start" && canLandMove(game),
      canEmergencyReturn: game.phase === "turn-start" && canEmergencyReturn(game),
      airDests: node && node.airport ? airNeighbors(p.node) : [],
      landNeighbors: landNeighbors(p.node),
      walk: game.walk,
      pending: game.pending,
      players: game.players,
      scores: game.over ? scoreboard(game) : null
    };
  }

  root.MKPC_ENGINE = {
    createGame: createGame,
    serialize: serialize,
    attachRng: attachRng,
    nodeById: nodeById,
    missionById: missionById,
    expById: expById,
    eventById: eventById,
    quizById: quizById,
    regionById: regionById,
    requiredRegionIds: requiredRegionIds,
    landNeighbors: landNeighbors,
    airNeighbors: airNeighbors,
    currentPlayer: currentPlayer,
    checkinCost: checkinCost,
    stampCountRequired: stampCountRequired,
    canFly: canFly,
    canLandMove: canLandMove,
    canEmergencyReturn: canEmergencyReturn,
    beginLandMove: beginLandMove,
    takeLandStep: takeLandStep,
    beginFlight: beginFlight,
    emergencyReturn: emergencyReturn,
    resolveCity: resolveCity,
    resolveFood: resolveFood,
    resolveQuiz: resolveQuiz,
    resolveEvent: resolveEvent,
    resolveAirport: resolveAirport,
    resolvePhoto: resolvePhoto,
    resolveDelay: resolveDelay,
    checkMissions: checkMissions,
    scorePlayer: scorePlayer,
    scoreboard: scoreboard,
    publicView: publicView,
    swapMission: function (game, index, cost) {
      return swapMissionInternal(game, currentPlayer(game), index, cost);
    }
  };
})(typeof window !== "undefined" ? window : global);
