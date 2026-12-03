/** Board, cards, and questions for 環球印章. */

export const CONTINENTS = {
  asia: { id: "asia", name: "亞洲", short: "亞", tint: "#e36a4c" },
  europe: { id: "europe", name: "歐洲", short: "歐", tint: "#3d7ea6" },
  namerica: { id: "namerica", name: "北美洲", short: "北", tint: "#d4a017" },
  samerica: { id: "samerica", name: "南美洲", short: "南", tint: "#2f9e6b" },
  africa: { id: "africa", name: "非洲", short: "非", tint: "#c46b2c" },
  oceania: { id: "oceania", name: "大洋洲", short: "洋", tint: "#7b6cc4" },
};

export const CONTINENT_ORDER = ["asia", "europe", "namerica", "samerica", "africa", "oceania"];

export const START_HUBS = ["hkg", "lhr", "jfk", "cai", "syd", "gru", "sin"];
export const FEATURED_STARTS = ["hkg", "lhr", "jfk"];

export const nodes = [
  { id: "hkg", name: "香港", map: "香港", en: "Hong Kong", continent: "asia", x: 760, y: 200, tags: ["city", "airport", "hub"], blurb: "維港夜色會把行程表悄悄改寫。" },
  { id: "tyo", name: "東京", map: "東京", en: "Tokyo", continent: "asia", x: 900, y: 90, tags: ["city"], blurb: "電車準點，拉麵也準點。" },
  { id: "sel", name: "首爾", map: "首爾", en: "Seoul", continent: "asia", x: 760, y: 85, tags: ["quiz"], blurb: "巷子裡的辣香，比導航更會帶路。" },
  { id: "tpe", name: "台北", map: "台北", en: "Taipei", continent: "asia", x: 840, y: 165, tags: ["event"], blurb: "夜市的燈，比行程更亮。" },
  { id: "bkk", name: "曼谷", map: "曼谷", en: "Bangkok", continent: "asia", x: 700, y: 275, tags: ["food"], blurb: "一碗船麵的熱氣，先於所有景點。" },
  { id: "sin", name: "新加坡", map: "新加坡", en: "Singapore", continent: "asia", x: 830, y: 290, tags: ["city", "airport"], blurb: "花園、機場與辣椒蟹，效率都很高。" },

  { id: "lhr", name: "倫敦", map: "倫敦", en: "London", continent: "europe", x: 360, y: 168, tags: ["city", "airport", "hub"], blurb: "雨傘是這裡的第二張機票。" },
  { id: "ams", name: "阿姆斯特丹", map: "阿姆", en: "Amsterdam", continent: "europe", x: 415, y: 78, tags: ["quiz"], blurb: "運河會把腳步放慢半拍。" },
  { id: "cdg", name: "巴黎", map: "巴黎", en: "Paris", continent: "europe", x: 485, y: 195, tags: ["food"], blurb: "麵包香從街角開始算行程。" },
  { id: "ber", name: "柏林", map: "柏林", en: "Berlin", continent: "europe", x: 555, y: 100, tags: ["city"], blurb: "牆壁倒下的地方，音樂還站著。" },
  { id: "bcn", name: "巴塞隆拿", map: "巴塞", en: "Barcelona", continent: "europe", x: 405, y: 258, tags: ["event"], blurb: "高第的曲線，不相信直線航線。" },
  { id: "rom", name: "羅馬", map: "羅馬", en: "Rome", continent: "europe", x: 540, y: 255, tags: ["food"], blurb: "古蹟太多，冰淇淋是必要裝備。" },

  { id: "jfk", name: "紐約", map: "紐約", en: "New York", continent: "namerica", x: 248, y: 155, tags: ["city", "airport", "hub"], blurb: "街道不睡覺，行程也難睡。" },
  { id: "yyz", name: "多倫多", map: "多倫多", en: "Toronto", continent: "namerica", x: 200, y: 78, tags: ["quiz"], blurb: "塔影之下，風裡有楓糖味。" },
  { id: "ord", name: "芝加哥", map: "芝加哥", en: "Chicago", continent: "namerica", x: 125, y: 200, tags: ["event"], blurb: "風會改你的方向，記得抓緊帽子。" },
  { id: "yvr", name: "溫哥華", map: "溫哥華", en: "Vancouver", continent: "namerica", x: 72, y: 125, tags: ["food"], blurb: "海與山同時在終點等候。" },
  { id: "lax", name: "洛杉磯", map: "洛杉磯", en: "Los Angeles", continent: "namerica", x: 86, y: 255, tags: ["city"], blurb: "陽光很足，墨鏡算行李。" },
  { id: "mex", name: "墨西哥城", map: "墨城", en: "Mexico City", continent: "namerica", x: 185, y: 268, tags: ["food"], blurb: "壁畫、辣椒，還有高原的空氣。" },

  { id: "gru", name: "聖保羅", map: "聖保羅", en: "São Paulo", continent: "samerica", x: 210, y: 500, tags: ["city", "airport"], blurb: "這座城市的引擎從不熄火。" },
  { id: "gig", name: "里約熱內盧", map: "里約", en: "Rio", continent: "samerica", x: 300, y: 545, tags: ["food"], blurb: "山、海，和一尊張開手的雕像。" },
  { id: "eze", name: "布宜諾斯艾利斯", map: "布宜", en: "Buenos Aires", continent: "samerica", x: 155, y: 575, tags: ["city"], blurb: "探戈的拍子，比紅綠燈準。" },
  { id: "lim", name: "利馬", map: "利馬", en: "Lima", continent: "samerica", x: 95, y: 470, tags: ["quiz"], blurb: "海霧裡有很鮮的檸檬香。" },
  { id: "bog", name: "波哥大", map: "波哥大", en: "Bogotá", continent: "samerica", x: 175, y: 400, tags: ["event"], blurb: "山城的午後，雨說來就來。" },

  { id: "cai", name: "開羅", map: "開羅", en: "Cairo", continent: "africa", x: 575, y: 365, tags: ["city", "airport"], blurb: "金字塔的影子比時間更長。" },
  { id: "rak", name: "馬拉喀什", map: "馬拉", en: "Marrakech", continent: "africa", x: 415, y: 395, tags: ["food"], blurb: "市集的顏色會迷路，人也會。" },
  { id: "lag", name: "拉各斯", map: "拉各斯", en: "Lagos", continent: "africa", x: 455, y: 485, tags: ["event"], blurb: "節奏很快，街上的音樂更快。" },
  { id: "nbo", name: "內羅畢", map: "內羅畢", en: "Nairobi", continent: "africa", x: 610, y: 495, tags: ["quiz"], blurb: "城市邊緣就是草原的入口。" },
  { id: "cpt", name: "開普敦", map: "開普敦", en: "Cape Town", continent: "africa", x: 510, y: 595, tags: ["city"], blurb: "桌山看海，海再看回來。" },

  { id: "syd", name: "悉尼", map: "悉尼", en: "Sydney", continent: "oceania", x: 860, y: 470, tags: ["city", "airport"], blurb: "白帆之下，港灣亮得像白天。" },
  { id: "mel", name: "墨爾本", map: "墨爾本", en: "Melbourne", continent: "oceania", x: 760, y: 545, tags: ["food"], blurb: "巷子裡的咖啡，認真得像一門科學。" },
  { id: "akl", name: "奧克蘭", map: "奧克蘭", en: "Auckland", continent: "oceania", x: 960, y: 560, tags: ["city"], blurb: "帆船與火山，分享同一片天。" },
  { id: "nan", name: "斐濟", map: "斐濟", en: "Fiji", continent: "oceania", x: 960, y: 430, tags: ["quiz"], blurb: "珊瑚礁上方，時間走得比較慢。" },
];

