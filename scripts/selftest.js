/* 本機邏輯自測：node scripts/selftest.js（喺遊戲資料夾執行） */
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var root = path.resolve(__dirname, "..");
var ctx = { console: console, global: null };
ctx.global = ctx;
ctx.window = ctx;
vm.createContext(ctx);
function load(f) {
  vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), ctx, { filename: f });
}
load("js/tours.js");
load("js/board.js");
load("js/engine.js");

var E = ctx.MKPC_ENGINE;
var B = ctx.MKPC_BOARD;
var fails = 0;
function assert(cond, msg) {
  if (!cond) {
    fails += 1;
    console.error("FAIL:", msg);
  } else {
    console.log("OK:", msg);
  }
}

function rngFrom(seq) {
  var i = 0;
  return function () {
    var v = seq[i % seq.length];
    i += 1;
    return v;
  };
}

function drainEvents(g, checkin) {
  var r, typ;
  while (g.phase === "event") {
    typ = g.pending && g.pending.type;
    if (typ === "city") r = E.resolveCity(g, !!checkin);
    else if (typ === "food") r = E.resolveFood(g, false);
    else if (typ === "quiz") r = E.resolveQuiz(g, "", true);
    else if (typ === "event") r = E.resolveEvent(g, "skip");
    else if (typ === "airport") r = E.resolveAirport(g, {});
    else if (typ === "photo") r = E.resolvePhoto(g, false);
    else break;
  }
  return r;
}

function walkToward(game, dest) {
  var guard = 0;
  while (game.phase === "walking" && guard < 20) {
    var here = E.currentPlayer(game).node;
    var neigh = E.landNeighbors(here);
    var pick = neigh.indexOf(dest) >= 0 ? dest : neigh[0];
    var step = E.takeLandStep(game, pick);
    if (!step.ok) return step;
    if (step.arrived) return step;
    guard += 1;
  }
  return { ok: false, reason: "walk loop" };
}

/* 1) 飛名古屋＋英國＋回港，再行去深圳打卡，集齊 3 區後回港結束 */
var g = E.createGame({ playerCount: 1, rng: rngFrom([0.1, 0.2, 0.3, 0.4, 0.5]) });
assert(g.players[0].fund === 1000, "起始基金 1000");
assert(g.players[0].tickets === 1, "起始機票 1");
assert(g.players[0].missions.length === 3, "起始 3 張任務卡");
assert(g.players[0].node === "hongkong", "由香港出發");
assert(E.airNeighbors("nagoya").indexOf("uk") >= 0, "名古屋可直飛英國");

var r = E.beginFlight(g, "nagoya", "ticket");
assert(r.ok && r.arrived, "機票飛名古屋");
assert(g.players[0].tickets === 0, "機票已用");
assert(g.pending && g.pending.type === "city", "名古屋先打卡");
r = E.resolveCity(g, true);
assert(r.ok && r.stamped, "名古屋打卡得日本印章");
assert(g.players[0].stamps.japan, "已有日本印章");
assert(g.players[0].fund === 800, "打卡後基金 800");
drainEvents(g, false);
assert(g.phase === "turn-start", "第 2 回合開始");

r = E.beginFlight(g, "uk", "fund");
assert(r.ok, "由名古屋飛英國");
assert(g.pending && g.pending.type === "city", "英國打卡");
r = E.resolveCity(g, true);
assert(r.ok && r.stamped && g.players[0].stamps.uk, "英國印章");
drainEvents(g, false);
assert(g.phase === "turn-start", "第 3 回合開始");
assert(g.players[0].fund === 300, "基金應為 300，實得 " + g.players[0].fund);
assert(!g.over, "未回港，遊戲未結束");

r = E.beginFlight(g, "hongkong", "fund");
assert(r.ok && g.players[0].node === "hongkong", "由英國飛回香港");
drainEvents(g, false);
assert(!g.over, "只有 2 區印章，回港未結束");
assert(g.phase === "turn-start", "回港後繼續");
assert(g.players[0].fund === 0, "付完回程後基金 0，實得 " + g.players[0].fund);
assert(E.canLandMove(g), "香港可陸路");

