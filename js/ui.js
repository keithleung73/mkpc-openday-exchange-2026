import {
  CONTINENTS,
  FEATURED_STARTS,
  PERSONALITIES,
  START_HUBS,
  blobs,
  bridges,
  continentLabels,
  expInfo,
  flightEdges,
  getNode,
  nodes,
  shortEdges,
  tagLabel,
} from "./data.js";
import {
  checkinCost,
  continentOrder,
  current,
  flightPayCost,
  hint,
  legalActions,
  liveScore,
  photoPartners,
  reachableExact,
  scoreParts,
  taskSnapshot,
} from "./engine.js";

const BRIDGE = new Set(bridges.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)));

function h(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[ch]));
}

function money(amount) {
  return Number(amount).toLocaleString("zh-Hant-HK");
}

function pair(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function arc(a, b) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const bend = Math.min(78, len * 0.16);
  return `M ${a.x} ${a.y} Q ${mx + (-dy / len) * bend} ${my + (dx / len) * bend} ${b.x} ${b.y}`;
}

function inkFor(color) {
  return color === "#ff5a36" ? "#fffaf0" : "#1c140c";
}

function hasAction(legal, type, extra = {}) {
  return legal.some((action) => action.type === type && Object.entries(extra).every(([key, value]) => action[key] === value));
}

let mapFocus = "";

function focusMap(state) {
  const person = current(state);
  const key = `${person.id}:${person.location}:${state.phase}`;
  if (key === mapFocus) return;
  mapFocus = key;
  const wrap = document.querySelector(".map-wrap");
  const token = document.getElementById(`token-${person.id}`);
  if (!wrap || !token || wrap.scrollWidth <= wrap.clientWidth + 12) return;
  const tokenBox = token.getBoundingClientRect();
  const wrapBox = wrap.getBoundingClientRect();
  wrap.scrollLeft += tokenBox.left + tokenBox.width / 2 - (wrapBox.left + wrapBox.width / 2);
  wrap.scrollTop += tokenBox.top + tokenBox.height / 2 - (wrapBox.top + wrapBox.height / 2);
}