export const shortEdges = [
  ["yvr", "yyz"], ["yvr", "lax"], ["yyz", "ord"], ["yyz", "jfk"], ["ord", "jfk"], ["ord", "lax"], ["ord", "mex"], ["lax", "mex"],
  ["lhr", "ams"], ["lhr", "cdg"], ["ams", "ber"], ["ber", "cdg"], ["ber", "rom"], ["cdg", "bcn"], ["cdg", "rom"], ["bcn", "rom"],
  ["sel", "tyo"], ["sel", "tpe"], ["tyo", "tpe"], ["tpe", "hkg"], ["hkg", "bkk"], ["hkg", "sin"], ["bkk", "sin"],
  ["bog", "lim"], ["lim", "gru"], ["gru", "gig"], ["gru", "eze"], ["gig", "eze"],
  ["rak", "cai"], ["rak", "lag"], ["cai", "nbo"], ["lag", "nbo"], ["nbo", "cpt"],
  ["nan", "syd"], ["syd", "mel"], ["syd", "akl"], ["mel", "akl"],
  ["mex", "bog"], ["bcn", "rak"],
];

export const flightEdges = [
  ["hkg", "lhr"], ["hkg", "syd"], ["hkg", "jfk"],
  ["sin", "syd"], ["sin", "cai"],
  ["lhr", "jfk"], ["lhr", "cai"],
  ["jfk", "gru"], ["gru", "cai"],
];