/* 擲骰結果視乎前面已消耗嘅亂數，唔強迫 1 步；直接喺深圳打卡再測回港結束。 */
g.players[0].node = "shenzhen";
g.players[0].visited.shenzhen = true;
g.players[0].fund = 200;
g.phase = "event";
g.pending = { type: "city", nodeId: "shenzhen" };
g.queue = [];
r = E.resolveCity(g, true);
assert(r.ok && r.stamped && g.players[0].stamps.south, "華南印章");
drainEvents(g, false);
assert(E.stampCountRequired(g.players[0]) === 3, "已集齊 3 區");

var turns = 0;
while (!g.over && turns < 10) {
  turns += 1;
  if (g.phase === "turn-start") {
    if (E.currentPlayer(g).node !== "hongkong" && E.canLandMove(g)) {
      r = E.beginLandMove(g, false);
      if (!r.ok) {
        assert(false, "陸上移動失敗：" + r.reason);
        break;
      }
      r = walkToward(g, "hongkong");
    } else if (E.currentPlayer(g).node !== "hongkong" && E.canFly(g) && E.airNeighbors(E.currentPlayer(g).node).indexOf("hongkong") >= 0) {
      r = E.beginFlight(g, "hongkong", E.currentPlayer(g).tickets > 0 ? "ticket" : "fund");
    } else if (E.currentPlayer(g).node !== "hongkong" && E.canEmergencyReturn(g)) {
      r = E.emergencyReturn(g);
    } else if (E.currentPlayer(g).node === "hongkong") {
      /* 若回合已結束但未判定，唔應該到呢度 */
      assert(false, "已在香港且有 3 印但未結束，phase=" + g.phase);
      break;
    } else {
      assert(false, "卡住：唔能移動 " + E.currentPlayer(g).node + " fund=" + E.currentPlayer(g).fund);
      break;
    }
  }
  drainEvents(g, false);
}
assert(g.over, "集齊 3 區並回港後應結束");
assert(g.endReason === "return", "結束原因係回港");
var sb = E.scoreboard(g);
assert(sb.players[0].stamps === 30, "3 個印章 30 分，實得 " + sb.players[0].stamps);
assert(sb.players[0].total >= 30, "總分至少 30");
assert(sb.players[0].rating && sb.players[0].rating.name, "有評級：" + (sb.players[0].rating && sb.players[0].rating.name));
assert(g.players[0].missions.length === 3, "任務卡保持 3 張");

/* 2) 基金不足唔可以打卡，但可以停靠，唔卡死 */
g = E.createGame({ playerCount: 1, rng: rngFrom([0, 0, 0, 0, 0, 0]) });
E.currentPlayer(g).fund = 50;
r = E.beginLandMove(g, false);
r = E.takeLandStep(g, "shenzhen");
assert(r.arrived && g.pending.type === "city", "到深圳");
var fail = E.resolveCity(g, true);
assert(!fail.ok, "基金不足不能打卡");
r = E.resolveCity(g, false);
assert(r.ok, "可以只係停靠");
assert(!E.currentPlayer(g).stamps.south, "無印章");
assert(E.currentPlayer(g).fund === 50, "停靠不扣錢");

/* 3) 回合上限 8 會結算 */
g = E.createGame({ playerCount: 1, rng: rngFrom([0.99, 0.5]) });
var n, typ;
for (n = 0; n < 8; n++) {
  assert(!g.over, "第 " + (n + 1) + " 回合前未結束");
  r = E.beginLandMove(g, false);
  while (g.phase === "walking") {
    var here = E.currentPlayer(g).node;
    var dest = here === "hongkong" ? "shenzhen" : "hongkong";
    var neigh = E.landNeighbors(here);
    var pick = neigh.indexOf(dest) >= 0 ? dest : neigh[0];
    r = E.takeLandStep(g, pick);
  }
  drainEvents(g, false);
}
assert(g.over && g.endReason === "rounds", "8 回合後結算：" + g.endReason + " phase=" + g.phase);
assert(E.currentPlayer(g).turnsTaken === 8, "已用 8 個回合");

/* 4) 旺季打卡費用翻倍 */
g = E.createGame({ playerCount: 1, rng: rngFrom([0.0]) });
g.peakRegion = "south";
g.players[0].node = "shenzhen";
g.phase = "event";
g.pending = { type: "city", nodeId: "shenzhen" };
g.queue = [];
assert(E.checkinCost(g, E.nodeById("shenzhen")) === 400, "旺季華南打卡 400");
r = E.resolveCity(g, true);
assert(r.ok && r.cost === 400, "實際扣 400");
assert(g.players[0].fund === 600, "1000-400=600");
drainEvents(g, false);