export function placeTokens(state, ui) {
  if (!state) return;
  const groups = new Map();
  for (const player of state.players) {
    const node = getNode(player.location);
    const point = ui.tokenXY?.[player.id] || { x: node.x, y: node.y };
    const key = `${Math.round(point.x)}:${Math.round(point.y)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ player, point });
  }
  for (const group of groups.values()) {
    group.forEach((item, index) => {
      const angle = -Math.PI / 2 + (index * 2 * Math.PI) / group.length;
      const radius = group.length > 1 ? 13 : 0;
      const x = item.point.x + Math.cos(angle) * radius;
      const y = item.point.y - 20 + Math.sin(angle) * radius;
      const el = document.getElementById(`token-${item.player.id}`);
      if (el) el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    });
  }
}

function setupScreen(ui) {
  const seats = ui.setup.seats.slice(0, ui.setup.count).map((seat, index) => {
    const homes = [
      ...FEATURED_STARTS.map((id) => ({ id, group: "推薦樞紐" })),
      ...START_HUBS.filter((id) => !FEATURED_STARTS.includes(id)).map((id) => ({ id, group: "其他機場" })),
    ];
    const homeOptions = homes.map((item) => {
      const node = getNode(item.id);
      return `<option value="${item.id}" ${seat.home === item.id ? "selected" : ""}>${h(node.name)} · ${h(CONTINENTS[node.continent].name)}</option>`;
    }).join("");
    const personalities = PERSONALITIES.map((item) => `<option value="${item.id}" ${seat.personality === item.id ? "selected" : ""}>${h(item.name)}</option>`).join("");
    return `<div class="seat">
      <input aria-label="旅客名稱 ${index + 1}" data-seat="${index}" data-field="name" maxlength="12" value="${h(seat.name)}" />
      <select aria-label="旅客類型 ${index + 1}" data-seat="${index}" data-field="isHuman" data-rerender="1">
        <option value="yes" ${seat.isHuman ? "selected" : ""}>本人</option>
        <option value="no" ${seat.isHuman ? "" : "selected"}>電腦</option>
      </select>
      ${seat.isHuman ? "" : `<select aria-label="電腦性格 ${index + 1}" data-seat="${index}" data-field="personality">${personalities}</select>`}
      <select class="home" aria-label="起點 ${index + 1}" data-seat="${index}" data-field="home">${homeOptions}</select>
    </div>`;
  }).join("");
  return `<main class="setup">
    <section class="poster">
      <p class="eyebrow">MKPC OPEN DAY · 2026</p>
      <div class="big-stamp" aria-hidden="true">印</div>
      <h1>環球<i>印章</i></h1>
      <p class="lede">一局大約十五到二十五分鐘。選一條航線，把印章蓋滿，並在別人回家之前把分數疊高。</p>
      <ul class="principles">
        <li><b>選路</b><span>短途免費，但步數要剛好。跨洲得在機場付錢，或用掉機票。</span></li>
        <li><b>打卡</b><span>集齊不同大洲的印章，再回到自己的起點，這一局就會收工。</span></li>
        <li><b>算帳</b><span>任務分數通常比口袋裡的零錢更值錢。領先的人該回家鎖分。</span></li>
      </ul>
    </section>
    <form class="setup-card" id="setup-form">
      <h2>出發櫃檯</h2>
      <p class="sub">2 至 4 人，本機輪流或加入電腦。</p>
      <div class="seg" role="group" aria-label="人數">
        ${[2, 3, 4].map((count) => `<button type="button" class="btn small" data-action="count" data-count="${count}" aria-pressed="${ui.setup.count === count}">${count} 人</button>`).join("")}
      </div>
      <div class="seg" role="group" aria-label="局長">
        <button type="button" class="btn small" data-action="target" data-target="5" aria-pressed="${ui.setup.stampTarget === 5}">標準 · 5 枚印章</button>
        <button type="button" class="btn small" data-action="target" data-target="4" aria-pressed="${ui.setup.stampTarget === 4}">快棋 · 4 枚印章</button>
      </div>
      ${seats}
      <div class="form-actions">
        <button class="btn primary" type="submit">開始旅途</button>
        <button class="btn" type="button" data-action="demo">觀看電腦示範</button>
        <button class="btn" type="button" data-action="rules">規則</button>
      </div>
      <p class="fine">巴塞隆拿到馬拉喀什、墨西哥城到波哥大有短途航線，不必買跨洲機票。旺季每 5 輪換一個大洲。</p>
    </form>
    ${ui.rules ? rulesModal() : ""}
    ${ui.toast ? `<div class="toast" role="status">${h(ui.toast)}</div>` : ""}
  </main>`;
}

function rulesModal() {
  return `<div class="scrim"><div class="modal rules" role="dialog" aria-labelledby="rules-title">
    <div class="rules-body">
    <h2 id="rules-title">規則</h2>
    <h3>勝利</h3>
    <p>標準局集齊 5 枚不同大洲的護照印章，並在自己的回合結束時站在起點，就會觸發終局。快棋是 4 枚。觸發之後，這一輪還沒行動的旅客仍可走完，然後比總分。</p>
    <p>印章每枚 10 分，完成的任務 15 至 30 分，剩餘旅費每 200 元 1 分。同分再比印章、任務分、旅費。</p>
    <h3>回合</h3>
    <p>短途免費：擲 1 至 6，沿實線走完全部步數，岔路自己選。只有最後停下的格子有反應。跨洲：人要站在國際機場，付 300 元或使用頭等艙機票，沿金色虛線飛行，不用擲骰。</p>
    <p>開局在起點時，可以先付 200 元蓋上自己大洲的印章，再決定怎麼走。</p>
    <h3>格子</h3>
    <p>特色城市可付 200 元深度遊。每個大洲只算一枚印章，但再打卡仍可能推進任務。美食付 100 元，抽一張體驗卡。問答限時 15 秒，答對 300 元，答錯不罰。事件格抽一張命運。機場可以付 100 元換一張任務，下一回合也能起飛。</p>
    <h3>旺季、合照、手牌</h3>
    <p>每到第 5、10、15 輪，隨機一個大洲變成旺季：那裡的深度遊費用翻倍，相關任務結算時 +5 分。兩人停在同一座城市，可以合照，雙方各得 100 元，同一對人在同一座城市只算一次。</p>
    <p>手牌永遠盡量維持 3 張。任務達成會立刻入帳並補一張新的。本機兩位以上真人時，換手前會先遮住手牌。</p>
    <p>若走到第 30 輪仍沒有人回航收工，就按當下分數結算，避免一局走不完。</p>
    </div>
    <button type="button" class="btn primary" data-action="close-rules">知道了</button>
  </div></div>`;
}

function mapSvg(state) {
  const player = current(state);
  const legal = legalActions(state);
  const landings = state.phase === "rolled" ? reachableExact(player.location, state.walkSteps) : new Set();
  const flights = state.phase === "flight" ? new Set(legal.filter((action) => action.type === "FLY").map((action) => action.destId)) : new Set();
  const routes = shortEdges.map(([a, b]) => {
    const from = getNode(a);
    const to = getNode(b);
    const bridge = BRIDGE.has(pair(a, b));
    return `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" stroke="${bridge ? "#e0b15a" : "rgba(247,241,229,0.38)"}" stroke-width="${bridge ? 2.4 : 1.6}" />`;
  }).join("");
  const air = flightEdges.map(([a, b]) => `<path d="${arc(getNode(a), getNode(b))}" fill="none" stroke="rgba(224,177,90,0.55)" stroke-width="1.4" stroke-dasharray="5 6" />`).join("");
  const shapes = blobs.map((blob) => `<ellipse cx="${blob.cx}" cy="${blob.cy}" rx="${blob.rx}" ry="${blob.ry}" fill="${CONTINENTS[blob.id].tint}" opacity="${state.peak === blob.id ? 0.42 : 0.24}" />`).join("");
  const labels = continentLabels.map((item) => `<text class="legend-note" x="${item.x}" y="${item.y}" text-anchor="middle">${h(CONTINENTS[item.id].name)}</text>`).join("");
  const dots = nodes.map((node) => {
    const clickable = landings.has(node.id) || flights.has(node.id);
    const action = landings.has(node.id) ? "travel" : flights.has(node.id) ? "fly-pick" : "";
    const kind = node.tags.includes("quiz") ? "#b7efe4" : node.tags.includes("food") ? "#ffd7a1" : node.tags.includes("event") ? "#ddcff8" : "#f6d2c6";
    const stroke = node.tags.includes("airport") ? "#e0b15a" : "#1c140c";
    return `<g class="node${clickable ? " clickable" : ""}${landings.has(node.id) ? " can-land" : ""}${flights.has(node.id) ? " can-fly" : ""}${state.peak === node.continent ? " peak" : ""}" data-id="${node.id}" ${action ? `data-action="${action}" data-dest="${node.id}"` : ""}>
      <title>${h(node.name)} ${h(node.en)} · ${h(node.tags.map(tagLabel).join("、"))}</title>
      ${clickable ? `<circle cx="${node.x}" cy="${node.y}" r="24" fill="transparent"></circle>` : ""}
      <circle class="face" cx="${node.x}" cy="${node.y}" r="15" fill="${kind}" stroke="${stroke}"></circle>
      ${node.tags.includes("hub") ? `<circle cx="${node.x}" cy="${node.y}" r="5" fill="#c81e1e"></circle>` : ""}
      <text x="${node.x}" y="${node.y + 30}" text-anchor="middle">${h(node.map)}</text>
    </g>`;
  }).join("");
  const tokens = state.players.map((person) => `<g id="token-${person.id}" class="token${person.id === player.id ? " current" : ""}">
    <circle r="12" fill="${person.color}" stroke="#1c140c" stroke-width="1"></circle>
    <text text-anchor="middle" y="4" fill="${inkFor(person.color)}">${h(person.name.slice(0, 1))}</text>
  </g>`).join("");
  return `<svg viewBox="0 0 1100 680" role="img" aria-label="世界航線圖">
    <rect width="1100" height="680" fill="#08182c"></rect>
    ${[120, 220, 320, 430, 530].map((y) => `<line x1="30" y1="${y}" x2="1070" y2="${y}" stroke="rgba(255,255,255,0.04)" />`).join("")}
    ${shapes}
    ${labels}
    ${routes}
    ${air}
    ${dots}
    ${tokens}
    <text class="legend-note" x="28" y="666">實線短途 · 金實線跨洲短途 · 金虛線跨洲航班 · 紅心是推薦樞紐</text>
  </svg>`;
}