export const bridges = [
  ["mex", "bog"],
  ["bcn", "rak"],
];

export const blobs = [
  { id: "namerica", cx: 160, cy: 175, rx: 125, ry: 120 },
  { id: "samerica", cx: 200, cy: 495, rx: 130, ry: 120 },
  { id: "europe", cx: 480, cy: 170, rx: 140, ry: 115 },
  { id: "africa", cx: 515, cy: 480, rx: 140, ry: 140 },
  { id: "asia", cx: 820, cy: 185, rx: 160, ry: 140 },
  { id: "oceania", cx: 870, cy: 490, rx: 150, ry: 110 },
];

export const continentLabels = [
  { id: "namerica", x: 160, y: 42 },
  { id: "europe", x: 480, y: 40 },
  { id: "asia", x: 900, y: 38 },
  { id: "samerica", x: 200, y: 355 },
  { id: "africa", x: 515, y: 328 },
  { id: "oceania", x: 870, y: 368 },
];

export const EXPERIENCES = [
  { kind: "tailwind", name: "順風", desc: "下一次短途移動 +2 步" },
  { kind: "immunity", name: "免除延誤", desc: "抵消一次暫停或步數延誤" },
  { kind: "discount", name: "景點折扣", desc: "下一次深度遊減 100 元" },
  { kind: "hint", name: "在地導遊", desc: "下一題排除一個錯誤選項" },
  { kind: "reroll", name: "改簽", desc: "重擲一次短途骰子" },
  { kind: "lounge", name: "貴賓室", desc: "下一次付費跨洲航班減 150 元" },
];

export const PERSONALITIES = [
  { id: "rush", name: "冒險家", blurb: "愛追印章，領先就回家收工。" },
  { id: "calc", name: "精算師", blurb: "先賺旅費，再挑划算的航線。" },
  { id: "gourmet", name: "美食家", blurb: "見吃就停，體驗卡拿到手軟。" },
  { id: "task", name: "任務控", blurb: "分數優先，沒領先就不肯回家。" },
];

function visit(id, title, desc, points, continent, count) {
  return { id, title, desc, points, season: [continent], kind: "visit", continent, count };
}