/* 5) 緊急回港：外國機場冇錢冇機票 */
g = E.createGame({ playerCount: 1, rng: rngFrom([0.2]) });
g.players[0].node = "uk";
g.players[0].fund = 10;
g.players[0].tickets = 0;
g.phase = "turn-start";
assert(!E.canFly(g), "唔付得起飛");
assert(!E.canLandMove(g), "英國冇陸路");
assert(E.canEmergencyReturn(g), "可以緊急回港");
r = E.emergencyReturn(g);
assert(r.ok && g.players[0].node === "hongkong", "緊急回到香港");

/* 6) 兩人合照只得一次，各 +100 */
g = E.createGame({ playerCount: 2, rng: rngFrom([0.3]) });
g.players[0].node = "shanghai";
g.players[1].node = "shanghai";
g.current = 1;
g.phase = "event";
g.pending = { type: "photo", nodeId: "shanghai" };
g.queue = [];
r = E.resolvePhoto(g, true);
assert(r.ok, "合照成功");
assert(g.players[0].fund === 1100 && g.players[1].fund === 1100, "各得 100");
assert(g.players[0].photos.shanghai && g.players[1].photos.shanghai, "同一城只合照一次已標記");

/* 7) 地圖只有官方目的地 */
var invented = [];
B.nodes.forEach(function (n) {
  if (n.type === "city" || n.isStart) {
    var ok = n.id === "hongkong" || n.tourIds.length > 0;
    if (!ok) invented.push(n.id);
  }
});
assert(invented.length === 0, "城市格都連到官方行程，虛構=" + invented.join(","));
var continents = B.nodes.filter(function (n) {
  return /南美|非洲|澳洲|巴西|南非|悉尼|埃及/.test(n.name);
});
assert(continents.length === 0, "沒有未有大洲目的地");

/* 8) 問答答案都在選項內，來源欄存在 */
B.quizzes.forEach(function (q) {
  assert(q.options.indexOf(q.answer) >= 0, "問答答案在選項中：" + q.id);
  assert(!!q.source, "問答有來源：" + q.id);
});

/* 9) 任務自動補牌：完成一張後仍然 3 張 */
g = E.createGame({ playerCount: 1, rng: rngFrom([0.01, 0.2, 0.4, 0.6, 0.8]) });
g.players[0].missions = ["first-checkin", "visit-fuzhou", "south2"];
g.players[0].node = "shenzhen";
g.phase = "event";
g.pending = { type: "city", nodeId: "shenzhen" };
g.queue = [];
r = E.resolveCity(g, true);
assert(g.players[0].missions.length === 3, "完成任務後補牌回 3 張：" + g.players[0].missions.join(","));
assert(
  g.players[0].completedMissions.some(function (m) {
    return m.id === "first-checkin";
  }),
  "已記錄完成第一次打卡"
);
assert(g.players[0].missions.indexOf("first-checkin") < 0, "完成的卡已離開手牌");

/* 10) 分數：剩餘基金每 200＝1 */
g = E.createGame({ playerCount: 1, rng: rngFrom([0]) });
g.over = true;
g.players[0].fund = 750;
g.players[0].stamps = { south: true };
g.players[0].completedMissions = [{ id: "south2", points: 15, peakBonus: 5 }];
var sc = E.scorePlayer(g.players[0]);
assert(sc.stamps === 10, "印章 10 分");
assert(sc.missions === 20, "任務 15+5=20");
assert(sc.fund === 3, "750/200=3");
assert(sc.total === 33, "總分 33");

/* 11) 相對路徑資源：HTML／manifest／SW */
var html = fs.readFileSync(path.join(root, "index.html"), "utf8");
var man = fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8");
var sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
assert(/src="\.\/js\/tours\.js"/.test(html), "index 用相對路徑載入 tours.js");
assert(/start_url": "\.\//.test(man), "manifest start_url 相對路徑");
assert(/openday-exchange-2026-v2/.test(sw), "SW cache 已更新版本名");

console.log("\n" + (fails ? "FAILED " + fails : "ALL PASSED"));
process.exit(fails ? 1 : 0);