function taskCards(state, person, show) {
  if (!show) return `<p class="breakdown">任務 ${person.tasks.length} 張，換到本人回合才翻開。</p>`;
  return `<div class="cards">${person.tasks.map((card) => {
    const snap = taskSnapshot(card, state.peak);
    return `<article class="ticket">
      <header><h3>${h(snap.title)}</h3><span class="pts">${h(snap.pointsLabel)} 分</span></header>
      <p>${h(snap.desc)}</p>
      <p>${h(snap.prog)}${snap.boosted ? ` <span class="boost">旺季 +5</span>` : ""}</p>
    </article>`;
  }).join("")}</div>`;
}

function panel(state, ui) {
  const person = current(state);
  const legal = legalActions(state);
  const node = getNode(person.location);
  const parts = scoreParts(person);
  const showPrivate = person.isHuman ? state.phase !== "pass" : true;
  const experiences = showPrivate ? person.experiences.map((card) => {
    const info = expInfo(card.kind);
    return `<span class="chip" title="${h(info.desc)}">${h(info.name)}</span>`;
  }).join("") : `<span class="chip">體驗卡 ${person.experiences.length}</span>`;
  let actions = "";
  if (state.phase === "choose") {
    const cost = flightPayCost(person);
    const opening = hasAction(legal, "CHECKIN_START")
      ? `<div class="action-row"><button type="button" class="btn gold" data-action="checkin-start">先蓋起點印章 · ${person.vouchers ? "招待券" : `${checkinCost(state, person, node)} 元`}</button></div>`
      : "";
    actions = `${opening}<div class="action-row">
      <button type="button" class="btn primary" data-action="roll">擲骰短途</button>
      ${hasAction(legal, "ROLL", { tailwind: true }) ? `<button type="button" class="btn gold" data-action="roll" data-tailwind="1">順風 +2</button>` : ""}
      ${hasAction(legal, "OPEN_FLIGHT") ? `<button type="button" class="btn" data-action="open-flight">跨洲航班</button>` : `<button type="button" class="btn" disabled>${node.tags.includes("airport") ? "旅費或機票不足" : "跨洲要在機場"}</button>`}
    </div>
    <p class="breakdown">跨洲現價 ${cost} 元${person.tickets ? `，或用 ${person.tickets} 張機票其中一張` : ""}。</p>`;
  } else if (state.phase === "rolled") {
    const dests = legal.filter((action) => action.type === "TRAVEL").map((action) => {
      const dest = getNode(action.destId);
      return `<button type="button" class="dest" data-action="travel" data-dest="${dest.id}"><b>${h(dest.name)}</b><small>${h(CONTINENTS[dest.continent].name)} · ${h(dest.tags.map(tagLabel).join("、"))}</small></button>`;
    }).join("");
    actions = `<div class="die-row"><div class="die">${state.roll}</div><div><strong>走 ${state.walkSteps} 步</strong><p class="breakdown">點金色城市。中途不停。</p></div></div>
      ${hasAction(legal, "REROLL") ? `<button type="button" class="btn" data-action="reroll">改簽重擲</button>` : ""}
      <div class="dests">${dests}</div>`;
  } else if (state.phase === "flight") {
    const byDest = new Map();
    for (const action of legal) {
      if (action.type !== "FLY") continue;
      if (!byDest.has(action.destId)) byDest.set(action.destId, []);
      byDest.get(action.destId).push(action);
    }
    const dests = [...byDest.entries()].map(([id, choices]) => {
      const dest = getNode(id);
      const buttons = choices.map((choice) => `<button type="button" class="btn small ${choice.method === "ticket" ? "gold" : "primary"}" data-action="fly" data-dest="${id}" data-method="${choice.method}">${choice.method === "ticket" ? "用機票" : `${flightPayCost(person)} 元`}</button>`).join("");
      return `<div class="ticket"><header><h3>${h(dest.name)}</h3><span>${h(CONTINENTS[dest.continent].name)}</span></header><div class="action-row">${buttons}</div></div>`;
    }).join("");
    actions = `<p>從${h(node.name)}起飛。</p><div class="cards">${dests}</div><button type="button" class="btn" data-action="cancel">留下，改走短途</button>`;
  }
  const stamps = continentOrder().map((id) => `<span class="stamp${person.stamps.includes(id) ? " on" : ""}" title="${h(CONTINENTS[id].name)}">${h(CONTINENTS[id].short)}</span>`).join("");
  return `<aside class="panel">
    <div class="turn-head"><h2>${h(person.name)}</h2><div class="funds">${money(person.funds)} 元</div></div>
    <p class="breakdown">${person.isHuman ? "旅客" : `電腦 · ${h(PERSONALITIES.find((item) => item.id === person.personality)?.name || "")}`} · 起點 ${h(getNode(person.home).name)} · 現在 ${h(node.name)}</p>
    <div class="stamps">${stamps}</div>
    <p class="breakdown">分數 ${parts.total} ＝ 印章 ${parts.stamps} ＋ 任務 ${parts.tasks} ＋ 旅費 ${parts.funds}</p>
    <div class="meta">
      <span class="chip">機票 ${person.tickets}</span>
      ${person.vouchers ? `<span class="chip">免費打卡 ${person.vouchers}</span>` : ""}
      ${experiences}
    </div>
    <p class="hint">${h(hint(state))}</p>
    ${actions}
    <p class="section-label">任務</p>
    ${taskCards(state, person, showPrivate)}
    ${state.phase === "pass" ? "" : state.players.filter((other) => other.id !== person.id).map((other) => `<p class="section-label">${h(other.name)}</p>${other.isHuman ? `<p class="breakdown">任務未公開</p>` : other.tasks.map((card) => {
      const snap = taskSnapshot(card, state.peak);
      return `<p class="breakdown">${h(snap.title)} ${h(snap.prog)} · ${h(snap.pointsLabel)} 分</p>`;
    }).join("")}`).join("")}
    <p class="section-label">旅程紀錄</p>
    <ol class="log">${state.log.slice(-7).reverse().map((line) => `<li>${h(line)}</li>`).join("")}</ol>
  </aside>`;
}