export const taskTemplates = [
  visit("eu2", "歐洲漫步", "造訪 2 個不同的歐洲城市", 15, "europe", 2),
  visit("as2", "亞洲漫步", "造訪 2 個不同的亞洲城市", 15, "asia", 2),
  visit("na2", "北美漫步", "造訪 2 個不同的北美城市", 15, "namerica", 2),
  visit("sa2", "南美漫步", "造訪 2 個不同的南美城市", 18, "samerica", 2),
  visit("af2", "非洲漫步", "造訪 2 個不同的非洲城市", 18, "africa", 2),
  visit("oc2", "大洋洲漫步", "造訪 2 個不同的大洋洲城市", 18, "oceania", 2),
  { id: "as-sa", title: "跨洋打卡", desc: "在亞洲與南美洲各完成一次深度遊打卡", points: 30, season: ["asia", "samerica"], kind: "checkinContinents", continents: ["asia", "samerica"] },
  { id: "eu-af", title: "古文明線", desc: "在歐洲與非洲各完成一次深度遊打卡", points: 26, season: ["europe", "africa"], kind: "checkinContinents", continents: ["europe", "africa"] },
  { id: "na-oc", title: "太平洋兩岸", desc: "在北美洲與大洋洲各完成一次深度遊打卡", points: 28, season: ["namerica", "oceania"], kind: "checkinContinents", continents: ["namerica", "oceania"] },
  { id: "eu-as", title: "歐亞連線", desc: "在歐洲與亞洲各完成一次深度遊打卡", points: 24, season: ["europe", "asia"], kind: "checkinContinents", continents: ["europe", "asia"] },
  { id: "food-streak", title: "連吃兩頓", desc: "連續兩個自己的回合都品嚐美食", points: 20, season: [], kind: "foodStreak", count: 2 },
  { id: "food-3", title: "美食地圖", desc: "累計品嚐 3 次當地美食", points: 22, season: [], kind: "foodCount", count: 3 },
  { id: "quiz-2", title: "旅行百事通", desc: "累計答對 2 題文化問答", points: 18, season: [], kind: "quiz", count: 2 },
  { id: "quiz-3", title: "行走的百科", desc: "累計答對 3 題文化問答", points: 26, season: [], kind: "quiz", count: 3 },
  { id: "fly-1", title: "首次跨洲", desc: "完成 1 次跨洲際航班", points: 15, season: [], kind: "flights", count: 1 },
  { id: "fly-2", title: "空中飛人", desc: "完成 2 次跨洲際航班", points: 26, season: [], kind: "flights", count: 2 },
  { id: "air-3", title: "轉機達人", desc: "造訪 3 座不同的國際機場", points: 22, season: [], kind: "visitAirports", count: 3 },
  { id: "con-3", title: "三洲足跡", desc: "造訪 3 個不同大洲", points: 22, season: [], kind: "visitContinents", count: 3 },
  { id: "con-4", title: "四洲足跡", desc: "造訪 4 個不同大洲", points: 30, season: [], kind: "visitContinents", count: 4 },
  { id: "photo-1", title: "合照收集", desc: "與其他旅客合照 1 次", points: 15, season: [], kind: "photos", count: 1 },
  { id: "exp-2", title: "體驗收藏家", desc: "累計獲得 2 張旅遊體驗卡", points: 16, season: [], kind: "expGained", count: 2 },
  { id: "spend-600", title: "豪遊", desc: "累計消費滿 600 元", points: 18, season: [], kind: "spent", count: 600 },
  { id: "paris-rome", title: "浪漫雙城", desc: "造訪巴黎與羅馬", points: 20, season: ["europe"], kind: "visitSet", ids: ["cdg", "rom"] },
  { id: "tyo-hkg", title: "亞洲都會", desc: "造訪東京與香港", points: 16, season: ["asia"], kind: "visitSet", ids: ["tyo", "hkg"] },
  { id: "lhr-jfk", title: "跨大西洋", desc: "造訪倫敦與紐約", points: 22, season: ["europe", "namerica"], kind: "visitSet", ids: ["lhr", "jfk"] },
  { id: "cai-cpt", title: "非洲南北", desc: "造訪開羅與開普敦", points: 20, season: ["africa"], kind: "visitSet", ids: ["cai", "cpt"] },
  { id: "south", title: "南半球", desc: "造訪南美洲、非洲與大洋洲", points: 30, season: ["samerica", "africa", "oceania"], kind: "visitContinentsSet", continents: ["samerica", "africa", "oceania"] },
  { id: "return", title: "出發再出發", desc: "離開起點後，再次回到起點城市", points: 18, season: [], kind: "returnHome" },
];

