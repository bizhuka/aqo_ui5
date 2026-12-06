// Help, share, tabs of an option, technical settings, usages, transports, compare with system, Excel: node test/browser/features.js [ru-RU]
// Needs an installed Chrome (or Edge: set BROWSER_CHANNEL=msedge) and internet access (UI5 from the CDN)
const { chromium } = require("playwright-core");
const path = require("path");
const fs = require("fs");
const zlib = require("zlib");
const PORT = "8090";
const srv = require("child_process").spawn(process.execPath, [path.join(__dirname, "..", "server.js"), PORT]);
const BASE = "http://localhost:" + PORT + "/index.html";
const SHOTS = path.join(__dirname, "shots");
const RU = !!process.argv[2];
const T = (en, ru) => (RU ? ru : en);
fs.mkdirSync(SHOTS, { recursive: true });
let fails = 0;
const ok = (b, s, extra) => { if (!b) fails++; console.log((b ? "ok   " : "FAIL ") + s + (b || extra === undefined ? "" : " -> " + JSON.stringify(extra))); };

/** Text of a file inside of xlsx (zip) */
function unzip(sFile, sName) {
  const b = fs.readFileSync(sFile);
  let p = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  let n = b.readUInt16LE(p + 10), c = b.readUInt32LE(p + 16);
  for (; n > 0; n--) {
    const len = b.readUInt16LE(c + 28), name = b.toString("utf8", c + 46, c + 46 + len), off = b.readUInt32LE(c + 42);
    if (name === sName) {
      const start = off + 30 + b.readUInt16LE(off + 26) + b.readUInt16LE(off + 28), data = b.subarray(start, start + b.readUInt32LE(c + 20));
      return (b.readUInt16LE(c + 10) ? zlib.inflateRawSync(data) : data).toString("utf8");
    }
    c += 46 + len + b.readUInt16LE(c + 30) + b.readUInt16LE(c + 32);
  }
  return "";
}