function eventModal(state) {
  const event = state.arrival.event;
  const legal = legalActions(state);
  const buttons = legal.map((action) => {
    const label = {
      pay: "支付 150 元找回",
      immunity: "使用免除延誤",
      skip: "下回合暫停",
      accept: "接受延誤",
      ack: "繼續",
    }[action.choice] || "繼續";
    const klass = action.choice === "pay" || action.choice === "ack" || action.choice === "accept" ? "primary" : "";
    return `<button type="button" class="btn ${klass}" data-action="event" data-choice="${h(action.choice)}">${label}</button>`;
  }).join("");
  return `<div class="scrim"><div class="modal" role="dialog" aria-labelledby="event-title">
    <p class="eyebrow">突發事件</p>
    <h2 id="event-title">${h(event.title)}</h2>
    <p>${h(event.text)}</p>
    <div class="action-row">${buttons}</div>
  </div></div>`;
}

function quizModal(state, ui) {
  const person = current(state);
  const question = state.arrival.question;
  const node = getNode(person.location);
  const left = ui.quizLeft ?? 15;
  const options = question.options.map((option, index) => {
    const hidden = index === state.arrival.hideIndex;
    return `<button type="button" class="quiz-opt" data-action="quiz" data-index="${index}" ${hidden || !person.isHuman ? "disabled" : ""}>
      <span>${index + 1}</span><em>${h(option)}${hidden ? " · 導遊排除" : ""}</em>
    </button>`;
  }).join("");
  return `<div class="scrim"><div class="modal" role="dialog" aria-labelledby="quiz-title">
    <div class="quiz-top">
      <div>
        <p class="eyebrow">${h(node.name)} · 文化問答</p>
        <h2 id="quiz-title">${h(question.q)}</h2>
      </div>
      ${person.isHuman ? `<div id="quiz-left" class="timer${left <= 5 ? " urgent" : ""}">${left}</div>` : `<div class="timer">…</div>`}
    </div>
    ${options}
    <p class="fine">${person.isHuman ? "限時 15 秒，可按鍵盤 1 到 4。" : "電腦作答中。"}答錯沒有懲罰。</p>
  </div></div>`;
}