export const events = [
  { id: "carnival", title: "遇上當地嘉年華", text: "主辦單位看中你的旅途，贊助 200 元。", mode: "ack" },
  { id: "luggage", title: "行李遺失", text: "行李去了別的航線。可支付 150 元加急尋回，或暫停一回合。持有「免除延誤」也可化解。", mode: "luggage" },
  { id: "blog", title: "旅遊手記爆紅", text: "你的旅途短文被轉發，獲得 150 元，並抽一張旅遊體驗卡。", mode: "ack" },
  { id: "pickpocket", title: "扒手光顧", text: "口袋輕了一下，失去 120 元。幸好護照還在。", mode: "ack" },
  { id: "voucher", title: "景點招待券", text: "獲得一張免費深度遊券，下次打卡不用付錢。", mode: "ack" },
  { id: "upgrade", title: "航空公司升艙", text: "獲得 1 張萬用頭等艙機票。若機票已有 3 張，改發 120 元。", mode: "ack" },
  { id: "delay", title: "短途延誤", text: "下一次短途移動步數 −2（最少仍走 1 步）。可用「免除延誤」抵消。", mode: "delay" },
  { id: "souvenir", title: "手信剛好賣出", text: "你把多帶的手信讓給同路人，收回 250 元。", mode: "ack" },
  { id: "festival", title: "街頭音樂節", text: "同一大洲的所有旅客各獲得 80 元，當然包括你。", mode: "ack" },
  { id: "guide", title: "熱心路人", text: "一位本地人塞給你一張「免除延誤」。", mode: "ack" },
  { id: "market", title: "跳蚤市場撿寶", text: "你挖到一張「景點折扣」。體驗卡已滿的話，改得 80 元。", mode: "ack" },
  { id: "storm", title: "突來陣雨", text: "你就近躲雨，臨時開支 80 元。身上不夠就付到光。", mode: "ack" },
];

function q(id, nodes, question, options, answer) {
  return { id, nodes, q: question, options, answer };
}

export const quizzes = [
  q("sel1", ["sel"], "首爾是哪個國家的首都？", ["日本", "韓國", "泰國", "越南"], 1),
  q("sel2", ["sel"], "韓國的文字系統叫什麼？", ["假名", "諺文", "簡化字", "泰文"], 1),
  q("sel3", ["sel"], "「泡菜」是哪裡的代表食物？", ["日本", "泰國", "韓國", "越南"], 2),
  q("sel4", ["sel"], "韓國的貨幣是？", ["日元", "人民幣", "韓元", "銖"], 2),

  q("ams1", ["ams"], "阿姆斯特丹以哪種水道景觀聞名？", ["運河", "峽灣", "瀑布", "沙漠"], 0),
  q("ams2", ["ams"], "阿姆斯特丹是哪個國家的首都？", ["比利時", "丹麥", "荷蘭", "瑞士"], 2),
  q("ams3", ["ams"], "荷蘭常見的傳統木鞋，主要用什麼做成？", ["木材", "陶瓷", "玻璃", "橡膠"], 0),
  q("ams4", ["ams"], "梵谷是哪一國的畫家？", ["法國", "荷蘭", "意大利", "西班牙"], 1),

  q("yyz1", ["yyz"], "多倫多是哪個國家的城市？", ["美國", "加拿大", "英國", "澳洲"], 1),
  q("yyz2", ["yyz"], "多倫多地標 CN Tower 是一座什麼？", ["燈塔", "電視塔", "鐘樓", "橋樑"], 1),
  q("yyz3", ["yyz"], "加拿大國旗中央是哪種葉子？", ["橡葉", "楓葉", "棕櫚葉", "銀杏葉"], 1),
  q("yyz4", ["yyz"], "加拿大的官方語言除了英語，還有？", ["法語", "西班牙語", "德語", "日語"], 0),

  q("lim1", ["lim"], "利馬是哪個國家的首都？", ["巴西", "智利", "秘魯", "阿根廷"], 2),
  q("lim2", ["lim"], "馬丘比丘這座印加古蹟位於哪個國家？", ["墨西哥", "秘魯", "埃及", "希臘"], 1),
  q("lim3", ["lim"], "秘魯位於哪個大洲？", ["歐洲", "非洲", "南美洲", "大洋洲"], 2),
  q("lim4", ["lim"], "羊駝最常見於南美洲的哪一帶？", ["安第斯山區", "撒哈拉", "阿爾卑斯山", "喜馬拉雅山"], 0),

  q("nbo1", ["nbo"], "內羅畢是哪個國家的首都？", ["肯亞", "埃及", "摩洛哥", "尼日利亞"], 0),
  q("nbo2", ["nbo"], "肯亞最著名的旅遊體驗是？", ["極光", "野生動物之旅", "滑雪", "葡萄酒莊"], 1),
  q("nbo3", ["nbo"], "內羅畢位於哪個大洲？", ["亞洲", "歐洲", "非洲", "南美洲"], 2),
  q("nbo4", ["nbo"], "肯亞位於非洲的哪一區？", ["北非", "西非", "東非", "中非"], 2),

  q("nan1", ["nan"], "斐濟位於哪一個大洋？", ["大西洋", "印度洋", "太平洋", "北冰洋"], 2),
  q("nan2", ["nan"], "斐濟的首都是？", ["悉尼", "奧克蘭", "蘇瓦", "惠靈頓"], 2),
  q("nan3", ["nan"], "斐濟在地理上主要是？", ["單一沙漠", "群島", "內陸高原", "冰原"], 1),
  q("nan4", ["nan"], "斐濟海域最著名的自然景觀之一是？", ["珊瑚礁", "冰川", "大峽谷", "紅木林"], 0),
];

