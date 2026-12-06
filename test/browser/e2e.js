// Full scenario with the mock service: node test/browser/e2e.js [ru-RU]
// Needs an installed Chrome (or Edge: set BROWSER_CHANNEL=msedge) and internet access (UI5 from the CDN)
const { chromium } = require("playwright-core");
const path = require("path");
const PORT = "8088";
const srv = require("child_process").spawn(process.execPath, [path.join(__dirname, "..", "server.js"), PORT]);
const launch = () => chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
const BASE = "http://localhost:" + PORT + "/index.html";
const SHOTS = path.join(__dirname, "shots");
require("fs").mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (b, s, extra) => { if (!b) fails++; console.log((b ? "ok   " : "FAIL ") + s + (b || extra === undefined ? "" : " -> " + JSON.stringify(extra))); };
(async () => {
  await new Promise(r => setTimeout(r, 1500));
  const b = await launch();
  const p = await b.newPage({ viewport: { width: 1600, height: 950 }, locale: process.argv[2] || "en-US" });
  p.on("console", m => { const t = m.text(); if (m.type() === "error" && !/unload|404|favicon/.test(t)) console.log("  CONSOLE", t.slice(0, 400)); });
  p.on("pageerror", e => console.log("  PAGEERR", e.message.slice(0, 400)));
  const store = (f, a) => p.evaluate(([f, a]) => { const c = sap.ui.require("sap/ui/core/Component").registry ? Object.values(sap.ui.require("sap/ui/core/Component").registry.all()).find(o => o.getStore) : null; return new Function("s", "a", "return " + f)(c.getStore(), a); }, [f, a]);
  const wait = ms => p.waitForTimeout(ms);
  const shot = n => p.screenshot({ path: path.join(SHOTS, n + ".png") });

  await p.goto(BASE);
  await p.waitForSelector("text=ZPT (2)", { timeout: 60000 });
  await wait(800);
  const RU = !!process.argv[2];
  const tabs = p.locator(".sapMITBFilter:visible, .sapMITBItem:visible");
  ok((await tabs.allInnerTexts()).map(x => x.replace(/[^A-Za-zА-Яа-я]/g, "")).join() === (RU ? "Дерево,Недавние,Все" : "Tree,Recent,All"), "tabs", await tabs.allInnerTexts());
  ok(await p.locator("[id$='options--tabs'] .sapMITBFilterIcon:visible, [id$='options--tabs'] .sapMITBFilter .sapUiIcon:visible").count() >= 3, "icons of tabs");
  await tabs.nth(1).click(); await wait(500);
  ok(await p.locator("[id$='options--recent'] li.sapMLIB:not(.sapMListNoData)").count() === 0, "nothing was opened yet");
  await tabs.nth(2).click(); await wait(500);
  const all = () => p.locator("[id$='options--list'] li").allInnerTexts().then(a => a.map(x => x.replace(/\s+/g, " ").trim()));
  ok((await all())[1] === "$TMP STRUCT_OPT Demo of ZAQO_TESTER" && (await all())[3] === "ZPT_002 MAIN", "list without groups", await all());
  // sort + group
  await p.locator("button[id$='options--sort']").click(); await wait(900);
  await p.locator(".sapMDialog li:visible", { hasText: RU ? "По настройке" : "By option" }).click(); await wait(300);
  await p.locator(".sapMDialog button:visible", { hasText: /^(OK|ОК)$/ }).click(); await wait(900);
  ok((await all())[0] === "ZPT_003 DEFAULT Time management", "sorted by option", await all());
  await p.locator("button[id$='options--group']").click(); await wait(900);
  await p.locator(".sapMDialog li:visible", { hasText: RU ? "Папка пакетов" : "Package folder" }).click(); await wait(300);
  await p.locator(".sapMDialog button:visible", { hasText: /^(OK|ОК)$/ }).click(); await wait(900);
  ok((await all()).slice(6, 9).join("|") === "ZPT|ZPT_003 DEFAULT Time management|ZPT_002 MAIN", "grouped by folder", await all());
  await shot("1b_group");
  // filter
  await p.locator("button[id$='options--filter']").click(); await wait(900);
  await p.locator(".sapMDialog li:visible", { hasText: RU ? "Статус" : "Status" }).click(); await wait(900);
  await p.locator(".sapMDialog li:visible", { hasText: RU ? "Заблокированные" : "Locked" }).last().click(); await wait(400);
  await p.locator(".sapMDialog button:visible", { hasText: /^(OK|ОК)$/ }).click(); await wait(900);
  ok((await all()).join("|") === "ZVIEW|ZVIEW READ_ONLY Without authorization", "filter: locked", await all());
  ok(await p.locator("[id$='options--filterInfo']:visible").count() === 1, "filter is shown");
  await shot("1c_filter");
  await p.locator("[id$='options--filterInfo'] .sapUiIcon").first().click(); await wait(700);
  ok(await p.locator(".sapMDialog:visible").count() === 0 && (await all()).length === 13, "filter is cleared", await all());
  await p.evaluate(() => localStorage.removeItem("zaqo.ui5.list"));
  await p.reload(); await p.waitForSelector("text=STRUCT_OPT", { timeout: 60000 }); await wait(700);
  ok((await all()).length === 7, "the last tab is opened again", await all());
  ok(await p.locator(".sapMList li.sapMLIB:not(.sapMGHLI):not(.sapMListNoData)").count() === 7, "7 options");
  await shot("1_list");
  await p.fill("input[type=search]", "with_t"); await wait(500);
  ok(await p.locator(".sapMList li.sapMLIB:not(.sapMGHLI):not(.sapMListNoData)").count() === 1, "filter", await p.locator(".sapMList li.sapMLIB:not(.sapMGHLI):not(.sapMListNoData)").count());
  await p.fill("input[type=search]", ""); await wait(400);

  // search in values
  await p.click("text=" + (process.argv[2] ? "В значениях" : "In values")); await wait(700);
  await p.fill("input[type=search]", "zimbabwe"); await p.keyboard.press("Enter"); await wait(800);
  ok(await p.locator(".sapMList li.sapMLIB:not(.sapMGHLI):not(.sapMListNoData)").count() === 3, "search in values", await p.locator(".sapMList li.sapMLIB:not(.sapMGHLI):not(.sapMListNoData)").count());
  await p.fill("input[type=search]", "nothing_xyz"); await p.keyboard.press("Enter"); await wait(800);
  ok(await p.locator(".sapMList li.sapMLIB:not(.sapMGHLI):not(.sapMListNoData)").count() === 0, "search in values: nothing");
  await p.fill("input[type=search]", ""); await p.keyboard.press("Enter"); await wait(800);

  await p.click("text=STRUCT_OPT"); await p.waitForSelector("text=ALLOWED_BUKRS", { timeout: 20000 }); await wait(1000);
  await shot("2_option");
  ok((await store("s.getModel().getProperty('/fields').length")) === 18, "18 fields");
  ok(!(await store("s.isDirty()")), "not dirty after open");
  ok(await p.locator("text={Not} supported").count() > 0, "braces in labels");

  const cell = n => p.locator("[id$='option--fields'] .sapMLIB", { hasText: n }).first();

  // ------------------------------------------------ history comparison
  const history = async n => { await cell(n).locator("button").last().click(); await p.waitForSelector(".sapMDialog:visible"); await wait(1200); };
  const dlg = p.locator(".sapMDialog:visible");
  const btn = x => dlg.locator("button[title^='" + x + "'], button[aria-label^='" + x + "']").first();
  const status = async () => (await dlg.locator("footer, .sapMDialogFooter").innerText()).replace(/\s+/g, " ");
  const nums = async () => ((await status()).match(/(≠|\+|−|↕|=) \D+\d+/g) || []).map(x => x[0] + x.match(/\d+/)[0]).join(" ");
  const pos = async () => (await dlg.locator(".zaqoDiffPosition").innerText()).match(/\d+/g).join("/");
  const pane = side => dlg.locator(".zaqoDiffPane[data-side=" + side + "]");
  const marks = async (side, c) => pane(side).locator("." + c).allInnerTexts().then(a => a.map(x => x.replace(/\s+/g, " ").trim()));

  await history("ALT_LAND_TEXT");
  ok((await nums()) === "≠3 +2 −1 ↕1 =257", "diff of a table: counts", await status());
  ok((await pos()) === "1/6", "diff: position", await pos());
  ok((await marks("new", "zaqoDiffAdded")).join("|").includes("AR"), "diff: added rows", await marks("new", "zaqoDiffAdded"));
  ok((await marks("old", "zaqoDiffRemoved")).join().includes("Removed country"), "diff: removed row");
  ok(await pane("old").locator(".zaqoDiffFiller").count() >= 2, "diff: fillers");
  await shot("h1_table");
  // the same line is on the same height
  const ys = await p.evaluate(() => ["old", "new"].map(s => Array.from(document.querySelectorAll(".zaqoDiffPane[data-side=" + s + "] .zaqoDiffRows > div")).map(e => Math.round(e.getBoundingClientRect().top)).join()));
  ok(ys[0] === ys[1] && ys[0].length > 50, "diff: aligned");
  await btn(RU ? "Следующее" : "Next").click(); await btn(RU ? "Следующее" : "Next").click(); await btn(RU ? "Следующее" : "Next").click(); await wait(500);
  ok((await pos()) === "4/6", "diff: next", await pos());
  ok((await pane("old").locator(".zaqoDiffCellChanged mark").allInnerTexts()).some(x => /Old/.test(x)), "diff: changed characters", await pane("old").locator("mark").allInnerTexts());
  await p.keyboard.press("Alt+PageUp"); await wait(300);
  ok((await pos()) === "3/6", "diff: Alt+PgUp", await pos());
  await p.keyboard.press("Control+Alt+PageDown"); await wait(300);
  ok((await pos()) === "6/6", "diff: last", await pos());
  await p.keyboard.press("Alt+PageDown"); await wait(300);
  ok((await pos()) === "1/6", "diff: wrap around", await pos());
  await p.keyboard.press("Alt+PageUp"); await wait(400);
  const tops = await p.evaluate(() => ["old", "new"].map(s => document.querySelector(".zaqoDiffPane[data-side=" + s + "]").scrollTop));
  ok(tops[0] > 1000 && tops[0] === tops[1], "diff: synchronized scrolling", tops);
  // scrolling of 1 side
  await p.evaluate(() => { document.querySelector(".zaqoDiffPane[data-side=new]").scrollTo(60, 400); }); await wait(400);
  ok((await p.evaluate(() => { const e = document.querySelector(".zaqoDiffPane[data-side=old]"); return e.scrollTop + "/" + e.scrollLeft; })) === "400/60", "diff: scroll of the other side");
  // nav bar
  const map = await dlg.locator(".zaqoDiffMap").boundingBox();
  await p.mouse.click(map.x + 10, map.y + map.height - 5); await wait(400);
  ok((await p.evaluate(() => document.querySelector(".zaqoDiffPane[data-side=old]").scrollTop)) > 4000, "diff: nav bar");
  // moved row: jump
  await pane("old").locator(".zaqoDiffMoved .zaqoDiffMark").click(); await wait(500);
  ok((await pos()) === "3/6" && await pane("new").locator(".zaqoDiffMoved").count() === 1, "diff: jump of a moved row", await pos());
  // only differences + nested table
  await dlg.locator("button", { hasText: RU ? "Только отличия" : "Only differences" }).click(); await wait(600);
  ok((await pos()) === "3/6", "diff: only differences keeps the position", await pos());
  ok(await pane("old").locator(".zaqoDiffRows > div").count() === 8 + 6, "diff: only differences", await marks("old", "zaqoDiffRow"));
  await shot("h2_only");
  await pane("old").locator(".zaqoDiffRow", { hasText: "Costa Rica" }).locator(".zaqoDiffCellChanged .zaqoDiffLink").click(); await wait(600);
  ok((await marks("old", "zaqoDiffRow")).join().includes("old@test.com"), "diff: nested table", await marks("old", "zaqoDiffRow"));
  ok((await pos()) === "1/1", "diff: drilldown shows the 1st difference", await pos());
  await p.keyboard.press("Alt+PageDown"); await wait(300);
  ok((await pos()) === "1/1" && await dlg.count() === 1, "diff: keys work after the drilldown", await pos());
  ok(/ALT_LAND_TEXT \/ #51 → #53/.test(await dlg.innerText()), "diff: path");
  await shot("h3_nested");
  await btn(RU ? "Назад" : "Back").click(); await wait(500);
  ok((await nums()) === "≠3 +2 −1 ↕1 =257", "diff: back");
  await dlg.locator("button", { hasText: RU ? "Только отличия" : "Only differences" }).click(); await wait(400);
  // other versions, swap
  await dlg.locator(".sapMSlt").first().click(); await wait(500);
  await p.locator(".sapMSltPicker:visible li, .sapMPopover:visible li, .sapMSelectList:visible li").filter({ hasText: "#3" }).first().click(); await wait(800);
  ok(/−|\+16/.test(await nums()) && (await nums()).includes("+16"), "diff: other version", await nums());
  await btn(RU ? "Поменять" : "Swap").click(); await wait(600);
  ok((await nums()).includes("−16"), "diff: swap", await nums());
  ok(await dlg.locator("button", { hasText: RU ? "Восстановить" : "Restore" }).isDisabled(), "the current value cannot be restored");
  await btn(RU ? "Поменять" : "Swap").click(); await wait(400);
  await p.keyboard.press("Escape"); await wait(700);

  // long text in a table
  await history("MEMO_TAB");
  ok((await nums()).startsWith("≠1"), "diff: memo table", await nums());
  await pane("new").focus(); await p.keyboard.press("Enter"); await wait(600);
  const memoDiff = await nums();
  ok(/↕1/.test(memoDiff) && /\+3|\+4/.test(memoDiff), "diff: long text", memoDiff);
  await shot("h4_memo");
  ok(await pane("old").locator("text=<b>&amp;</b>").count() === 1, "diff: HTML is escaped");
  await p.keyboard.press("Escape"); await wait(700);

  // text: settings + the value on the screen
  await history("SOME_TEXT");
  await dlg.locator(".sapMSlt").nth(1).click(); await wait(500);
  await p.locator(".sapMSelectList:visible li").filter({ hasText: "#2" }).first().click(); await wait(500);
  await dlg.locator(".sapMSlt").first().click(); await wait(500);
  await p.locator(".sapMSelectList:visible li").filter({ hasText: "#3" }).first().click(); await wait(600);
  ok((await nums()) === "≠2 =2" || (await nums()) === "≠1 +1 −1 =2", "diff of a text", await nums());
  const before = await nums();
  await btn(RU ? "Настройки сравнения" : "Comparison settings").click(); await wait(700);
  await p.locator(".sapMPopover:visible .sapMCb").nth(0).click(); await p.locator(".sapMPopover:visible .sapMCb").nth(1).click(); await wait(500);
  await shot("h5_settings");
  ok((await nums()) === "≠1 =3", "diff: ignore spaces and case", [before, await nums()]);
  await p.locator(".sapMPopover:visible .sapMCb").nth(0).click(); await p.locator(".sapMPopover:visible .sapMCb").nth(1).click(); await wait(300);
  await p.keyboard.press("Escape"); await wait(600);
  await dlg.locator("button", { hasText: RU ? "Восстановить" : "Restore" }).click(); await wait(900);
  ok((await store("s.getValue(['SOME_TEXT'])")) === "First line\nthe 2nd line of the text\nTHIRD line\nlast", "restore of a text", await store("s.getValue(['SOME_TEXT'])"));
  await history("SOME_TEXT");
  ok(/На экране|On the screen/.test(await dlg.locator(".sapMSlt").nth(1).innerText()), "diff: value on the screen", await dlg.locator(".sapMSlt").allInnerTexts());
  await p.keyboard.press("Escape"); await wait(600);
  await store("s.reset()");

  // range, simple value
  await history("ALLOWED_BUKRS");
  ok((await nums()) === "≠1 −1", "diff of a range", await nums());
  await p.keyboard.press("Escape"); await wait(600);
  await history("COMBO");
  ok(await dlg.locator("tbody tr.sapMLIB").count() === 3 && (await dlg.locator(".zaqoDiffIns").first().innerText()) === "S", "simple value: list of versions", await dlg.locator(".zaqoDiffIns").allInnerTexts());
  await shot("h6_simple");
  await p.keyboard.press("Escape"); await wait(600);
  await history("MSG_COUNT");
  ok(await dlg.locator("tbody tr.sapMLIB").count() === 1, "only the current version");
  await p.keyboard.press("Escape"); await wait(600);
  // char
  await cell("EDIT_MASK").locator("input").fill("abc"); await p.keyboard.press("Tab"); await wait(200);
  ok((await store("s.getValue(['EDIT_MASK'])")) === "abc" && await store("s.isDirty()"), "char changed", [await store("s.getValue(['EDIT_MASK'])"), await store("s.isDirty()")]);
  // number
  await cell("SUM").locator("input").first().fill("1 234,5"); await p.keyboard.press("Tab"); await wait(200);
  ok((await store("s.getValue(['SUM'])")) === "1234.5", "number", await store("s.getValue(['SUM'])"));
  await cell("SUM2").locator("input").first().fill("-5"); await p.keyboard.press("Tab"); await wait(300);
  ok(await cell("SUM2").locator(".sapMInputBaseContentWrapperError").count() === 1, "negative not allowed = value state");
  await cell("SUM2").locator("input").first().fill("0.00"); await p.keyboard.press("Tab"); await wait(200);
  // checkbox
  await cell("PACK_BLOCKED").locator(".sapMCb").click(); await wait(200);
  ok((await store("s.getValue(['PACK_BLOCKED'])")) === true, "checkbox");
  // combo
  ok((await cell("COMBO").locator("input").inputValue()) === "S - Single byte", "combo text", await cell("COMBO").locator("input").inputValue());
  await cell("COMBO").locator(".sapMInputBaseIcon").first().click(); await wait(500);
  await p.locator(".sapMPopover:visible li, .sapMPopup:visible li").filter({ hasText: "D - Double byte" }).first().click(); await wait(400);
  ok((await store("s.getValue(['COMBO'])")) === "D", "combo select", await store("s.getValue(['COMBO'])"));
  await cell("COMBO").locator("input").fill("m"); await p.keyboard.press("Tab"); await wait(300);
  ok((await store("s.getValue(['COMBO'])")) === "M", "combo typed", await store("s.getValue(['COMBO'])"));
  // date
  await cell("DUE_DATE").locator("input").fill(process.argv[2] ? "24.12.2026" : "Dec 24, 2026"); await p.keyboard.press("Tab"); await wait(300);
  ok((await store("s.getValue(['DUE_DATE'])")) === "2026-12-24", "date", await store("s.getValue(['DUE_DATE'])"));
  await cell("DUE_DATE").locator("input").fill(""); await p.keyboard.press("Tab"); await wait(300);
  ok((await store("s.getValue(['DUE_DATE'])")) === "", "empty date", await store("s.getValue(['DUE_DATE'])"));
  // F4
  await cell("MEINS").locator(".sapMInputBaseIcon").first().click(); await p.waitForSelector(".sapMDialog:visible >> text=Value {1}", { timeout: 5000 }); await wait(300);
  await shot("3_f4");
  await p.locator(".sapMDialog input.sapMInputBaseInner:visible").nth(1).fill("{37}"); await p.keyboard.press("Enter"); await wait(700);
  ok(await p.locator(".sapMDialog tbody tr.sapMLIB").count() === 1, "F4 filter", await p.locator(".sapMDialog tbody tr.sapMLIB").count());
  await p.locator(".sapMDialog tbody tr.sapMLIB").first().click(); await wait(700);
  ok((await store("s.getValue(['MEINS'])")) === "1037", "F4 value", await store("s.getValue(['MEINS'])"));
  // client F4
  await cell("LANG_REF").locator(".sapMInputBaseIcon").first().click(); await wait(600);
  await p.locator(".sapMDialog tbody tr.sapMLIB").first().click(); await wait(600);
  ok((await store("s.getValue(['LANG_REF'])")) === "SR", "client F4", await store("s.getValue(['LANG_REF'])"));
  // memo
  await cell("SOME_TEXT").locator("textarea").fill("line1\nline2"); await p.keyboard.press("Tab"); await wait(200);
  ok((await store("s.getValue(['SOME_TEXT'])")) === "line1\nline2", "text area");
  // range
  await cell("BLOCKED_BUKRS").locator("a").first().click(); await p.waitForSelector(".sapMDialog:visible"); await wait(500);
  await p.locator(".sapMDialog button", { hasText: process.argv[2] ? "Добавить" : "Add" }).click(); await wait(300);
  await shot("4_range");
  const row2 = p.locator(".sapMDialog tbody tr.sapMLIB").nth(1);
  await row2.locator(".sapMInputBaseInner").first().fill("7"); await p.keyboard.press("Tab"); await wait(200);
  await p.locator(".sapMDialog footer button, .sapMDialog .sapMDialogFooter button").first().click(); await wait(700);
  ok(JSON.stringify(await store("s.getValue(['BLOCKED_BUKRS'])")) === '[{"SIGN":"E","OPTION":"BT","LOW":"6000","HIGH":"9000"},{"SIGN":"I","OPTION":"EQ","LOW":"7","HIGH":""}]', "range", await store("s.getValue(['BLOCKED_BUKRS'])"));

  // table
  await cell("ALT_LAND_TEXT").locator("a").last().click(); await p.waitForSelector("[id$='table--table'] .sapUiTableCnt", { timeout: 10000 }); await wait(1500);
  await shot("5_table");
  const layout = () => p.evaluate(() => Object.values(sap.ui.require("sap/ui/core/Component").registry.all()).find(o => o.getStore).getModel("fcl").getProperty("/layout"));
  ok((await layout()) === "ThreeColumnsMidExpanded", "3 columns", await layout());
  ok(await p.locator(".sapMLIB:visible", { hasText: "EDIT_MASK" }).count() > 0, "the option is visible too");
  ok(await p.locator(".sapMListTblNavCol, .sapMLIBNavigated, .sapMListTblNavigated").count() > 0, "field of the table is marked");
  ok(await p.locator("[id$='table--save']:visible").count() === 0, "one Save button");
  await p.locator("button[id$='table--fullScreen']").click(); await wait(1500);
  ok((await layout()) === "EndColumnFullScreen", "full screen of a table", await layout());
  await shot("5a_full");
  await p.locator("button[id$='table--fullScreen']").click(); await wait(1500);
  ok((await layout()) === "ThreeColumnsMidExpanded", "3 columns again", await layout());
  const n = await store("s.getValue(['ALT_LAND_TEXT']).length");
  const T = p.locator("[id$=\"table--table\"]");
  ok(n > 200, "rows " + n);
  ok(await p.locator("text=/(Rows|Строк): " + n + "/").count() > 0, "row count text");
  const search = p.locator("input[id$='table--search-I']");
  await search.fill("germany"); await wait(700);
  await shot("5b_search"); const vals = await T.locator(".sapUiTableContentRow input").evaluateAll(a => a.map(x => x.value).filter(x => x));
  ok(vals.includes("DE") || vals.includes("Germany"), "row search", vals.slice(0, 8));
  // change in the filtered table
  await T.locator(".sapUiTableContentRow input").nth(1).fill("Deutschland"); await p.keyboard.press("Tab"); await wait(400);
  ok((await store("s.getValue(['ALT_LAND_TEXT']).filter(o => o.LAND1 === 'DE')[0].LANDX50")) === "Deutschland", "change of filtered row");
  await search.fill(""); await wait(600);
  // add
  await p.locator("button[id$='table--add']").click(); await wait(900);
  ok((await store("s.getValue(['ALT_LAND_TEXT']).length")) === n + 1, "add row");
  ok(await T.locator("input").last().isVisible(), "scrolled to the new row");
  // select 1st visible row & copy, delete
  await store("0");
  await T.locator(".sapUiTableRowSelectionCell").first().click(); await wait(500);
  await p.locator("button[id$='table--copy']").click(); await wait(900);
  ok((await store("s.getValue(['ALT_LAND_TEXT']).length")) === n + 2, "copy row", await store("s.getValue(['ALT_LAND_TEXT']).length"));
  await T.locator(".sapUiTableRowSelectionCell").nth(1).click(); await wait(500);
  await p.locator("button[id$='table--delete']").click(); await wait(900);
  ok((await store("s.getValue(['ALT_LAND_TEXT']).length")) === n + 1, "delete row", await store("s.getValue(['ALT_LAND_TEXT']).length"));
  await shot("6_table_changed");
  // nested
  await store("s.getModel() && 0");
  const iNested = await store("s.getValue(['ALT_LAND_TEXT']).findIndex(o => o.EMAILS.length)");
  await p.evaluate(u => { location.hash = u; }, `#/option/${encodeURIComponent(encodeURIComponent("$TMP"))}/STRUCT_OPT/ALT_LAND_TEXT.${iNested}.EMAILS`);
  await wait(1500);
  ok((await p.locator(".sapMBreadcrumbs:visible").innerText()).includes("[" + (iNested + 1) + "]"), "breadcrumbs", await p.locator(".sapMBreadcrumbs:visible").innerText());
  await p.locator('[id$="table--table"] .sapUiTableContentRow input').first().fill("new@test.com"); await p.keyboard.press("Tab"); await wait(300);
  ok((await store(`s.getValue(['ALT_LAND_TEXT',${iNested},'EMAILS',0,'EMAIL'])`)) === "new@test.com", "nested cell");
  await shot("7_nested");
  ok((await layout()) === "EndColumnFullScreen", "nested table = full screen", await layout());
  await p.locator("[id$='table--page-navButton']").click(); await wait(1500);
  ok((await layout()) === "ThreeColumnsMidExpanded", "back to 3 columns", await layout());

  // long text
  await cell("MEMO_TAB").locator("a").last().click(); await wait(1500);
  await p.locator('[id$="table--table"] .sapUiTableContentRow a', { hasText: "Line 1" }).first().click(); await p.waitForSelector(".sapMDialog:visible"); await wait(700);
  const memo = () => p.evaluate(() => {
    const d = document.querySelector(".sapMDialog"), a = d.querySelector("textarea"), c = d.querySelector("section");
    return { area: a.offsetHeight, cont: c.offsetHeight, scroll: c.scrollHeight - c.clientHeight, focus: document.activeElement === a };
  });
  const m1 = await memo(); await shot("7b_memo");
  ok(m1.area > m1.cont * 0.9 && m1.area <= m1.cont && m1.scroll <= 0 && m1.focus, "memo fills the dialog", m1);
  const grip = await p.locator(".sapMDialogResizeHandle, .sapMDialogResizeHandler, .sapMDialog [class*=ResizeHandle]").boundingBox();
  await p.mouse.move(grip.x + 5, grip.y + 5); await p.mouse.down(); await p.mouse.move(grip.x + 5, grip.y + 105, { steps: 5 }); await p.mouse.up(); await wait(500);
  const m2 = await memo();
  ok(m2.area > m1.area + 40 && m2.area > m2.cont * 0.9, "memo after resize", [m1, m2]);
  await p.locator(".sapMDialog textarea").fill("a\nb"); await p.locator(".sapMDialog footer button, .sapMDialog .sapMDialogFooter button").first().click(); await wait(700);
  ok((await store("s.getValue(['MEMO_TAB', 0, 'PROMPT'])")) === "a\r\nb", "memo value keeps CRLF", await store("s.getValue(['MEMO_TAB', 0, 'PROMPT'])"));
  await store("s.setValue(['MEMO_TAB', 0, 'PROMPT'], 'x')");

  // save: 2 errors
  await store("s.setValue(['SUM'], '-1')"); await wait(200);
  const i = n; // the added row
  await store("s.setValue(['ALT_LAND_TEXT', 3, 'LAND1'], '???')"); await wait(200);
  await p.locator("button:visible", { hasText: process.argv[2] ? "Сохранить" : "Save" }).first().click(); await wait(1200);
  ok(await p.locator(".sapMMessageBoxError:visible").count() === 1, "error box");
  await shot("8_errors");
  await p.keyboard.press("Escape"); await wait(500);
  ok((await store("s.getModel().getProperty('/messages').length")) >= 2, "messages", await store("s.getModel().getProperty('/messages')"));
  await p.locator("[id$=messages]:visible").first().click(); await wait(700);
  await shot("9_popover");
  await p.locator(".sapMMsgPopover a, .sapMMsgViewListItem a", { hasText: "Wrong country" }).first().click(); await wait(1500);
  ok(await p.locator("[id$=\"table--table\"] .sapMInputBaseContentWrapperError").count() >= 1, "cell error is shown");
  await shot("10_cell_error");
  await store("s.setValue(['SUM'], '5.00')");
  await store("s.setValue(['ALT_LAND_TEXT'], s.getValue(['ALT_LAND_TEXT']).filter((o, i, a) => o.LAND1 && o.LAND1 !== '???' && a.findIndex(x => x.LAND1 === o.LAND1) === i))");
  await wait(300);
  await p.locator("button:visible", { hasText: process.argv[2] ? "Сохранить" : "Save" }).first().click(); await wait(2500);
  ok(!(await store("s.isDirty()")) && (await store("s.getModel().getProperty('/header/Version')")) === "2", "saved", await store("s.getModel().getProperty('/messages')"));
  ok((await store("s.getValue(['ALT_LAND_TEXT']).filter(o => o.LAND1 === 'DE')[0].LANDX50")) === "Deutschland", "saved value");

  // history
  await p.evaluate(() => { location.hash = "#/option/%2524TMP/STRUCT_OPT"; }); await wait(1500);
  await shot("11_saved");
  await cell("EDIT_MASK").locator("button").last().click(); await p.waitForSelector(".sapMDialog:visible"); await wait(700);
  await p.locator(".sapMDialog tbody tr.sapMLIB .sapMRb").nth(1).click(); await wait(400);
  await shot("12_history");
  await p.locator(".sapMDialog footer button, .sapMDialog .sapMDialogFooter button").first().click(); await wait(700);
  ok((await store("s.getValue(['EDIT_MASK'])")) === '*MA"SK', "restore", await store("s.getValue(['EDIT_MASK'])"));

  // guard
  await p.locator(".sapMList li.sapMLIB:not(.sapMGHLI):not(.sapMListNoData)", { hasText: "WITH_TASK" }).click(); await wait(900);
  ok(await p.locator(".sapMMessageBoxWarning:visible").count() === 1, "guard");
  await p.locator(".sapMMessageBoxWarning footer button:visible, .sapMMessageBoxWarning .sapMDialogFooter button:visible").last().click(); await wait(1000);
  ok((await store("s.getKey().OptionId")) === "STRUCT_OPT" && await store("s.isDirty()"), "guard: cancel keeps the changes");
  ok(decodeURIComponent(decodeURIComponent(await p.evaluate(() => location.hash))).includes("STRUCT_OPT"), "guard: hash", await p.evaluate(() => location.hash));
  await p.locator(".sapMList li.sapMLIB:not(.sapMGHLI):not(.sapMListNoData)", { hasText: "WITH_TASK" }).click(); await wait(900);
  await p.locator(".sapMMessageBoxWarning footer button:visible, .sapMMessageBoxWarning .sapMDialogFooter button:visible").first().click(); await wait(2000);
  ok((await store("s.getKey().PackageId")) === "/ABC/PACK", "guard: discard, namespace key", await store("s.getKey()"));

  // transport
  await cell("EDIT_MASK").locator("input").fill("task"); await p.keyboard.press("Tab"); await wait(300);
  await p.locator("button:visible", { hasText: process.argv[2] ? "Сохранить" : "Save" }).first().click(); await wait(1200);
  await shot("13_transport");
  await p.locator(".sapMDialog footer button, .sapMDialog .sapMDialogFooter button").first().click(); await wait(2500);
  ok((await store("s.getModel().getProperty('/header/Version')")) === "2", "saved with a task");

  // conflict
  await cell("EDIT_MASK").locator("input").fill("conflict"); await p.keyboard.press("Tab");
  await store("s.getModel().setProperty('/header/Version', 'OLD')");
  await p.locator("button:visible", { hasText: process.argv[2] ? "Сохранить" : "Save" }).first().click(); await wait(1000);
  await p.locator(".sapMDialog footer button, .sapMDialog .sapMDialogFooter button").first().click(); await wait(1500);
  ok(await p.locator(".sapMMessageBoxWarning:visible").count() === 1, "conflict");
  await p.locator(".sapMMessageBoxWarning footer button:visible, .sapMMessageBoxWarning .sapMDialogFooter button:visible").first().click(); await wait(2000);
  ok((await store("s.getValue(['EDIT_MASK'])")) === "task" && !(await store("s.isDirty()")), "conflict: reload");

  // read only
  await p.locator(".sapMList li.sapMLIB:not(.sapMGHLI):not(.sapMListNoData)", { hasText: "READ_ONLY" }).click(); await wait(2500);
  ok(await p.locator(".sapMLIB input:not([readonly]):visible").count() === 0, "read only", await p.locator(".sapMLIB input:not([readonly]):visible").count());
  await shot("14_readonly");

  // tree
  // recent
  await tabs.nth(1).click(); await wait(700);
  const recent = () => p.locator("[id$='options--recent'] li").allInnerTexts().then(a => a.map(x => x.replace(/\s+/g, " ").trim()));
  ok((await recent()).length === 4 && /^ZVIEW READ_ONLY/.test((await recent())[1]) && /STRUCT_OPT/.test((await recent())[3]), "recent: order of opening", await recent());
  await shot("16a_recent");
  const tab = () => tabs.nth(0).click();
  const tree = () => p.locator("[id$='options--tree'] li").allInnerTexts().then(a => a.map(s => s.replace(/\s+/g, " ").trim()).filter(s => s));
  await tab(); await wait(800);
  const t1 = await tree();
  ok(t1.join("|") === "$AQO (1)|$TMP (1)|/ABC/PACK (1)|ZPT (2)|ZPY (1)|ZVIEW (1)|ZVIEW READ_ONLY", "tree: current option is opened", t1);
  await p.locator("[id$='options--tree'] li", { hasText: "ZPT (2)" }).click(); await wait(600);
  ok((await tree()).join("|").includes("ZPT (2)|ZPT_002 MAIN|ZPT_003 DEFAULT|ZPY"), "tree: folder", await tree());
  await shot("16_tree");
  await p.locator("[id$='options--tree'] li", { hasText: "ZPT_003" }).click(); await wait(1500);
  ok(decodeURIComponent(await p.evaluate(() => location.hash)).includes("ZPT_003/DEFAULT"), "tree: option", await p.evaluate(() => location.hash));
  ok((await p.locator("[id$='options--tree'] li.sapMLIBSelected").innerText()).includes("ZPT_003"), "tree: selected");
  await p.click("text=" + (process.argv[2] ? "В значениях" : "In values")); await wait(900);
  await p.fill("input[type=search]", "payroll"); await wait(700);
  ok((await tree()).join("|") === "ZPY (1)|ZPY047 REPORT", "tree: search", await tree());
  await p.fill("input[type=search]", ""); await wait(700);
  ok((await tree()).join("|") === "$AQO (1)|$TMP (1)|/ABC/PACK (1)|ZPT (2)|ZPT_002 MAIN|ZPT_003 DEFAULT|ZPY (1)|ZVIEW (1)|ZVIEW READ_ONLY", "tree: folders after the search", await tree());
  await p.locator("[id$='options--tree'] li", { hasText: "ZPT (2)" }).click(); await wait(600);
  ok(!(await tree()).join("|").includes("ZPT_002"), "tree: collapse", await tree());
  await p.locator("[id$='options--tree'] li", { hasText: "ZPT (2)" }).locator(".sapMTreeItemBaseExpander").click(); await wait(600);
  ok((await tree()).join("|").includes("ZPT_002"), "tree: arrow", await tree());

  // deep link
  await p.goto("about:blank");
  await p.goto(BASE + "#/option/%2524TMP/STRUCT_OPT/T002_TAB"); await p.waitForSelector("[id$='table--table'] .sapUiTableCnt", { timeout: 30000 }); await wait(1500);
  ok((await p.locator(".sapMBreadcrumbs:visible").innerText()).includes("T002_TAB"), "deep link to a table");
  await shot("15_deep");
  console.log(fails ? fails + " FAILED" : "ALL OK");
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log("EXC", e.message.slice(0, 1500)); srv.kill(); process.exit(1); });
