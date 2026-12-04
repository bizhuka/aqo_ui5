sap.ui.define([
	"sap/ui/core/IconPool",
	"zaqo/ui5/model/Compare",
	"zaqo/ui5/model/Excel",
	"zaqo/ui5/model/FieldTypes",
	"zaqo/ui5/model/OptionStore"
], function (IconPool, Compare, Excel, FieldTypes, OptionStore) {
	"use strict";

	const wire = (v) => JSON.stringify({ DATA: v });

	// ------------------------------------------------------------------ types

	QUnit.module("FieldTypes");

	QUnit.test("icons exist", (assert) => {
		FieldTypes.getIcons().forEach((s) => assert.ok(IconPool.getIconInfo(s), s));
		["compare", "share-2", "sys-help", "excel-attachment", "action-settings", "hint", "shipping-status", "undo", "question-mark", "arrow-left"]
			.forEach((s) => assert.ok(IconPool.getIconInfo("sap-icon://" + s), s));
	});

	QUnit.test("text", (assert) => {
		const text = (oMeta, sError) => FieldTypes.getText({ meta: oMeta, error: sError }, (s, a) => s + (a ? a[0] : ""));
		assert.strictEqual(text({ uiType: "char", length: 30 }), "type_char 30");
		assert.strictEqual(text({ uiType: "numeric", length: 15, decimals: 2 }), "type_numeric 15.2");
		assert.strictEqual(text({ uiType: "date", length: 8 }), "type_date");
		assert.strictEqual(text({ uiType: "char", length: 1, fixed: [] }), "type_fixed 1");
		assert.strictEqual(text({ uiType: "table", columns: [{}, {}] }), "type_table, columnCount2");
		assert.strictEqual(text({ uiType: "" }), "type_unknown");
		assert.strictEqual(text(null, "Error"), "type_unknown");
	});

	// ------------------------------------------------------------------ compare

	QUnit.module("Compare");

	QUnit.test("status", (assert) => {
		const remote = (Name, Position, v, mMore) => Object.assign({
			Name, Position, Label: Name, InLocal: true, InRemote: true, SameType: true, Error: "", System: "QAS/500",
			MetaJson: JSON.stringify({ name: Name, uiType: "char" }), ValueJson: wire(v)
		}, mMore);
		const local = (name, value, mMore) => Object.assign({ name, value, canEdit: true, error: "", meta: { uiType: "char" } }, mMore);
		const aRows = Compare.build([
			remote("EQ", 1, "1"), remote("TYPE", 2, "1", { SameType: false }), remote("DIFF", 3, "2"), remote("HERE", 4, "", { InRemote: false }),
			remote("THERE", 5, "9", { InLocal: false, SameType: false }), remote("ERR", 6, "", { Error: "Wrong", ValueJson: "", MetaJson: "" }),
			remote("LERR", 7, "1"), remote("RO", 8, "2")
		], [
			local("EQ", "1"), local("TYPE", "1"), local("DIFF", "1"), local("HERE", "1"), local("ERR", "1"), local("LERR", null, { error: "Local" }),
			local("RO", "1", { canEdit: false })
		]);
		assert.strictEqual(aRows.map((o) => o.name + ":" + o.status).join(" "),
			"DIFF:differ RO:differ HERE:onlyHere THERE:onlyThere ERR:error LERR:error TYPE:type EQ:equal");
		assert.strictEqual(aRows.filter((o) => o.canTake).map((o) => o.name).join(), "DIFF");
		assert.strictEqual(aRows.find((o) => o.name === "THERE").remote, "9");
		assert.deepEqual(Compare.count(aRows), { differ: 2, onlyHere: 1, onlyThere: 1, error: 2, type: 1, equal: 1 });
	});

	// ------------------------------------------------------------------ Excel

	QUnit.module("Excel");

	const META = {
		columns: [
			{ name: "/ABC/F", label: "Text", uiType: "char", length: 10 }, { name: "NUMC", label: "Id", uiType: "numc", length: 5 },
			{ name: "SUM", label: "Id", uiType: "numeric", length: 15, decimals: 2 }, { name: "BIG", label: "", uiType: "numeric", length: 31, decimals: 0 },
			{ name: "DATE", label: "Date", uiType: "date", length: 8 }, { name: "FLAG", label: "Flag", uiType: "boolean" },
			{ name: "RANGE", label: "Range", uiType: "range" }, { name: "SUB", label: "Sub", uiType: "table", columns: [] },
			{ name: "FIX", label: "Fix", uiType: "char", length: 1, fixed: [{ key: "A", text: "First" }] }, { name: "MEMO", label: "Memo", uiType: "string" }
		]
	};
	const row = (m) => Object.assign({
		"/ABC/F": "", NUMC: "", SUM: "", BIG: "", DATE: "", FLAG: false, RANGE: [], SUB: [], FIX: "", MEMO: ""
	}, m);

	QUnit.test("columns and values", (assert) => {
		const oData = Excel.build(META, [row({
			"/ABC/F": "=1+1", NUMC: "00012", SUM: "-10.50", BIG: "1234567890123456789", DATE: "2026-12-03", FLAG: true,
			RANGE: [{ SIGN: "I", OPTION: "EQ", LOW: "1", HIGH: "" }], SUB: [{ A: "1" }], FIX: "A", MEMO: "x".repeat(40000)
		}), row({})]);
		assert.strictEqual(oData.columns.map((o) => o.type).join(), "String,String,Number,String,Date,Boolean,String,String,String,String");
		assert.strictEqual(oData.columns.map((o) => o.label).join(), "Text,Id (NUMC),Id (SUM),(BIG),Date,Flag,Range,Sub,Fix,Memo");
		const o = oData.rows[0];
		assert.strictEqual(o.C0, "=1+1", "property without a path");
		assert.strictEqual(o.C1, "00012", "leading zeros");
		assert.strictEqual(o.C2, -10.5);
		assert.strictEqual(o.C3, "1234567890123456789", "no rounding");
		assert.strictEqual(o.C4.toISOString(), "2026-12-03T00:00:00.000Z");
		assert.strictEqual(o.C5, true);
		assert.strictEqual(o.C6, "1");
		assert.strictEqual(o.C7, "[{\"A\":\"1\"}]");
		assert.strictEqual(o.C8, "A - First");
		assert.strictEqual(o.C9.length, 32767);
		assert.strictEqual(oData.rows[1].C2, null);
		assert.strictEqual(oData.rows[1].C4, null);
		assert.strictEqual(oData.rows[1].C5, false);
	});

	QUnit.test("wrong input, names", (assert) => {
		assert.strictEqual(Excel.getType(META.columns[2], [row({ SUM: "abc" })]), "String");
		assert.strictEqual(Excel.getType(META.columns[4], [row({ DATE: "tomorrow" })]), "String");
		assert.strictEqual(Excel.getFileName(["/ABC/PACK", "OPT", "F.4.EMAILS"]), "ABC_PACK_OPT_F.4.EMAILS.xlsx");
		assert.strictEqual(Excel.getSheetName("A[1]/B: a very long name of the sheet"), "A_1__B_ a very long name of the".slice(0, 31));
	});

	// ------------------------------------------------------------------ store

	QUnit.module("OptionStore: settings");

	const field = (Name, m) => Object.assign({
		Name, Position: 1, Label: Name + " label", UiType: "char", Rollname: "", IsEditable: false, CanEdit: true, Error: "", HistoryCnt: 1,
		MetaJson: JSON.stringify({ name: Name, uiType: "char", length: 10 }), ValueJson: wire("1")
	}, m);
	function createStore() {
		const oCalls = { saved: null, deleted: null };
		const oStore = new OptionStore({
			getOption: () => Promise.resolve({ Version: "7", Description: "D", PrevValueCnt: 5, MenuMode: "", CanEdit: true, CanEditHead: true }),
			getFields: () => Promise.resolve([field("A", { Position: 1 }), field("B", { Position: 2 })]),
			saveChanges: (o) => {
				oCalls.saved = o;
				return Promise.resolve({ Info: "ok" });
			},
			deleteOption: (...a) => {
				oCalls.deleted = a;
				return Promise.resolve({ Info: "deleted" });
			}
		});
		return oStore.load({ PackageId: "P", OptionId: "O" }).then(() => ({ store: oStore, calls: oCalls, model: oStore.getModel() }));
	}

	QUnit.test("only changes are sent", (assert) => createStore().then(({ store, model }) => {
		assert.notOk(store.isDirty());
		assert.strictEqual(model.getProperty("/edit/menuMode"), "0", "initial = View");
		assert.strictEqual(store.getChange("").SettingsJson, "");
		assert.strictEqual(store.getChange("").MenuMode, "");

		model.setProperty("/edit/menuMode", "2");
		model.setProperty("/fields/0/tech/label", "New");
		store.touchTech(0);
		assert.ok(store.isDirty() && model.getProperty("/fields/0/techDirty") && !model.getProperty("/fields/1/techDirty"));
		const oChange = store.getChange("TASK");
		assert.strictEqual(oChange.MenuMode, "2");
		assert.deepEqual(JSON.parse(oChange.SettingsJson), { DATA: [{ NAME: "A", LABEL: "New", ROLLNAME: "", IS_EDITABLE: "", DELETED: "", CATALOG: "" }] });
		assert.deepEqual(JSON.parse(oChange.FieldsJson), { DATA: [] });

		store.reset();
		assert.notOk(store.isDirty());
		assert.strictEqual(model.getProperty("/fields/0/tech/label"), "A label");
		assert.strictEqual(model.getProperty("/edit/menuMode"), "0");
	}));

	QUnit.test("delete a field", (assert) => createStore().then(({ store, model }) => {
		store.setValue(["B"], "2");
		store.setDeleted("B", true);
		assert.notOk(model.getProperty("/fields/1/canEdit"));
		const oChange = store.getChange("");
		assert.deepEqual(JSON.parse(oChange.FieldsJson), { DATA: [] }, "the value is not sent");
		assert.strictEqual(JSON.parse(oChange.SettingsJson).DATA[0].DELETED, "X");
		store.setDeleted("B", false);
		assert.ok(model.getProperty("/fields/1/canEdit"));
		assert.strictEqual(JSON.parse(store.getChange("").FieldsJson).DATA.length, 1, "undo keeps the value");
		assert.strictEqual(store.getChange("").SettingsJson, "");
	}));

	QUnit.test("delete the option", (assert) => createStore().then(({ store, calls, model }) =>
		store.deleteOption("TASK").then((sInfo) => {
			assert.strictEqual(sInfo, "deleted");
			assert.deepEqual(calls.deleted, [{ PackageId: "P", OptionId: "O" }, "7", "TASK"]);
			assert.strictEqual(store.getKey(), null);
			assert.notOk(model.getProperty("/loaded") || model.getProperty("/busy"));
		})));
});