const nodeById = new Map(nodes.map((n) => [n.id, n]));
const taskById = new Map(taskTemplates.map((t) => [t.id, t]));

export function getNode(id) {
  return nodeById.get(id);
}

export function getTaskTemplate(id) {
  return taskById.get(id);
}

export function expInfo(kind) {
  return EXPERIENCES.find((e) => e.kind === kind);
}

export function tagLabel(tag) {
  return {
    city: "特色城市",
    food: "美食",
    quiz: "問答",
    event: "事件",
    airport: "機場",
    hub: "樞紐",
  }[tag] || tag;
}

function pairKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function validateData() {
  const ids = nodes.map((n) => n.id);
  if (new Set(ids).size !== ids.length) throw new Error("duplicate node id");
  for (const [a, b] of [...shortEdges, ...flightEdges]) {
    if (!nodeById.has(a) || !nodeById.has(b) || a === b) throw new Error(`bad edge ${a}-${b}`);
  }
  const bridgeSet = new Set(bridges.map(([a, b]) => pairKey(a, b)));
  for (const [a, b] of shortEdges) {
    const cross = getNode(a).continent !== getNode(b).continent;
    const isBridge = bridgeSet.has(pairKey(a, b));
    if (cross !== isBridge) throw new Error(`bridge mismatch ${a}-${b}`);
  }
  for (const [a, b] of flightEdges) {
    const na = getNode(a);
    const nb = getNode(b);
    if (!na.tags.includes("airport") || !nb.tags.includes("airport")) throw new Error(`flight not airport ${a}-${b}`);
    if (na.continent === nb.continent) throw new Error(`flight same continent ${a}-${b}`);
  }
  for (const id of START_HUBS) {
    const n = getNode(id);
    if (!n?.tags.includes("airport") || !n.tags.includes("city")) throw new Error(`bad hub ${id}`);
  }
  const taskIds = taskTemplates.map((t) => t.id);
  if (new Set(taskIds).size !== taskIds.length) throw new Error("duplicate task");
  for (const t of taskTemplates) {
    if (t.points < 15 || t.points > 30) throw new Error(`task points ${t.id}`);
  }
  for (const n of nodes) {
    if (n.tags.includes("quiz")) {
      const count = quizzes.filter((item) => item.nodes.includes(n.id)).length;
      if (count < 3) throw new Error(`few quizzes ${n.id}`);
    }
  }
  for (const item of quizzes) {
    if (item.options.length !== 4 || item.answer < 0 || item.answer > 3) throw new Error(`bad quiz ${item.id}`);
  }
  const eventIds = events.map((e) => e.id);
  if (new Set(eventIds).size !== eventIds.length) throw new Error("duplicate event");
}

validateData();