function shopModal(state) {
  const person = current(state);
  const node = getNode(person.location);
  const legal = legalActions(state);
  const blocks = [`<p class="eyebrow">${h(CONTINENTS[node.continent].name)} · ${h(node.tags.map(tagLabel).join("、"))}</p>`,
    `<h2>抵達${h(node.name)}</h2>`,
    `<p>${h(node.blurb)}</p>`];
  if (node.tags.includes("city")) {
    const cost = checkinCost(state, person, node);
    const fresh = !person.stamps.includes(node.continent);
    const enabled = hasAction(legal, "CHECKIN");
    const price = person.vouchers > 0 ? "招待券" : `${cost} 元`;
    blocks.push(`<button type="button" class="choice" data-action="checkin" ${enabled ? "" : "disabled"}><span>${fresh ? "蓋章" : "打卡"}</span><em>${fresh ? `深度遊，取得${h(CONTINENTS[node.continent].name)}印章` : "此大洲已有印章，仍可推進任務"} · ${price}${state.peak === node.continent ? " · 旺季" : ""}</em></button>`);
  }
  if (node.tags.includes("food")) {
    blocks.push(`<button type="button" class="choice" data-action="food" ${hasAction(legal, "FOOD") ? "" : "disabled"}><span>美食</span><em>付 100 元，抽一張體驗卡</em></button>`);
  }
  if (node.tags.includes("airport")) {
    const swaps = legal.filter((action) => action.type === "SWAP");
    if (swaps.length) {
      blocks.push(`<p>付 100 元可換掉一張任務。</p>`);
      blocks.push(person.tasks.map((card) => {
        const snap = taskSnapshot(card, state.peak);
        const enabled = swaps.some((action) => action.uid === card.uid);
        return `<button type="button" class="choice" data-action="swap" data-uid="${card.uid}" ${enabled ? "" : "disabled"}><span>換</span><em>${h(snap.title)} · ${h(snap.prog)}</em></button>`;
      }).join(""));
    }
  }
  blocks.push(`<div class="action-row"><button type="button" class="btn primary" data-action="done">結束停留</button></div>`);
  return `<div class="scrim"><div class="modal" role="dialog">${blocks.join("")}<p class="hint">${h(hint(state))}</p></div></div>`;
}

