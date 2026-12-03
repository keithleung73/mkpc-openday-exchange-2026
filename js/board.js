/* 桌遊地圖、任務、事件、問答。城市與事實只來自 MKPC_TOURS，不新增未有目的地。 */
(function (root) {
  "use strict";

  var regions = {
    south: { id: "south", name: "華南", required: true },
    east: { id: "east", name: "華東／華中", required: true },
    northeast: { id: "northeast", name: "東北", required: true },
    japan: { id: "japan", name: "日本", required: true },
    taiwan: { id: "taiwan", name: "台灣", required: true },
    uk: { id: "uk", name: "英國", required: true },
    korea: { id: "korea", name: "韓國", required: false },
    usa: { id: "usa", name: "美國", required: false },
    indonesia: { id: "indonesia", name: "印尼", required: false }
  };

  var nodes = [
    {
      id: "hongkong",
      name: "香港",
      short: "香港",
      type: "airport",
      airport: true,
      region: null,
      optional: false,
      x: 54,
      y: 72,
      tourIds: [],
      stampLabel: "",
      blurb: "由香港出發。香港係國際機場格，可以由呢度坐長途航班。",
      isStart: true
    },
    {
      id: "shenzhen",
      name: "深圳",
      short: "深圳",
      type: "city",
      airport: false,
      region: "south",
      optional: false,
      x: 63,
      y: 62,
      tourIds: ["sz-band", "sz-guangming", "sz-drone"],
      stampLabel: "深圳",
      extraNote: "銀樂隊少青團同光明姊妹學校共用呢一格；深圳無人機培訓亦喺呢度。"
    },
    {
      id: "guangzhou",
      name: "廣州增城",
      short: "廣州",
      type: "city",
      airport: false,
      region: "south",
      optional: false,
      x: 49,
      y: 56,
      tourIds: ["gz-zengcheng", "gz-maker"],
      stampLabel: "廣州增城",
      extraNote: "廣州 Maker Fair 同主線廣州增城共用呢一格。"
    },
    {
      id: "qingyuan",
      name: "清遠",
      short: "清遠",
      type: "city",
      airport: false,
      region: "south",
      optional: false,
      x: 40,
      y: 49,
      tourIds: ["qingyuan"],
      stampLabel: "清遠"
    },
    {
      id: "fuzhou",
      name: "福州",
      short: "福州",
      type: "city",
      airport: false,
      region: "south",
      optional: false,
      x: 70,
      y: 50,
      tourIds: ["fuzhou"],
      stampLabel: "福州"
    },
    {
      id: "shanghai",
      name: "上海",
      short: "上海",
      type: "city",
      airport: false,
      region: "east",
      optional: false,
      x: 76,
      y: 33,
      tourIds: ["shanghai"],
      stampLabel: "上海"
    },
    {
      id: "zhangjiagang",
      name: "張家港",
      short: "張家港",
      type: "city",
      airport: false,
      region: "east",
      optional: false,
      x: 65,
      y: 27,
      tourIds: ["zhangjiagang"],
      stampLabel: "張家港"
    },
    {
      id: "changsha",
      name: "長沙",
      short: "長沙",
      type: "city",
      airport: false,
      region: "east",
      optional: false,
      x: 48,
      y: 38,
      tourIds: ["changsha"],
      stampLabel: "長沙"
    },
    {
      id: "shenyang",
      name: "瀋陽",
      short: "瀋陽",
      type: "city",
      airport: false,
      region: "northeast",
      optional: false,
      x: 62,
      y: 13,
      tourIds: ["shenyang"],
      stampLabel: "瀋陽"
    },
    {
      id: "changchun",
      name: "長春",
      short: "長春",
      type: "city",
      airport: false,
      region: "northeast",
      optional: false,
      x: 72,
      y: 11,
      tourIds: ["harbin-changchun"],
      stampLabel: "長春",
      extraNote: "「哈爾濱、長春的歷史文化及經濟發展探索之旅」會去哈爾濱同長春兩座城市。"
    },
    {
      id: "harbin",
      name: "哈爾濱",
      short: "哈爾濱",
      type: "city",
      airport: false,
      region: "northeast",
      optional: false,
      x: 82,
      y: 8,
      tourIds: ["harbin-changchun"],
      stampLabel: "哈爾濱",
      extraNote: "「哈爾濱、長春的歷史文化及經濟發展探索之旅」會去哈爾濱同長春兩座城市。"
    },
    {
      id: "taiwan",
      name: "台灣",
      short: "台灣",
      type: "city",
      airport: false,
      region: "taiwan",
      optional: false,
      x: 88,
      y: 58,
      tourIds: ["taiwan"],
      stampLabel: "台灣"
    },
    {
      id: "taipei",
      name: "台北",
      short: "台北",
      type: "city",
      airport: false,
      region: "taiwan",
      optional: true,
      x: 91,
      y: 49,
      tourIds: ["taipei-maker"],
      stampLabel: "台北",
      extraNote: "台北 Maker Fair 屬比賽／展覽加碼格，印章計入台灣地區（同區不重複）。"
    },
    {
      id: "nagoya",
      name: "名古屋",
      short: "名古屋",
      type: "city",
      airport: true,
      region: "japan",
      optional: false,
      x: 94,
      y: 30,
      tourIds: ["nagoya"],
      stampLabel: "名古屋"
    },
    {
      id: "uk",
      name: "英國",
      short: "英國",
      type: "city",
      airport: true,
      region: "uk",
      optional: false,
      x: 10,
      y: 22,
      tourIds: ["bett-uk"],
      stampLabel: "英國 BETT"
    },
    {
      id: "seoul",
      name: "首爾",
      short: "首爾",
      type: "city",
      airport: true,
      region: "korea",
      optional: true,
      x: 88,
      y: 20,
      tourIds: ["seoul-maker"],
      stampLabel: "首爾",
      extraNote: "韓國首爾 MAKER FAIRE 屬比賽／展覽加碼格，印章加分但不計入結束所需地區。"
    },
    {
      id: "usa",
      name: "USA",
      short: "USA",
      type: "city",
      airport: true,
      region: "usa",
      optional: true,
      x: 8,
      y: 48,
      tourIds: ["hackmit-usa"],
      stampLabel: "HackMIT",
      extraNote: "HackMIT, USA 屬比賽／展覽加碼格，印章加分但不計入結束所需地區。"
    },
    {
      id: "indonesia",
      name: "印尼",
      short: "印尼",
      type: "city",
      airport: true,
      region: "indonesia",
      optional: true,
      x: 78,
      y: 88,
      tourIds: ["id-science-oct", "id-science-dec"],
      stampLabel: "印尼",
      extraNote: "印尼學生科學比賽十月團同十二月團共用呢一格；印章加分但不計入結束所需地區。"
    },
    {
      id: "taste-delta",
      name: "海岸美食體驗",
      short: "美食",
      type: "food",
      airport: false,
      region: null,
      optional: false,
      x: 44,
      y: 66,
      tourIds: [],
      stampLabel: "",
      blurb: "沿途美食／文化體驗格。可以花 100 元換一張旅遊體驗卡。"
    },
    {
      id: "event-pearl",
      name: "沿途見聞",
      short: "見聞",
      type: "event",
      airport: false,
      region: null,
      optional: false,
      x: 72,
      y: 68,
      tourIds: [],
      stampLabel: "",
      blurb: "突發事件格。抽一張泛用旅遊事件卡。"
    },
    {
      id: "taste-south",
      name: "沿途美食",
      short: "美食",
      type: "food",
      airport: false,
      region: null,
      optional: false,
      x: 58,
      y: 50,
      tourIds: [],
      stampLabel: "",
      blurb: "沿途美食／文化體驗格。可以花 100 元換一張旅遊體驗卡。"
    },
    {
      id: "quiz-east",
      name: "文化問答站",
      short: "問答",
      type: "quiz",
      airport: false,
      region: null,
      optional: false,
      x: 84,
      y: 40,
      tourIds: [],
      stampLabel: "",
      blurb: "文化問答格。限時 15 秒，題目只問官方行程事實。"
    },
    {
      id: "event-strait",
      name: "短途見聞",
      short: "見聞",
      type: "event",
      airport: false,
      region: null,
      optional: false,
      x: 84,
      y: 48,
      tourIds: [],
      stampLabel: "",
      blurb: "突發事件格。抽一張泛用旅遊事件卡。"
    },
    {
      id: "hub-north",
      name: "北上轉運站",
      short: "轉運",
      type: "transit",
      airport: false,
      region: null,
      optional: false,
      x: 70,
      y: 20,
      tourIds: [],
      stampLabel: "",
      blurb: "跨國轉運站。可以花 100 元更換手中一張任務卡。"
    }
  ];

  /* 陸路／短途：大中華同鄰近亞洲示意連接。日本、英國、韓、美、印尼唔連陸路。 */
  var landEdges = [
    ["hongkong", "shenzhen"],
    ["hongkong", "taste-delta"],
    ["taste-delta", "guangzhou"],
    ["shenzhen", "event-pearl"],
    ["shenzhen", "guangzhou"],
    ["guangzhou", "qingyuan"],
    ["guangzhou", "taste-south"],
    ["taste-south", "fuzhou"],
    ["shenzhen", "fuzhou"],
    ["fuzhou", "shanghai"],
    ["shanghai", "quiz-east"],
    ["shanghai", "zhangjiagang"],
    ["shanghai", "changsha"],
    ["shanghai", "event-strait"],
    ["zhangjiagang", "event-strait"],
    ["event-strait", "taiwan"],
    ["taiwan", "taipei"],
    ["shanghai", "hub-north"],
    ["zhangjiagang", "hub-north"],
    ["hub-north", "shenyang"],
    ["shenyang", "changchun"],
    ["changchun", "harbin"]
  ];

  /* 長途航班：必須由國際機場格出發。香港連往各地；名古屋同首爾相連。 */
  var airEdges = [
    ["hongkong", "nagoya"],
    ["hongkong", "uk"],
    ["hongkong", "seoul"],
    ["hongkong", "usa"],
    ["hongkong", "indonesia"],
    ["nagoya", "seoul"],
    ["nagoya", "uk"]
  ];

  var missions = [
    {
      id: "south2",
      title: "華南走走",
      text: "造訪任意 2 個華南城市（深圳、廣州、清遠、福州）。",
      points: 15,
      regions: ["south"],
      check: function (p, api) {
        return api.countVisited(p, ["shenzhen", "guangzhou", "qingyuan", "fuzhou"]) >= 2;
      }
    },
    {
      id: "sz-sh",
      title: "深滬聯線",
      text: "造訪深圳同上海。",
      points: 15,
      regions: ["south", "east"],
      check: function (p, api) {
        return api.visited(p, "shenzhen") && api.visited(p, "shanghai");
      }
    },
    {
      id: "first-checkin",
      title: "第一次打卡",
      text: "進行一次深度遊打卡。",
      points: 15,
      regions: [],
      check: function (p, api) {
        return api.checkedInCount(p) >= 1;
      }
    },
    {
      id: "visit-fuzhou",
      title: "福州之旅",
      text: "造訪福州。",
      points: 15,
      regions: ["south"],
      check: function (p, api) {
        return api.visited(p, "fuzhou");
      }
    },
    {
      id: "get-exp",
      title: "美食旅客",
      text: "獲得一張旅遊體驗卡。",
      points: 15,
      regions: [],
      check: function (p) {
        return p.expEver >= 1;
      }
    },
    {
      id: "sz-or-gz",
      title: "珠江口走走",
      text: "造訪深圳或廣州增城。",
      points: 15,
      regions: ["south"],
      check: function (p, api) {
        return api.visited(p, "shenzhen") || api.visited(p, "guangzhou");
      }
    },
    {
      id: "ne2",
      title: "東北雙城",
      text: "造訪任意 2 個東北城市（哈爾濱、長春、瀋陽）。",
      points: 20,
      regions: ["northeast"],
      check: function (p, api) {
        return api.countVisited(p, ["harbin", "changchun", "shenyang"]) >= 2;
      }
    },
    {
      id: "sh-cs",
      title: "滬湘之旅",
      text: "造訪上海同長沙。",
      points: 20,
      regions: ["east"],
      check: function (p, api) {
        return api.visited(p, "shanghai") && api.visited(p, "changsha");
      }
    },
    {
      id: "tw-east",
      title: "兩岸短途",
      text: "造訪台灣，並造訪上海或張家港。",
      points: 20,
      regions: ["taiwan", "east"],
      check: function (p, api) {
        return api.visited(p, "taiwan") && (api.visited(p, "shanghai") || api.visited(p, "zhangjiagang"));
      }
    },
    {
      id: "use-air",
      title: "長途啟航",
      text: "使用一次長途航班。",
      points: 20,
      regions: [],
      check: function (p) {
        return p.usedFlight;
      }
    },
    {
      id: "sz-gz",
      title: "深穗聯線",
      text: "造訪深圳同廣州增城。",
      points: 20,
      regions: ["south"],
      check: function (p, api) {
        return api.visited(p, "shenzhen") && api.visited(p, "guangzhou");
      }
    },
    {
      id: "qy-check",
      title: "清遠自然",
      text: "造訪清遠，並完成深度遊打卡。",
      points: 20,
      regions: ["south"],
      check: function (p, api) {
        return api.visited(p, "qingyuan") && api.checkedIn(p, "qingyuan");
      }
    },
    {
      id: "food-streak",
      title: "連續美食",
      text: "連續兩回合觸發美食體驗。",
      points: 20,
      regions: [],
      check: function (p) {
        return p.foodStreakDone;
      }
    },
    {
      id: "jp-uk",
      title: "日英打卡",
      text: "在日本同英國各打卡一次。",
      points: 30,
      regions: ["japan", "uk"],
      check: function (p, api) {
        return api.checkedIn(p, "nagoya") && api.checkedIn(p, "uk");
      }
    },
    {
      id: "south-east-stamps",
      title: "南北印章",
      text: "集齊華南同華東／華中護照印章。",
      points: 30,
      regions: ["south", "east"],
      check: function (p) {
        return !!(p.stamps.south && p.stamps.east);
      }
    },
    {
      id: "three-regions",
      title: "三區足跡",
      text: "造訪 3 個不同所需地區嘅城市。",
      points: 30,
      regions: [],
      check: function (p, api) {
        return api.requiredRegionsVisited(p) >= 3;
      }
    }
  ];

  var experiences = [
    { id: "step2", name: "加步卡", text: "下次陸上／短途移動步數 +2" },
    { id: "nodelay", name: "準時卡", text: "免除一次延誤" }
  ];

  var events = [
    {
      id: "carnival",
      title: "嘉年華贊助",
      text: "當地嘉年華請你做小嘉賓，旅遊基金 +200 元。",
      apply: function (p) {
        p.fund += 200;
        return { money: 200 };
      }
    },
    {
      id: "delay",
      title: "行李延誤",
      text: "行李延誤喇。可以付 150 元即刻取回，或者停一回合。",
      choice: true,
      applyChoice: function (p, choice, api) {
        if (choice === "card" && api.hasExp(p, "nodelay")) {
          api.spendExp(p, "nodelay");
          return { message: "已使用準時卡，免除延誤。" };
        }
        if (choice === "pay" && p.fund >= 150) {
          p.fund -= 150;
          return { money: -150, message: "已付 150 元，繼續旅程。" };
        }
        p.delayed = true;
        return { message: "下回合會停一轉。" };
      }
    },
    {
      id: "sunny",
      title: "晴朗天氣",
      text: "天氣特別好，你獲得一張加步卡（下次移動步數 +2）。",
      apply: function (p, api) {
        api.grantExp(p, "step2");
        return { exp: "step2" };
      }
    },
    {
      id: "souvenir",
      title: "紀念品小花費",
      text: "買咗少少紀念品。旅遊基金最多扣 100 元（不足則用剩低嘅錢）。",
      apply: function (p) {
        var pay = Math.min(100, p.fund);
        p.fund -= pay;
        return { money: -pay };
      }
    },
    {
      id: "ticket-gift",
      title: "遇上熱心旅客",
      text: "有旅客轉讓多餘機票，你獲得一張萬用頭等艙機票。",
      apply: function (p) {
        p.tickets += 1;
        return { tickets: 1 };
      }
    },
    {
      id: "welcome",
      title: "當地歡迎禮",
      text: "接待處送上歡迎禮，旅遊基金 +100 元。",
      apply: function (p) {
        p.fund += 100;
        return { money: 100 };
      }
    },
    {
      id: "journal",
      title: "旅行日記受歡迎",
      text: "你嘅旅行筆記寫得好，旅遊基金 +150 元。",
      apply: function (p) {
        p.fund += 150;
        return { money: 150 };
      }
    },
    {
      id: "volunteer",
      title: "義工幫忙",
      text: "義工幫你重新計劃行程，可以免費更換手中一張任務卡。",
      choice: true,
      freeSwap: true,
      applyChoice: function (p, choice, api) {
        if (choice === "skip") return { message: "你選擇保持原有任務卡。" };
        if (typeof choice === "number") {
          api.swapMission(p, choice, 0);
          return { message: "已免費更換任務卡。" };
        }
        return { message: "你選擇保持原有任務卡。" };
      }
    },
    {
      id: "overweight",
      title: "手提行李偏重",
      text: "要補付手續費，旅遊基金最多扣 150 元（不足則用剩低嘅錢）。",
      apply: function (p) {
        var pay = Math.min(150, p.fund);
        p.fund -= pay;
        return { money: -pay };
      }
    }
  ];

  /* 問答只用不 tours.js 已公開事實：官方團名、城市、國家／地區、已公開日期、活動性質。 */
  var quizzes = [
    {
      id: "q-nagoya-where",
      q: "「名古屋自主學習考察團」喺邊度？",
      options: ["日本", "韓國", "英國"],
      answer: "日本",
      hint: "名古屋喺日本。",
      source: "main.nagoya"
    },
    {
      id: "q-fuzhou-where",
      q: "福州姊妹學校足球隊交流活動，福州喺邊度？",
      options: ["中國福建", "英國", "美國"],
      answer: "中國福建",
      hint: "福州喺中國福建。",
      source: "main.fuzhou"
    },
    {
      id: "q-bett-country",
      q: "「英國 BETT show」喺邊個國家舉辦？",
      options: ["英國", "日本", "韓國"],
      answer: "英國",
      hint: "BETT show 喺英國舉行。",
      source: "main.bett-uk"
    },
    {
      id: "q-harbin-region",
      q: "「哈爾濱、長春的歷史文化及經濟發展探索之旅」去邊個地區？",
      options: ["中國東北", "英國", "日本"],
      answer: "中國東北",
      hint: "哈爾濱同長春都喺中國東北。",
      source: "main.harbin-changchun"
    },
    {
      id: "q-zhangjiagang",
      q: "「張家港 Steam會議」喺邊度舉行？",
      options: ["中國江蘇", "英國", "美國"],
      answer: "中國江蘇",
      hint: "張家港喺中國江蘇。",
      source: "main.zhangjiagang"
    },
    {
      id: "q-qingyuan",
      q: "「清遠自然探索文化團」嘅清遠喺邊度？",
      options: ["中國廣東", "日本", "英國"],
      answer: "中國廣東",
      hint: "清遠喺中國廣東。",
      source: "main.qingyuan"
    },
    {
      id: "q-gz-zengcheng",
      q: "「廣州增城姊妹學校交流活動」去邊度？",
      options: ["廣州增城", "英國", "美國"],
      answer: "廣州增城",
      hint: "呢個交流活動去廣州增城。",
      source: "main.gz-zengcheng"
    },
    {
      id: "q-shenyang",
      q: "「九一八事變95周年」— 瀋陽歷史文化探索之旅去邊個城市？",
      options: ["瀋陽", "名古屋", "倫敦"],
      answer: "瀋陽",
      hint: "呢個交流團去瀋陽。",
      source: "main.shenyang"
    },
    {
      id: "q-shanghai",
      q: "「公民科、S5上海團」去邊度？",
      options: ["上海", "英國", "印尼"],
      answer: "上海",
      hint: "呢個交流團去上海。",
      source: "main.shanghai"
    },
    {
      id: "q-changsha",
      q: "「公民科、S4 IAL長沙團」，長沙喺邊度？",
      options: ["中國湖南", "日本", "韓國"],
      answer: "中國湖南",
      hint: "長沙喺中國湖南。",
      source: "main.changsha"
    },
    {
      id: "q-taiwan",
      q: "「台灣閱讀及歷史文化交流團」去邊度？",
      options: ["台灣", "英國", "美國"],
      answer: "台灣",
      hint: "呢個交流團去台灣。",
      source: "main.taiwan"
    },
    {
      id: "q-sz-band",
      q: "「銀樂隊少青團」去邊個城市交流？",
      options: ["深圳", "名古屋", "英國"],
      answer: "深圳",
      hint: "銀樂隊少青團去深圳交流。",
      source: "main.sz-band"
    },
    {
      id: "q-seoul",
      q: "「韓國首爾 MAKER FAIRE」喺邊度？",
      options: ["韓國", "英國", "美國"],
      answer: "韓國",
      hint: "首爾喺韓國。",
      source: "it.seoul-maker"
    },
    {
      id: "q-hackmit",
      q: "「HackMIT, USA」係喺邊個國家舉行？",
      options: ["美國", "日本", "英國"],
      answer: "美國",
      hint: "HackMIT 喺美國舉行。",
      source: "it.hackmit-usa"
    },
    {
      id: "q-indonesia",
      q: "「印尼 學生科學比賽」喺邊度舉行？",
      options: ["印尼", "英國", "日本"],
      answer: "印尼",
      hint: "呢個比賽喺印尼舉行。",
      source: "it.id-science-oct"
    },
    {
      id: "q-taipei-maker",
      q: "「台北 Maker Fair」喺邊度舉行？",
      options: ["台灣台北", "英國", "美國"],
      answer: "台灣台北",
      hint: "台北 Maker Fair 喺台灣台北舉行。",
      source: "it.taipei-maker"
    },
    {
      id: "q-gz-maker-kind",
      q: "「廣州 Maker Fair」係咩類型活動？",
      options: ["IT 展覽", "足球比賽", "音樂會"],
      answer: "IT 展覽",
      hint: "廣州 Maker Fair 係 IT 展覽。",
      source: "it.gz-maker"
    },
    {
      id: "q-bett-year",
      q: "「英國 BETT show」呢次行程嘅公開日期係邊一年？",
      options: ["2027年", "2025年", "2024年"],
      answer: "2027年",
      hint: "公開日期係 2027年1月17日至27日。",
      source: "main.bett-uk"
    },
    {
      id: "q-harbin-month",
      q: "哈爾濱、長春交流團係 2026 年幾月出發？",
      options: ["11月", "3月", "8月"],
      answer: "11月",
      hint: "公開日期係 2026年11月27日至12月1日。",
      source: "main.harbin-changchun"
    },
    {
      id: "q-sz-guangming",
      q: "「深圳光明姊妹學校交流」喺邊度舉行？",
      options: ["深圳", "英國", "印尼"],
      answer: "深圳",
      hint: "呢個交流喺深圳舉行。",
      source: "main.sz-guangming"
    }
  ];

  var ratings = [
    { id: "explorer", name: "城市探險家", min: 0, text: "你已經踏出第一步，見識過交流地圖上嘅城市！" },
    { id: "trainee", name: "航線見習者", min: 50, text: "航線計劃得不錯，任務同印章都有收穫。" },
    { id: "globetrotter", name: "環球學習旅者", min: 80, text: "印章、任務同旅費運用都好出色，真棒！" }
  ];

  var CHECKIN_COST = 200;
  var FLIGHT_COST = 300;
  var FOOD_COST = 100;
  var SWAP_COST = 100;
  var DELAY_COST = 150;
  var PHOTO_BONUS = 100;
  var STAMP_POINTS = 10;
  var FUND_PER_POINT = 200;
  var START_FUND = 1000;
  var START_TICKETS = 1;
  var HAND_SIZE = 3;
  var MAX_ROUNDS = 8;
  var PEAK_EVERY = 3;
  var QUIZ_SECONDS = 15;
  var QUIZ_REWARD = 300;
  var PEAK_MISSION_BONUS = 5;

  root.MKPC_BOARD = {
    regions: regions,
    nodes: nodes,
    landEdges: landEdges,
    airEdges: airEdges,
    missions: missions,
    experiences: experiences,
    events: events,
    quizzes: quizzes,
    ratings: ratings,
    constants: {
      CHECKIN_COST: CHECKIN_COST,
      FLIGHT_COST: FLIGHT_COST,
      FOOD_COST: FOOD_COST,
      SWAP_COST: SWAP_COST,
      DELAY_COST: DELAY_COST,
      PHOTO_BONUS: PHOTO_BONUS,
      STAMP_POINTS: STAMP_POINTS,
      FUND_PER_POINT: FUND_PER_POINT,
      START_FUND: START_FUND,
      START_TICKETS: START_TICKETS,
      HAND_SIZE: HAND_SIZE,
      MAX_ROUNDS: MAX_ROUNDS,
      PEAK_EVERY: PEAK_EVERY,
      QUIZ_SECONDS: QUIZ_SECONDS,
      QUIZ_REWARD: QUIZ_REWARD,
      PEAK_MISSION_BONUS: PEAK_MISSION_BONUS
    }
  };
})(typeof window !== "undefined" ? window : global);
