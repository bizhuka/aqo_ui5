// Runs webapp/test/unit/unit.html: node test/browser/qunit.js
// Needs an installed Chrome (or Edge: set BROWSER_CHANNEL=msedge) and internet access (UI5 from the CDN)
const { chromium } = require("playwright-core");
const path = require("path");
const PORT = "8089";
const srv = require("child_process").spawn(process.execPath, [path.join(__dirname, "..", "server.js"), PORT]);
const launch = () => chromium.launch({ channel: process.env.BROWSER_CHANNEL || "chrome" });
(async () => {
  await new Promise(r => setTimeout(r, 1500));
  const b = await launch();
  const p = await b.newPage();
  p.on("console", m => { if (m.type() === "error") console.log("ERR", m.text().slice(0, 300)); });
  p.on("pageerror", e => console.log("PAGE", e.message));
  await p.goto("http://localhost:" + PORT + "/test/unit/unit.html");
  await p.waitForFunction(() => window.QUnit && QUnit.config.stats && /completed/.test((document.getElementById("qunit-testresult") || {}).textContent || ""), null, { timeout: 60000 });
  console.log(await p.textContent("#qunit-testresult"));
  console.log(await p.$$eval("#qunit-tests > li.fail", a => a.map(x => x.innerText).join("\n---\n")));
  const failed = await p.$$eval("#qunit-tests > li.fail", a => a.length);
  await b.close(); srv.kill(); process.exit(failed ? 1 : 0);
})().catch(e => { console.log("FAIL", e.message); srv.kill(); process.exit(1); });