function photoModal(state) {
  const person = current(state);
  const names = photoPartners(state).map((other) => other.name).join("、");
  return `<div class="scrim"><div class="modal" role="dialog">
    <h2>合照留念？</h2>
    <p>${h(person.name)}和${h(names)}都在${h(getNode(person.location).name)}。合照的話，雙方各得 100 元。</p>
    <div class="action-row">
      <button type="button" class="btn primary" data-action="photo" data-accept="1">合照</button>
      <button type="button" class="btn" data-action="photo" data-accept="0">這次不用</button>
    </div>
  </div></div>`;
}

function passScreen(state) {
  const person = current(state);
  return `<div class="pass"><div class="pass-card" role="dialog">
    <div class="who-dot" style="background:${person.color}"></div>
    <p class="eyebrow">第 ${state.round} 輪${state.ending ? " · 終局已觸發" : ""}</p>
    <h2>輪到 ${h(person.name)}</h2>
    <p>請把螢幕交給這一位。手牌會在開始後才顯示。</p>
    <p class="breakdown">旅費 ${money(person.funds)} 元 · 印章 ${person.stamps.length} · 分數 ${liveScore(person)}</p>
    <button type="button" class="btn primary" data-action="ack">我準備好了</button>
  </div></div>`;
}

function gameOver(state) {
  const players = state.ranking.map((id) => state.players.find((person) => person.id === id));
  let lastKey = "";
  const rows = players.map((person, index) => {
    const key = `${liveScore(person)}|${person.stamps.length}|${person.taskPoints}|${person.funds}`;
    const place = key === lastKey ? null : index + 1;
    if (place) lastKey = key;
    const parts = scoreParts(person);
    const shown = place || "";
    return `<li>
      <div class="place">${shown}</div>
      <div><strong>${h(person.name)}</strong><br><small>印章 ${parts.stamps} · 任務 ${parts.tasks} · 旅費 ${parts.funds} · 答對 ${person.stats.correct}/${person.stats.quizzes}</small></div>
      <b>${parts.total}</b>
    </li>`;
  }).join("");
  const reason = state.endedReason === "cap"
    ? `走到第 ${state.round} 輪，按時間結算。`
    : `${h(state.players.find((person) => person.id === state.enderId)?.name || "有人")}集齊印章回到起點。`;
  const top = players[0];
  const tied = players.filter((person) => liveScore(person) === liveScore(top) && person.stamps.length === top.stamps.length && person.taskPoints === top.taskPoints && person.funds === top.funds);
  return `<div class="gameover"><div class="over-card" role="dialog">
    <p class="eyebrow">牌局 #${state.seed}</p>
    <h2>${tied.length > 1 ? "並列冠軍" : `${h(tied[0].name)} 勝`}</h2>
    <p>${reason}</p>
    <ol class="rank">${rows}</ol>
    <div class="action-row">
      <button type="button" class="btn primary" data-action="again">再來一局</button>
      <button type="button" class="btn" data-action="rematch">同一牌序再戰</button>
      <button type="button" class="btn" data-action="lobby">返回櫃檯</button>
    </div>
  </div></div>`;
}

