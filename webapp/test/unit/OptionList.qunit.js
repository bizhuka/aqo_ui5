sap.ui.define([
	"zaqo/ui5/model/Dates",
	"zaqo/ui5/model/OptionList"
], function (Dates, OptionList) {
	"use strict";

	const NOW = new Date(2026, 11, 3, 10, 0);
	const opt = (PackageId, OptionId, mMore) => Object.assign({ PackageId, OptionId, CreatedDate: "2020-01-01", CreatedBy: "A", Caller: "" }, mMore);
	const OPTIONS = [
		opt("ZPT_002", "MAIN", { CreatedDate: "2026-11-20", CreatedBy: "B", Description: "Time" }),
		opt("$TMP", "DEFAULT", { Caller: "ZREPORT" }),
		opt("ZPT_001", "REPORT", { CreatedDate: "2026-09-10", LockedBy: "C" }),
		opt("ZPY_001", "DEFAULT", { CreatedDate: "", CreatedBy: "" })
	];
	const settings = (m) => Object.assign(OptionList.getDefaults(), m);
	const ids = (m) => OptionList.build(OPTIONS, settings(m), NOW).map((o) => o.PackageId + "/" + o.OptionId).join(" ");

	QUnit.module("OptionList");

	QUnit.test("sort", (assert) => {
		assert.strictEqual(ids(), "$TMP/DEFAULT ZPT_001/REPORT ZPT_002/MAIN ZPY_001/DEFAULT");
		assert.strictEqual(ids({ descending: true }), "ZPY_001/DEFAULT ZPT_002/MAIN ZPT_001/REPORT $TMP/DEFAULT");
		assert.strictEqual(ids({ sort: "option" }), "$TMP/DEFAULT ZPY_001/DEFAULT ZPT_002/MAIN ZPT_001/REPORT");
		assert.strictEqual(ids({ sort: "created", descending: true }), "ZPT_002/MAIN ZPT_001/REPORT $TMP/DEFAULT ZPY_001/DEFAULT");
		assert.strictEqual(ids({ sort: "unknown" }), ids());
		assert.strictEqual(OPTIONS[0].OptionId, "MAIN", "the source is not changed");
	});

	QUnit.test("group", (assert) => {
		const groups = (m) => OptionList.build(OPTIONS, settings(m), NOW).map((o) => o.group).join();
		assert.strictEqual(groups({ group: "folder" }), "$TMP,ZPT,ZPT,ZPY");
		assert.strictEqual(groups({ group: "year" }), "2026,2026,2020,", "the newest first");
		assert.strictEqual(ids({ group: "folder", sort: "option" }), "$TMP/DEFAULT ZPT_002/MAIN ZPT_001/REPORT ZPY_001/DEFAULT");
	});

	QUnit.test("filter & search", (assert) => {
		assert.strictEqual(ids({ days: 30 }), "ZPT_002/MAIN");
		assert.strictEqual(ids({ days: 90 }), "ZPT_001/REPORT ZPT_002/MAIN");
		assert.strictEqual(ids({ users: ["A"] }), "$TMP/DEFAULT ZPT_001/REPORT");
		assert.strictEqual(ids({ users: ["A"], locked: true }), "ZPT_001/REPORT");
		assert.strictEqual(OptionList.search(OPTIONS, "zrep").length, 1);
		assert.strictEqual(OptionList.search(OPTIONS, "").length, 4);
		assert.notOk(OptionList.hasFilter(settings()));
		assert.ok(OptionList.hasFilter(settings({ days: 30 })));
		assert.deepEqual(OPTIONS.map(OptionList.getDetail), ["Time", "ZREPORT", "", ""]);
	});

	QUnit.test("recent", (assert) => {
		const time = (iDay, iHour) => new Date(2026, 11, iDay, iHour).getTime();
		let aRecent = OptionList.normalizeRecent(["$TMP DEFAULT", "DELETED X", null]);
		assert.strictEqual(aRecent.length, 2, "old format");
		aRecent = OptionList.addRecent(aRecent, "ZPT_001 REPORT", new Date(2026, 10, 30, 8).getTime());
		aRecent = OptionList.addRecent(aRecent, "ZPT_002 MAIN", time(2, 23));
		aRecent = OptionList.addRecent(aRecent, "ZPY_001 DEFAULT", time(3, 0));
		const a = OptionList.buildRecent(OPTIONS, aRecent, NOW);
		assert.deepEqual(a.map((o) => [o.PackageId, o.group]),
			[["ZPY_001", "today"], ["ZPT_002", "yesterday"], ["ZPT_001", "week"], ["$TMP", "earlier"]]);
		assert.strictEqual(OptionList.addRecent(aRecent, "$TMP DEFAULT", 1)[0].id, "$TMP DEFAULT");
		assert.strictEqual(OptionList.addRecent(aRecent, "$TMP DEFAULT", 1).length, 5, "no duplicates");
		let aMany = [];
		for (let i = 0; i < 30; i++) {
			aMany = OptionList.addRecent(aMany, "O" + i, i);
		}
		assert.strictEqual(aMany.length, 20);
		assert.deepEqual(OptionList.normalizeRecent(null), []);
	});

	QUnit.test("Dates", (assert) => {
		assert.strictEqual(Dates.parse("2026-02-30x"), null);
		assert.strictEqual(Dates.parse(""), null);
		assert.strictEqual(Dates.format("unknown"), "unknown");
		assert.strictEqual(Dates.daysBetween(new Date(2026, 2, 28, 23), new Date(2026, 2, 29, 1)), 1, "calendar days");
	});
});