(async () => {
  await new Promise(r => setTimeout(r, 1500));
  const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
  const ctx = await b.newContext({ viewport: { width: 1600, height: 950 }, locale: process.argv[2] || "en-US", acceptDownloads: true });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  const p = await ctx.newPage();
  let dialogs = 0;
  p.on("dialog", d => { dialogs++; d.accept().catch(() => {}); });
  p.on("console", m => { const t = m.text(); if (m.type() === "error" && !/unload|404|favicon|adt:/.test(t)) console.log("  CONSOLE", t.slice(0, 400)); });
  p.on("pageerror", e => { fails++; console.log("  PAGEERR", e.message.slice(0, 400)); });
  const store = (f, a) => p.evaluate(([f, a]) => { const c = Object.values(sap.ui.require("sap/ui/core/Component").registry.all()).find(o => o.getStore); return new Function("s", "a", "return " + f)(c.getStore(), a); }, [f, a]);
  const wait = ms => p.waitForTimeout(ms);
  const shot = n => p.screenshot({ path: path.join(SHOTS, "f_" + n + (RU ? "_ru" : "") + ".png") });
  const dlg = p.locator(".sapMDialog:visible").last();
  const tab = async n => { await p.locator("[id$='option--tabs'] .sapMITBFilter:visible, [id$='option--tabs'] .sapMITBItem:visible").nth(n).click(); await wait(700); };
  const open = async s => { await p.evaluate(h => { location.hash = h; }, "#/option/" + s.split("/").map(x => encodeURIComponent(encodeURIComponent(x))).join("/")); await wait(2000); };
  const toast = () => p.locator(".sapMMessageToast").last().innerText().catch(() => "");

  await p.goto(BASE);
  await p.waitForSelector("text=ZPT (2)", { timeout: 60000 });

  // help
  await p.evaluate(() => { window.open = (u) => { window.__opened = u; return null; }; });
  await p.locator("button[id$='options--help']").click(); await wait(400);
  ok((await p.evaluate(() => window.__opened)) === T("https://bizhuka.github.io/aqo/", "https://bizhuka.github.io/ru/aqo/"), "help: language", await p.evaluate(() => window.__opened));

  await open("$TMP/STRUCT_OPT");
  await p.waitForSelector("text=ALLOWED_BUKRS"); await wait(800);
  await shot("1_values");

  // round 5: no type icons before the fields; tabs: Values, Technical, Transport, Info
  ok(await p.locator(".zaqoTypeIcon").count() === 0 && await p.locator("[id$='option--fields'] .sapUiIcon[data-sap-ui-icon-content]").count() < 40, "no type icons");
  const tabTexts = await p.locator("[id$='option--tabs'] .sapMITBFilter:visible, [id$='option--tabs'] .sapMITBItem:visible").evaluateAll(a => a.map(x => x.innerText.trim()));
  ok(tabTexts[tabTexts.length - 1] === T("Info", "Инфо") && tabTexts[2] === T("Transport", "Перенос"), "tabs: Info is the last one", tabTexts);

  // share
  await p.locator("button[id$='option--share']").click(); await wait(600);
  await shot("2_share");
  await p.locator(".zaqoShareCopy").click(); await wait(700);
  ok((await p.evaluate(() => navigator.clipboard.readText())) === await p.evaluate(() => location.href), "share: link in the clipboard");
  ok(/copied|скопирована/.test(await toast()), "share: message", await toast());
  // the same on http without navigator.clipboard
  await p.evaluate(() => { Object.defineProperty(window, "isSecureContext", { value: false }); return navigator.clipboard.writeText("-"); });
  await p.locator("button[id$='option--share']").click(); await wait(600);
  await p.locator(".zaqoShareCopy").click(); await wait(700);
  ok((await p.evaluate(() => navigator.clipboard.readText())).includes("STRUCT_OPT"), "share: http");
  await p.evaluate(() => { sap.ui.require("sap/m/library").URLHelper.triggerEmail = (...a) => { window.__mail = a; }; });
  await p.locator("button[id$='option--share']").click(); await wait(600);
  await p.locator(".zaqoShareMail").click(); await wait(700);
  const mail = await p.evaluate(() => window.__mail);
  ok(mail && mail[1].includes("$TMP / STRUCT_OPT") && mail[2].includes("Demo of ZAQO_TESTER") && mail[2].includes("#/option/"), "share: e-mail", mail);

  // ------------------------------------------------ info
  await tab(3);
  await shot("3_info");
  const info = (await p.locator("[id$='option--info']").innerText()).replace(/\s+/g, " ");
  ok(/ZAQO_TESTER/.test(info) && / 89 /.test(info) && /START-OF-SELECTION/.test(info) && /Developer Name/.test(info), "info: last call, created", info);
  ok((await p.locator("a[id$='option--callLink']").getAttribute("href")) === "adt://MOCK/sap/bc/adt/programs/programs/zaqo_tester/source/main#start=89,0", "info: ADT link");
  await p.locator("button[id$='option--adtHelp']").click(); await wait(700);
  await shot("3a_adt_help");
  ok((await p.locator(".sapMPopover:visible, .sapMDialog:visible").last().innerText()).includes("ADT Link Handling"), "info: how to enable ADT links");
  await p.keyboard.press("Escape"); await wait(500);
  await p.locator(".sapMSlt[id$='option--menuMode']").click(); await wait(500);
  await p.locator(".sapMSelectList:visible li").nth(2).click(); await wait(400);
  ok(await store("s.isDirty()") && (await store("s.getChange('').MenuMode")) === "2", "menu mode changed");
  // ADT link of a changed option: no question about unsaved changes
  // (a real adt: navigation opens the protocol prompt of Chrome: it blocks the input of the page)
  await p.evaluate(() => window.addEventListener("click", e => { if (e.target.closest("a[href^='adt:']")) { e.preventDefault(); } }));
  await p.locator("a[id$='option--callLink']").click(); await wait(300);
  const unload = await p.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  ok(!unload && dialogs === 0 && (await p.evaluate(() => location.href)).startsWith(BASE), "ADT link does not ask about unsaved changes", dialogs);
  // error -> Info tab
  await store("s.getModel().setProperty('/edit/prevValueCnt', 99)"); await tab(0);
  await p.locator("button[id$='option--save']").click(); await wait(1200);
  await p.keyboard.press("Escape"); await wait(600);
  await p.locator("button[id$='option--messages']").click(); await wait(700);
  await p.locator(".sapMMsgPopover a, .sapMMsgViewListItem a, .sapMMsgView a").first().click(); await wait(1000);
  ok(await p.locator(".sapMStepInput[id$='option--prevValueCnt']:visible").count() > 0 && await p.locator("[id$='option--info'] .sapMInputBaseContentWrapperError").count() > 0, "message opens the Info tab");
  await store("s.getModel().setProperty('/edit/prevValueCnt', 5)");
  await p.locator("button[id$='option--save']").click(); await wait(2500);
  ok((await store("s.getModel().getProperty('/header/MenuMode')")) === "2" && !(await store("s.isDirty()")), "menu mode saved", await store("s.getModel().getProperty('/messages')"));

  // usages
  await p.locator("button[id$='option--usages']").click(); await p.waitForSelector(".zaqoUsage tbody tr.sapMLIB"); await wait(600);
  await shot("4_usage");
  ok(await dlg.locator("tbody tr.sapMLIB").count() === 3, "usages: all hits");
  ok(await dlg.locator(".zaqoAdtHelp").count() === 1, "usages: help for ADT links");
  ok((await dlg.locator("tbody a").evaluateAll(a => a.map(x => x.getAttribute("href")))).join() === "adt://MOCK/sap/bc/adt/programs/programs/zaqo_tester/source/main#start=89,0,adt://MOCK/sap/bc/adt/oo/classes/zcl_aqo_tester/source/main#start=49,0", "usages: ADT links");
  await dlg.locator("input[type=search]").fill("zother"); await wait(500);
  ok(await dlg.locator("tbody tr.sapMLIB").count() === 1, "usages: search");
  await dlg.locator("input[type=search]").fill(""); await wait(300);
  await dlg.locator(".sapMCb").first().click(); await wait(500);
  ok(await dlg.locator("tbody tr.sapMLIB").count() === 1 && (await dlg.locator("tbody").innerText()).includes("89"), "usages: only sure hits");
  await p.keyboard.press("Escape"); await wait(600);

  // ------------------------------------------------ transport
  await tab(2); await wait(600);
  await shot("5_transport");
  const tr = (await p.locator("[id$='option--transport']").innerText()).replace(/\s+/g, " ");
  ok(/MOCK900011/.test(tr) && /Second \{transport\}/.test(tr) && /MOCK900002/.test(tr) && tr.includes(T("Modifiable", "Изменяемый")) && tr.includes(T("Released", "Деблокирован")), "transports", tr);
  ok((await p.locator("[id$='option--transport'] a").first().getAttribute("href")) === "adt://MOCK/sap/bc/adt/cts/transportrequests/MOCK900011", "transports: ADT link");

  // ------------------------------------------------ technical
  await tab(1);
  const tech = n => p.locator("[id$='option--tech'] tr.sapMLIB", { hasText: n }).first();
  await shot("6_tech");
  ok(await p.locator("[id$='option--tech'] tr.sapMLIB").count() === 18, "technical: all fields");
  ok((await tech("SUM").locator("input").nth(1).inputValue()) === "BSEG-WRBTR", "technical: TABLE-FIELD");
  ok(await tech("ALT_LAND_TEXT").locator("input:visible").count() === 1 && (await tech("ALT_LAND_TEXT").locator(".zaqoCatalogButton").innerText()).includes(T("Sorted", "Сортированная")), "technical: field catalog instead of TABLE-FIELD", await tech("ALT_LAND_TEXT").innerText());
  ok((await tech("SUM").innerText()).includes(T("Number", "Число")), "technical: kind", await tech("SUM").innerText());
  await tech("EDIT_MASK").locator("input").first().fill("New {label}"); await p.keyboard.press("Tab"); await wait(300);
  ok((await store("s.getModel().getProperty('/fields').find(o => o.name === 'EDIT_MASK').techDirty")) === true && await store("s.isDirty()"), "technical: changed");
  const prod = await store("s.getModel().getProperty('/fields').find(o => o.name === 'SUM').tech.isEditable");
  await tech("SUM").locator(".sapMCb").click(); await wait(300);
  await tech("COMBO").locator("button").click(); await wait(400);
  await shot("7_tech_changed");
  ok(/Will be deleted|Будет удалено/.test(await tech("COMBO").innerText()), "technical: marked for deletion");
  await tab(0);
  const val = n => p.locator("[id$='option--fields'] .sapMLIB", { hasText: n }).first();
  ok(await val("COMBO").locator("input[readonly]").count() === 1 && /Will be deleted|Будет удалено/.test(await val("COMBO").innerText()), "deleted field is read-only on the Values tab");
  await tab(1);
  await tech("COMBO").locator("button").click(); await wait(300);
  ok(!/Will be deleted|Будет удалено/.test(await tech("COMBO").innerText()), "technical: undo");
  await tech("COMBO").locator("button").click(); await wait(300);
  // error
  await tech("EDIT_MASK").locator("input").first().fill(""); await p.keyboard.press("Tab"); await wait(300);
  await p.locator("button[id$='option--save']").click(); await wait(1200);
  await p.keyboard.press("Escape"); await wait(600);
  ok(await tech("EDIT_MASK").locator(".sapMInputBaseContentWrapperError").count() === 1, "technical: error of a field");
  await tab(2);
  await p.locator("button[id$='option--messages']").click(); await wait(700);
  await p.locator(".sapMMsgPopover a, .sapMMsgViewListItem a, .sapMMsgView a").first().click(); await wait(1000);
  ok(await p.locator("[id$='option--tech']:visible").count() === 1, "message opens the Technical tab");
  await tech("EDIT_MASK").locator("input").first().fill("New {label}"); await p.keyboard.press("Tab"); await wait(300);
  await p.locator("button[id$='option--save']").click(); await wait(2500);
  ok((await store("s.getModel().getProperty('/fields').length")) === 17 && !(await store("s.isDirty()")), "field deleted", await store("s.getModel().getProperty('/messages')"));
  ok((await store("s.getModel().getProperty('/fields').find(o => o.name === 'EDIT_MASK').label")) === "New {label}"
    && (await store("s.getModel().getProperty('/fields').find(o => o.name === 'SUM').isEditable")) === !prod, "settings saved");

  // field catalog of a table
  await tech("ALT_LAND_TEXT").locator(".zaqoCatalogButton").click(); await wait(900);
  const cat = p.locator(".zaqoCatalog");
  await shot("7a_catalog");
  ok((await cat.locator(".sapMSlt").first().innerText()).includes(T("Sorted", "Сортированная")) && (await cat.locator(".sapMTokenizer").innerText()).includes("LAND1"), "catalog: table kind and key", await cat.locator(".sapMSlt").first().innerText());
  ok(await cat.locator("tbody tr.sapMLIB").count() === 7, "catalog: columns");
  // F4 tables: sorted or hashed, not itself
  await cat.locator("tbody tr.sapMLIB", { hasText: "LANDX50" }).locator(".sapMSlt").click(); await wait(500);
  const f4 = await p.locator(".sapMSelectList:visible li").evaluateAll(a => a.map(x => x.innerText.trim()));
  ok(f4.includes("T002_TAB") && !f4.includes("ALT_LAND_TEXT") && !f4.includes("MEMO_TAB"), "catalog: F4 tables", f4);
  await p.locator(".sapMSelectList:visible li", { hasText: "T002_TAB" }).click(); await wait(300);
  await cat.locator("tbody tr.sapMLIB", { hasText: "LANDX50" }).locator("input").first().fill("Country name {new}"); await p.keyboard.press("Tab"); await wait(300);
  // nested table
  await cat.locator("tbody tr.sapMLIB", { hasText: "EMAILS" }).locator(".zaqoCatalogOpen").click(); await wait(700);
  ok(await cat.locator("tbody tr.sapMLIB").count() === 2 && (await cat.locator(".sapMBreadcrumbs").innerText()).includes("EMAILS"), "catalog: nested table", await cat.locator(".sapMBreadcrumbs").innerText());
  await cat.locator(".sapMBreadcrumbs a").first().click(); await wait(700);
  ok(await cat.locator("tbody tr.sapMLIB").count() === 7, "catalog: back to the table");
  // hashed + user key without fields -> OK is disabled
  await cat.locator(".sapMSlt").first().click(); await wait(400);
  await p.locator(".sapMSelectList:visible li").nth(2).click(); await wait(400);
  const defKind = async i => { await cat.locator(".sapMSlt").nth(1).click(); await wait(400); await p.locator(".sapMSelectList:visible li").nth(i).click(); await wait(400); };
  await defKind(0); await defKind(1);
  const okBtn = cat.locator(".sapMDialogFooter button").first();
  ok(await okBtn.isDisabled() && await cat.locator(".sapMMultiComboBox.sapMInputBaseState, .sapMMultiComboBox .sapMInputBaseContentWrapperError").count() > 0, "catalog: key fields are mandatory");
  await cat.locator(".sapMMultiComboBox .sapMInputBaseIconContainer, .sapMMultiComboBox .sapMInputBaseIcon").first().click(); await wait(500);
  await p.locator(".sapMSelectList:visible li, .sapMListUl:visible li", { hasText: "LAND1" }).first().click(); await wait(400);
  // close the list (Escape would close the dialog)
  await cat.locator(".sapMMultiComboBox .sapMInputBaseIconContainer, .sapMMultiComboBox .sapMInputBaseIcon").first().click(); await wait(400);
  await shot("7b_catalog_changed");
  ok(await okBtn.isEnabled(), "catalog: OK");
  await okBtn.click(); await wait(700);
  const catChange = JSON.parse(JSON.parse(await store("s.getChange('').SettingsJson")).DATA.find(o => o.NAME === "ALT_LAND_TEXT").CATALOG);
  ok(catChange[0].TABLE_KIND === "H" && catChange[0].UNIQUE === true && catChange[0].KEY.join() === "LAND1"
    && catChange[0].COLUMNS.find(o => o.NAME === "LANDX50").F4_TABLE === "T002_TAB" && catChange[0].COLUMNS.find(o => o.NAME === "LANDX50").LABEL === "Country name {new}", "catalog: change", catChange[0]);
  ok((await tech("ALT_LAND_TEXT").locator(".zaqoCatalogButton").innerText()).includes(T("Hashed", "Хеш")) && /Changed|Изменено/.test(await tech("ALT_LAND_TEXT").innerText()), "catalog: changed in the list");
  await p.locator("button[id$='option--save']").click(); await wait(2500);
  ok(!(await store("s.isDirty()")) && JSON.parse(await store("JSON.stringify(s.getModel().getProperty('/fields').find(o => o.name === 'ALT_LAND_TEXT').tech.catalog)"))[0].TABLE_KIND === "H", "catalog: saved", await store("s.getModel().getProperty('/messages')"));

  // ------------------------------------------------ order of the fields: drag & drop (DEV only)
  const order = () => store("s.getOrder().join(' ')");
  const firstRow = (sTable) => p.evaluate((s) => sap.ui.core.Element.registry.filter((c) => c.getId().endsWith("option--" + s))[0]
    .getItems()[0].getBindingContext("opt").getProperty("name"), sTable);
  const orderBefore = await order();
  // Only the handle is draggable: the rest of the row (text, inputs) is not
  ok(await tech("MSG_COUNT").getAttribute("draggable") !== "true" && await tech("MSG_COUNT").locator(".zaqoDragHandle").getAttribute("draggable") === "true", "order: only the handle is draggable");
  await tech("MSG_COUNT").locator(".zaqoItemDetail").dragTo(tech("MEINS"), { targetPosition: { x: 40, y: 3 } }); await wait(800);
  ok((await order()) === orderBefore && !(await store("s.isDirty()")), "order: the text of a row is not dragged", await order());
  // Grab the handle, drop on the upper edge = before. The focus in an input and a selected text do not stop it
  await tech("MSG_COUNT").locator("input").first().click();
  ok(await p.evaluate(() => document.activeElement.tagName === "INPUT"), "order: input has the focus");
  await tech("MSG_COUNT").locator(".zaqoDragHandle").dragTo(tech("MEINS"), { targetPosition: { x: 40, y: 3 } }); await wait(800);
  ok((await order()).startsWith("MSG_COUNT MEINS EDIT_MASK"), "order: drag & drop", await order());
  ok(await p.locator("[id$='option--orderChanged']:visible").count() === 1 && await store("s.isDirty()") && (await firstRow("tech")) === "MSG_COUNT", "order: changed");
  await shot("7c_order");
  await p.locator("button[id$='option--save']").click(); await wait(2500);
  ok(!(await store("s.isDirty()")) && (await order()).startsWith("MSG_COUNT MEINS"), "order: saved", await order());
  await tab(0);
  ok((await firstRow("fields")) === "MSG_COUNT", "order: values tab", await firstRow("fields"));

  // ------------------------------------------------ compare with system
  await tab(0);
  await store("s.setValue(['MSG_COUNT'], '3')"); // unsaved value is compared
  await p.locator("button[id$='option--compare']").click(); await p.waitForSelector(".zaqoCompare:visible"); await wait(600);
  await dlg.locator("input").first().fill("no_logon"); await p.keyboard.press("Enter"); await wait(900);
  ok((await dlg.innerText()).includes("no_logon: no logon data"), "compare: error of RFC");
  await dlg.locator(".sapMInputBaseIcon").first().click(); await wait(900);
  await shot("8_destinations");
  ok(await p.locator(".sapMDialog:visible").last().locator("tbody tr.sapMLIB").count() === 3, "compare: search help");
  await p.locator(".sapMDialog:visible").last().locator("tbody tr.sapMLIB").first().click(); await wait(1500);
  await shot("9_compare");
  const rows = () => dlg.locator("tbody tr.sapMLIB").evaluateAll(a => a.map(x => x.innerText.replace(/\s+/g, " ").trim()));
  const r1 = await rows();
  ok(r1.length === 8 && r1.some(s => /ONLY_IN_QAS/.test(s)) && r1.some(s => /\{remote\}/.test(s)) && r1.some(s => /PACK_BLOCKED/.test(s)) && r1.some(s => /MSG_COUNT/.test(s)) === true, "compare: differences", r1);
  ok((await dlg.innerText()).includes("QAS/500"), "compare: system");
  await dlg.locator(".sapMCb", { hasText: T("Only differences", "Только отличия") }).first().click().catch(() => {}); await wait(500);
  ok((await rows()).length === 18, "compare: all fields", (await rows()).length);
  await dlg.locator(".sapMCb", { hasText: T("Only differences", "Только отличия") }).first().click(); await wait(500);
  // 1 field
  await dlg.locator("tbody tr.sapMLIB", { hasText: "ALT_LAND_TEXT" }).locator("button").click(); await wait(1500);
  await shot("10_compare_field");
  ok(/QAS\/500/.test(await dlg.locator(".sapMSlt").first().innerText()) && /On the screen|На экране|на экране|on the screen/.test(await dlg.locator(".sapMSlt").nth(1).innerText()), "compare: sides", await dlg.locator(".sapMSlt").allInnerTexts());
  await p.keyboard.press("Escape"); await wait(800);
  // take
  const take = dlg.locator("button", { hasText: T("Take values", "Взять значения") });
  ok(await take.isDisabled(), "compare: nothing is selected");
  await dlg.locator("tbody tr.sapMLIB", { hasText: "EDIT_MASK" }).locator("td .sapMCb").first().click();
  await dlg.locator("tbody tr.sapMLIB", { hasText: "ALT_LAND_TEXT" }).locator("td .sapMCb").first().click(); await wait(400);
  await take.click(); await wait(800);
  ok((await store("s.getValue(['EDIT_MASK'])")) === "{remote}" && (await store("s.getValue(['ALT_LAND_TEXT']).length")) === 10 && (await rows()).length === 6, "compare: values are taken", await rows());
  await dlg.locator("button", { hasText: T("Close", "Закрыть") }).last().click(); await wait(900);
  ok(await store("s.isDirty()") && /2/.test(await toast()), "compare: changed, not saved", await toast());
  await store("s.reset()");
  // remembered
  await p.locator("button[id$='option--compare']").click(); await wait(900);
  ok((await dlg.locator("input").first().inputValue()) === "QASCLNT500" && (await dlg.innerText()).includes(T("Select an RFC", "Выберите RFC")), "compare: last destination, no call", [await dlg.locator("input").first().inputValue(), await dlg.innerText()]);
  await p.keyboard.press("Escape"); await wait(800);

  // ------------------------------------------------ Excel
  await p.evaluate(() => { location.hash = "#/option/%2524TMP/STRUCT_OPT/ALT_LAND_TEXT"; });
  await p.waitForSelector("[id$='table--table'] .sapUiTableCnt"); await wait(1500);
  await p.locator("input[id$='table--search-I']").fill("united"); await wait(700);
  const shown = await p.evaluate(() => sap.ui.require("sap/ui/core/Element").registry.filter(o => /--table--table$/.test(o.getId()))[0].getBinding("rows").getLength());
  const [load] = await Promise.all([p.waitForEvent("download", { timeout: 60000 }), p.locator("button[id$='table--excel']").click()]);
  ok(load.suggestedFilename() === "$TMP_STRUCT_OPT_ALT_LAND_TEXT.xlsx", "Excel: file name", load.suggestedFilename());
  const xlsx = path.join(SHOTS, "f_export.xlsx"); await load.saveAs(xlsx);
  const sheet = unzip(xlsx, "xl/worksheets/sheet1.xml"), strings = unzip(xlsx, "xl/sharedStrings.xml");
  ok((sheet.match(/<row /g) || []).length === shown + 1 && /United/.test(sheet + strings), "Excel: shown rows + header", [(sheet.match(/<row /g) || []).length, shown]);
  // types: date, number, boolean
  const built = await p.evaluate(() => new Promise(r => sap.ui.require(["sap/ui/export/Spreadsheet", "zaqo/ui5/model/Excel"], (S, E) => {
    const d = E.build({ columns: [{ name: "D", label: "D", uiType: "date" }, { name: "N", label: "N", uiType: "numeric", length: 10, decimals: 2 }, { name: "B", label: "B", uiType: "boolean" }, { name: "C", label: "C", uiType: "char", length: 5 }] },
      [{ D: "2026-12-03", N: "1.50", B: true, C: "007" }]);
    new S({ workbook: { columns: d.columns }, dataSource: d.rows, fileName: "types.xlsx", showProgress: false, worker: false }).build(); r(d);
  })));
  const load2 = await p.waitForEvent("download", { timeout: 30000 }); await load2.saveAs(path.join(SHOTS, "f_types.xlsx"));
  const s2 = unzip(path.join(SHOTS, "f_types.xlsx"), "xl/worksheets/sheet1.xml");
  // 46359 = 2026-12-03
  ok(/<v>46359<\/v>/.test(s2) && /<v>1\.5<\/v>/.test(s2) && /007/.test(s2 + unzip(path.join(SHOTS, "f_types.xlsx"), "xl/sharedStrings.xml")), "Excel: types", s2.slice(-900));
  await p.locator("input[id$='table--search-I']").fill(""); await wait(400);

  // ------------------------------------------------ read only, program does not exist
  await open("ZVIEW/READ_ONLY"); await tab(1);
  ok(await p.locator("[id$='option--tech'] input:not([readonly]):not([type=search]):not([type=CheckBox]):visible").count() === 0 && await p.locator("button[id$='option--deleteOption']:visible").count() === 0, "read only: technical tab",
    await p.locator("[id$='option--tech'] input:not([readonly]):visible").evaluateAll(a => a.map(x => x.outerHTML.slice(0, 150))));
  await shot("11_readonly");
  ok((await p.locator(".sapMMsgStrip:visible", { hasText: "OTHER_USER" }).innerText()).includes("Other User (OTHER_USER)"), "lock: name of the user");
  await open("$AQO_DEMO/ZIF_AQO_BADI_TEST");
  ok(await p.locator(".sapFDynamicPageTitle .zaqoBadiIcon:visible").count() === 1, "BAdI: icon");
  await shot("11b_badi");
  await p.evaluate(() => { location.hash = "#/option/%252FABC%252FPACK/WITH_TASK"; }); await wait(2000);
  await tab(3);
  ok(await p.locator("a[id$='option--callLink']:visible").count() === 0 && (await p.locator("[id$='option--info']").innerText()).includes(T("does not exist", "Программы нет")), "info: no such program");
  await tab(2); await wait(500);
  ok((await p.locator("[id$='option--transport']").innerText()).includes(T("not in a transport", "нет в запросах")), "transports: empty");

  // ------------------------------------------------ delete an option
  await tab(1);
  await p.locator("button[id$='option--deleteOption']").click(); await wait(700);
  await p.keyboard.press("Escape"); await wait(600);
  ok((await store("s.getKey().OptionId")) === "WITH_TASK", "delete: cancel");
  await p.locator("button[id$='option--deleteOption']").click(); await wait(700);
  await shot("12_delete");
  await p.locator(".sapMMessageBoxWarning button:visible", { hasText: T("Delete", "Удалить") }).click(); await wait(1500);
  ok(await dlg.locator("button", { hasText: T("Delete", "Удалить") }).count() === 1, "delete: transport task");
  await dlg.locator("button", { hasText: T("Delete", "Удалить") }).click(); await wait(2500);
  ok((await store("s.getKey()")) === null && !(await p.evaluate(() => location.hash)).includes("WITH_TASK"), "delete: list", await p.evaluate(() => location.hash));
  ok(!(await p.locator("[id$='options--tree']").innerText()).includes("/ABC/PACK"), "delete: not in the list");
  ok(!(await p.evaluate(() => localStorage.getItem("zaqo.ui5.recent"))).includes("WITH_TASK"), "delete: not in recent");

  // phone
  await p.setViewportSize({ width: 400, height: 800 });
  await open("$TMP/STRUCT_OPT"); await wait(500);
  await shot("13_phone_values");
  await tab(1); await shot("14_phone_tech");
  const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(over <= 0, "phone: no horizontal scrolling", over);

  ok(dialogs === 0, "no browser dialogs");
  console.log(fails ? fails + " FAILED" : "ALL OK");
  await b.close(); srv.kill(); process.exit(fails ? 1 : 0);
})().catch(e => { console.log("EXC", e.message.slice(0, 1500)); srv.kill(); process.exit(1); });