function topbar(state, ui) {
  const season = state.peak
    ? `<span class="season">第 ${state.round} 輪 · 旺季 <strong>${h(CONTINENTS[state.peak].name)}</strong> 打卡翻倍</span>`
    : `<span class="season">第 ${state.round} 輪 · 淡季</span>`;
  const ending = state.ending && state.phase !== "gameover" ? `<span class="season">終局已觸發</span>` : "";
  const scores = state.players.map((person) => `<div class="who${current(state).id === person.id ? " on" : ""}">
    <i class="swatch" style="background:${person.color}"></i>
    <span>${h(person.name)}</span>
    <b>${liveScore(person)}</b>
  </div>`).join("");
  return `<header class="topbar">
    <h1 class="brand">環球<i>印章</i></h1>
    ${season}
    ${ending}
    <div class="scores">${scores}</div>
    <div class="top-actions">
      <button type="button" class="btn ghost small" data-action="rules">規則</button>
      <button type="button" class="btn ghost small" data-action="pace">${ui.pace > 1.2 ? "標準速度" : "加快"}</button>
      <button type="button" class="btn ghost small" data-action="lobby">${ui.confirmLeave ? "再按一次離開" : "主選單"}</button>
    </div>
  </header>`;
}

export function render(state, ui) {
  const app = document.getElementById("app");
  if (!state || ui.screen === "setup") {
    mapFocus = "";
    app.innerHTML = setupScreen(ui);
    document.body.classList.toggle("is-busy", false);
    return;
  }
  let modal = "";
  if (state.phase === "pass") modal = passScreen(state);
  else if (state.phase === "gameover") modal = gameOver(state);
  else if (state.phase === "event") modal = eventModal(state);
  else if (state.phase === "quiz") modal = quizModal(state, ui);
  else if (state.phase === "shop") modal = shopModal(state);
  else if (state.phase === "photo") modal = photoModal(state);
  if (ui.rules) modal += rulesModal();
  app.innerHTML = `<main class="game">
    ${topbar(state, ui)}
    <div class="map-wrap">${mapSvg(state)}</div>
    ${panel(state, ui)}
    ${modal}
    ${ui.toast ? `<div class="toast" role="status">${h(ui.toast)}</div>` : ""}
  </main>`;
  placeTokens(state, ui);
  focusMap(state);
  document.body.classList.toggle("is-busy", !!ui.busy);
}
