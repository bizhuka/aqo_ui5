sap.ui.define([
	"zaqo/ui5/model/ValueCodec",
	"zaqo/ui5/model/OptionStore",
	"zaqo/ui5/model/OptionTree"
], function (ValueCodec, OptionStore, OptionTree) {
	"use strict";

	QUnit.module("ValueCodec");

	QUnit.test("wire format is lossless", (assert) => {
		[
			"12345678901234567890123456789.99", "Line 1\r\nLine \"2\" \\ \t<&>", "", true, false,
			[{ SIGN: "E", OPTION: "NB", LOW: "1", HIGH: "5" }, { SIGN: "I", OPTION: "NP", LOW: "1*", HIGH: "" }],
			[{ A: "1", B: [{ C: "2" }] }]
		].forEach((v) => assert.deepEqual(ValueCodec.parse(ValueCodec.serialize(v)), v));
	});

	QUnit.test("parseNumber", (assert) => {
		assert.strictEqual(ValueCodec.parseNumber("1 234,50"), "1234.50");
		assert.strictEqual(ValueCodec.parseNumber("1.234,50"), "1234.50");
		assert.strictEqual(ValueCodec.parseNumber("1,234.50"), "1234.50");
		assert.strictEqual(ValueCodec.parseNumber("1 234.5"), "1234.5");
		assert.strictEqual(ValueCodec.parseNumber("12.5-"), "-12.5");
		assert.strictEqual(ValueCodec.parseNumber("12345678901234567890123456789.99"), "12345678901234567890123456789.99");
		assert.strictEqual(ValueCodec.parseNumber("abc"), "abc");
		assert.strictEqual(ValueCodec.parseNumber(""), "");
	});

	QUnit.test("validate", (assert) => {
		const oSum = { uiType: "numeric", length: 23, decimals: 2, signed: true };
		const fn = ValueCodec.validate;
		assert.strictEqual(fn("-123.45", oSum), "");
		assert.strictEqual(fn("123456789012345678901.99", oSum), "");
		assert.strictEqual(fn("1234567890123456789012.99", oSum), "errTooLong");
		assert.strictEqual(fn("1.234", oSum), "errDecimals");
		assert.strictEqual(fn("1.200", oSum), "");
		assert.strictEqual(fn("x", oSum), "errNumber");
		assert.strictEqual(fn("-", oSum), "errNumber");
		assert.strictEqual(fn("", oSum), "");
		assert.strictEqual(fn("-1", { uiType: "numeric" }), "errSign");
		assert.strictEqual(fn("1E5", { uiType: "numeric" }), "");
		assert.strictEqual(fn("12a", { uiType: "numc", length: 8 }), "errDigits");
		assert.strictEqual(fn("12345", { uiType: "char", length: 4 }), "errTooLong");
		assert.strictEqual(fn("2026-12-31", { uiType: "date" }), "");
		assert.strictEqual(fn("31.12.2026", { uiType: "date" }), "errDate");
		assert.strictEqual(fn("25", { uiType: "time" }), "errTime");
		assert.strictEqual(fn(true, { uiType: "boolean" }), "");
	});

	QUnit.test("ranges", (assert) => {
		assert.strictEqual(ValueCodec.rangeRowToText({ SIGN: "I", OPTION: "EQ", LOW: "1000", HIGH: "" }), "1000");
		assert.strictEqual(ValueCodec.rangeRowToText({ SIGN: "E", OPTION: "BT", LOW: "1", HIGH: "5" }), "!(1 … 5)");
		assert.strictEqual(ValueCodec.rangeRowToText({ SIGN: "I", OPTION: "NB", LOW: "1", HIGH: "5" }), "∉ 1 … 5");
		assert.strictEqual(ValueCodec.rangeRowToText({ SIGN: "E", OPTION: "NP", LOW: "1*", HIGH: "" }), "!(≉ 1*)");
		const aRange = [1, 2, 3].map((i) => ({ SIGN: "I", OPTION: "EQ", LOW: String(i), HIGH: "" }));
		assert.strictEqual(ValueCodec.rangeToText(aRange, 2), "1; 2; … +1");
		assert.strictEqual(ValueCodec.rangeToText([]), "");
		assert.strictEqual(ValueCodec.rangeRowToText({ SIGN: "I", OPTION: "NE", LOW: "", HIGH: "" }), "≠ ''");
	});

	QUnit.test("fixed values", (assert) => {
		const oMeta = ValueCodec.normalizeMeta({ name: "F", fixed: [{ key: "S", text: "Single" }, { text: "(Empty)" }] });
		assert.deepEqual(oMeta.fixed[1], { key: "", text: "(Empty)" });
		assert.strictEqual(ValueCodec.fixedText("S", oMeta), "S - Single");
		assert.strictEqual(ValueCodec.fixedText("X", oMeta), "X", "unknown value is kept");
		assert.strictEqual(ValueCodec.fixedKey("S - Single", oMeta), "S");
		assert.strictEqual(ValueCodec.fixedKey("s", oMeta), "S");
		assert.strictEqual(ValueCodec.fixedKey("X", oMeta), "X");
		assert.strictEqual(ValueCodec.fixedKey("", oMeta), "");
		assert.strictEqual(ValueCodec.fixedText("", oMeta), "(Empty)");
		assert.strictEqual(ValueCodec.fixedKey("(Empty)", oMeta), "");
	});

	QUnit.test("paths", (assert) => {
		const aPath = ["ALT_LAND_TEXT", 4, "EMAILS", 0, "EMAIL"];
		assert.strictEqual(ValueCodec.pathToAbap(aPath), "ALT_LAND_TEXT[5]/EMAILS[1]/EMAIL");
		assert.deepEqual(ValueCodec.abapToPath("ALT_LAND_TEXT[5]/EMAILS[1]/EMAIL"), aPath);
		assert.deepEqual(ValueCodec.urlToPath(ValueCodec.pathToUrl(aPath)), aPath);
		assert.strictEqual(ValueCodec.pathToF4(aPath), "ALT_LAND_TEXT/EMAILS/EMAIL");
		assert.deepEqual(ValueCodec.abapToPath(""), []);
	});

	QUnit.test("rows & line breaks", (assert) => {
		const oMeta = { columns: [{ name: "A", uiType: "char" }, { name: "B", uiType: "boolean" }, { name: "C", uiType: "range" }] };
		assert.deepEqual(ValueCodec.newRow(oMeta), { A: "", B: false, C: [] });
		assert.deepEqual(Object.keys(ValueCodec.newRow(oMeta)), ["A", "B", "C"]);
		assert.strictEqual(ValueCodec.restoreLineBreaks("1\n2", "1\r\n"), "1\r\n2");
		assert.strictEqual(ValueCodec.restoreLineBreaks("1\n2", "1\n"), "1\n2");
	});

	QUnit.module("OptionTree");

	QUnit.test("folders are the same as in the GUI", (assert) => {
		const mFolders = {
			ZPT_002: "ZPT", ZPY047: "ZPY", $TMP: "$TMP", $SHERLOCK: "$SHERLOCK", ZPA_081_TEST: "ZPA", ZHR: "ZHR", ZHR_: "ZHR_", "/ABC/PACK": "/ABC/PACK"
		};
		Object.keys(mFolders).forEach((s) => assert.strictEqual(OptionTree.getFolder(s), mFolders[s], s));
	});

	QUnit.test("build", (assert) => {
		const aTree = OptionTree.build([
			{ PackageId: "ZPT_007", OptionId: "RPTIME00" }, { PackageId: "ZBC", OptionId: "A" },
			{ PackageId: "ZPT_007", OptionId: "REPORT" }, { PackageId: "ZPT_002", OptionId: "MAIN" }
		]);
		assert.deepEqual(aTree.map((o) => [o.folder, o.count]), [["ZBC", 1], ["ZPT", 3]]);
		assert.deepEqual(aTree[1].options.map((o) => o.PackageId + o.OptionId), ["ZPT_002MAIN", "ZPT_007REPORT", "ZPT_007RPTIME00"]);
	});

	// ------------------------------------------------------------------ store

	function createService() {
		return {
			saved: [],
			getOption: (oKey) => Promise.resolve(Object.assign({
				Version: "V1", Description: "Text", PrevValueCnt: 5, CanEdit: true
			}, oKey)),
			getFields: () => Promise.resolve([
				{ Name: "T", Position: 2, CanEdit: true, Error: "", MetaJson: "{\"name\":\"T\",\"uiType\":\"table\",\"columns\":[{\"name\":\"A\",\"uiType\":\"char\"}]}", ValueJson: "{\"DATA\":[{\"A\":\"1\"},{\"A\":\"2\"}]}" },
				{ Name: "N", Position: 1, CanEdit: true, Error: "", MetaJson: "{\"name\":\"N\",\"uiType\":\"numeric\"}", ValueJson: "{\"DATA\":\"1.00\"}" },
				{ Name: "X", Position: 3, CanEdit: false, Error: "Not supported", MetaJson: "", ValueJson: "" }
			]),
			saveChanges: function (oChange) {
				this.saved.push(oChange);
				return this.error ? Promise.reject(this.error) : Promise.resolve({ Info: "OK" });
			}
		};
	}

	const KEY = { PackageId: "$TMP", OptionId: "OPT" };

	QUnit.module("OptionStore", {
		beforeEach: function () {
			this.service = createService();
			this.store = new OptionStore(this.service);
			return this.store.load(KEY);
		}
	});

	QUnit.test("load", function (assert) {
		const oData = this.store.getModel().getData();
		assert.deepEqual(oData.fields.map((o) => o.name), ["N", "T", "X"], "sorted by position");
		assert.strictEqual(oData.fields[2].error, "Not supported");
		assert.notOk(this.store.isDirty());
		assert.ok(this.store.isOpen(KEY));
		assert.strictEqual(this.store.toModelPath(["T", 1, "A"]), "/fields/1/value/1/A");
		assert.deepEqual(this.store.fromModelPath("/fields/1/value/1/A"), ["T", 1, "A"]);
	});

	QUnit.test("only changed fields are sent", function (assert) {
		this.store.setValue(["T", 1, "A"], "3");
		assert.ok(this.store.isDirty());
		const oChange = this.store.getChange("TASK");
		assert.strictEqual(oChange.Version, "V1");
		assert.strictEqual(oChange.Task, "TASK");
		assert.deepEqual(JSON.parse(oChange.FieldsJson), { DATA: [{ NAME: "T", VALUE: "{\"DATA\":[{\"A\":\"1\"},{\"A\":\"3\"}]}" }] });

		this.store.setValue(["T", 1, "A"], "2");
		assert.notOk(this.store.isDirty(), "the same value again");
	});

	QUnit.test("header & reset", function (assert) {
		this.store.getModel().setProperty("/edit/description", "New");
		this.store._onChange("/edit/description");
		assert.ok(this.store.isDirty());
		this.store.setValue(["N"], "5");
		this.store.reset();
		assert.notOk(this.store.isDirty());
		assert.strictEqual(this.store.getValue(["N"]), "1.00");
		assert.strictEqual(this.store.getModel().getProperty("/edit/description"), "Text");
	});

	QUnit.test("errors", function (assert) {
		this.service.error = Object.assign(new Error("Text"), { messages: [{ path: "T[2]/A", text: "Wrong" }, { path: "N", text: "Wrong N" }] });
		this.store.setValue(["T", 1, "A"], "3");
		return this.store.save("").then(() => assert.ok(false), () => {
			const oModel = this.store.getModel();
			assert.deepEqual(oModel.getProperty("/errors"), { "T[2]/A": "Wrong", N: "Wrong N" });
			assert.strictEqual(oModel.getProperty("/messages").length, 2);
			assert.ok(this.store.isDirty(), "changes are kept");
			assert.notOk(oModel.getProperty("/busy"));
			this.store.setValue(["T", 1, "A"], "4");
			assert.deepEqual(oModel.getProperty("/errors"), { N: "Wrong N" }, "errors of the changed field are deleted");
		});
	});

	QUnit.test("save reloads the option", function (assert) {
		this.store.setValue(["N"], "2");
		return this.store.save("").then((sInfo) => {
			assert.strictEqual(sInfo, "OK");
			assert.notOk(this.store.isDirty());
			assert.notOk(this.store.getModel().getProperty("/busy"));
		});
	});
});
