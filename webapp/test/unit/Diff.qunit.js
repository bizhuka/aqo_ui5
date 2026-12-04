sap.ui.define([
	"zaqo/ui5/model/Diff",
	"zaqo/ui5/model/ValueCodec"
], function (Diff, ValueCodec) {
	"use strict";

	const col = (sName, mMore) => ValueCodec.normalizeMeta(Object.assign({ name: sName, uiType: "char" }, mMore));
	/** "=0/0 ~1/1 -2/. +./2" */
	const str = (oResult) => oResult.rows.map((o) =>
		o.status + (o.old < 0 ? "." : o.old) + "/" + (o.new < 0 ? "." : o.new)).join(" ");
	const lines = (sOld, sNew, mOptions) => Diff.compareLines(sOld.split("|").filter((s) => s !== "-"), sNew.split("|").filter((s) => s !== "-"), mOptions);

	QUnit.module("Diff: lcs");

	function naive(a, b) {
		const t = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
		for (let i = a.length - 1; i >= 0; i--) {
			for (let j = b.length - 1; j >= 0; j--) {
				t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
			}
		}
		return t[0][0];
	}

	QUnit.test("same length as the simple algorithm", (assert) => {
		let iSeed = 7;
		const rnd = (n) => {
			iSeed = (iSeed * 1103515245 + 12345) % 2147483648;
			return iSeed % n;
		};
		let iWrong = 0;
		for (let n = 0; n < 500; n++) {
			const a = Array.from({ length: rnd(15) }, () => "v" + rnd(5));
			const b = Array.from({ length: rnd(15) }, () => "v" + rnd(5));
			const p = Diff.lcs(a, b);
			const bOrder = p.every((v, i) => a[v[0]] === b[v[1]] && (!i || (v[0] > p[i - 1][0] && v[1] > p[i - 1][1])));
			if (!bOrder || p.length !== naive(a, b)) {
				iWrong++;
			}
		}
		assert.strictEqual(iWrong, 0);
		assert.deepEqual(Diff.lcs([], []), []);
		assert.deepEqual(Diff.lcs(["a"], []), []);
	});

	QUnit.test("big values", (assert) => {
		const a = Array.from({ length: 20000 }, (v, i) => "line " + i);
		const b = a.map((s, i) => (i % 3 ? s : s + "x"));
		let iStart = Date.now();
		assert.strictEqual(Diff.lcs(a, b).length, 20000 - 6667);
		assert.ok(Date.now() - iStart < 1000, "1/3 changed: " + (Date.now() - iStart) + " ms");

		iStart = Date.now();
		const p = Diff.lcs(a, a.slice().reverse());
		assert.ok(p.length >= 1 && Date.now() - iStart < 3000, "reversed: " + (Date.now() - iStart) + " ms");

		iStart = Date.now();
		const r = Diff.compareLines(a.slice(0, 5000), a.slice(0, 5000).map((s) => "other " + s));
		assert.strictEqual(r.count.equal, 0);
		assert.ok(Date.now() - iStart < 3000, "all changed: " + (Date.now() - iStart) + " ms");
	});

	QUnit.module("Diff: lines");

	QUnit.test("added, removed, changed, equal", (assert) => {
		assert.strictEqual(str(lines("a|b|c", "a|b|c")), "=0/0 =1/1 =2/2");
		assert.strictEqual(str(lines("a|c", "a|b|c")), "=0/0 +./1 =1/2");
		assert.strictEqual(str(lines("a|b|c", "a|c")), "=0/0 -1/. =2/1");
		assert.strictEqual(str(lines("a|some long text|c", "a|some new long text|c")), "=0/0 ~1/1 =2/2");
		assert.strictEqual(str(lines("a|one two|c", "a|xxxxx|c")), "=0/0 -1/. +./1 =2/2", "not similar");
		assert.strictEqual(str(lines("one", "xxxxx")), "~0/0", "1 line of 1 line");
		assert.strictEqual(str(lines("-", "a|b")), "+./0 +./1");
		assert.strictEqual(str(lines("a|b", "-")), "-0/. -1/.");
		assert.strictEqual(str(lines("-", "-")), "");
	});

	QUnit.test("similar lines are found behind new lines", (assert) => {
		assert.strictEqual(str(lines("price of item 10", "new line here|totally other|price of item 20")), "+./0 +./1 ~0/2");
		const o = lines("a|price of item 10|b", "a|first|price of item 20|b");
		assert.strictEqual(str(o), "=0/0 +./1 ~1/2 =2/3");
		assert.deepEqual(o.count, { added: 1, removed: 0, changed: 1, moved: 0, equal: 2 });
		assert.strictEqual(o.total, 2);
	});

	QUnit.test("moved", (assert) => {
		const o = lines("x|a|b|c|d", "a|b|c|d|x");
		assert.strictEqual(str(o), "m0/. =1/0 =2/1 =3/2 =4/3 m./4");
		assert.strictEqual(o.rows[0].pair, 5);
		assert.strictEqual(o.rows[5].pair, 0);
		assert.deepEqual([o.count.moved, o.total], [1, 1], "2 rows = 1 move");
		assert.strictEqual(str(lines("x|a|b", "a|b|x", { moves: false })), "-0/. =1/0 =2/1 +./2");
		assert.strictEqual(lines("|a|b", "a|b|").count.moved, 0, "empty lines do not move");
	});

	QUnit.test("ignore", (assert) => {
		assert.strictEqual(lines("A  b", "a b").total, 1);
		assert.strictEqual(lines("A  b", "a b", { ignoreCase: true }).total, 1);
		assert.strictEqual(lines("A  b", "a b", { ignoreCase: true, ignoreSpaces: true }).total, 0);
		assert.strictEqual(str(lines("x|the second line of it|y", "x|the 2nd line of it|y", { ignoreSpaces: true })), "=0/0 ~1/1 =2/2",
			"similar lines without spaces");
		assert.deepEqual(Diff.toLines("a\r\nb\nc\rd"), ["a", "b", "c", "d"]);
		assert.deepEqual(Diff.toLines(""), []);
		assert.strictEqual(Diff.compareValues("a\r\nb", "a\nb", { uiType: "string" }).total, 0, "line breaks");
	});

	QUnit.test("blocks & only differences", (assert) => {
		const o = lines("a|b|c|d|e", "a|x x|c|d|e|f");
		assert.strictEqual(str(o), "=0/0 -1/. +./1 =2/2 =3/3 =4/4 +./5");
		assert.deepEqual(Diff.getBlocks(o.rows), [{ from: 1, to: 2 }, { from: 6, to: 6 }]);
		assert.deepEqual(Diff.getVisible(o.rows, true), [{ gap: 1 }, { row: 1 }, { row: 2 }, { gap: 3 }, { row: 6 }]);
		assert.strictEqual(Diff.getVisible(o.rows, false).length, 7);
		assert.deepEqual(Diff.getBlocks([]), []);
	});

	QUnit.module("Diff: characters");

	const parts = (a) => a.map((o) => (o.diff ? "[" + o.text + "]" : o.text)).join("");
	const chars = (sOld, sNew, mOptions) => {
		const o = Diff.compareChars(sOld, sNew, mOptions);
		return parts(o.old) + " -> " + parts(o.new);
	};

	QUnit.test("compareChars", (assert) => {
		assert.strictEqual(chars("1000", "1500"), "1[0]00 -> 1[5]00");
		assert.strictEqual(chars("the old text of a line", "the new text of a line"), "the [old] text of a line -> the [new] text of a line");
		assert.strictEqual(chars("ABC", "XYZ"), "[ABC] -> [XYZ]");
		assert.strictEqual(chars("", "XYZ"), " -> [XYZ]");
		assert.strictEqual(chars("a", "a"), "a -> a");
		assert.strictEqual(chars("Some Text here", "some text  here", { ignoreCase: true, ignoreSpaces: true }), "Some Text here -> some text  here");
		assert.strictEqual(chars("Значение поля один", "Значение поля два"), "Значение поля [один] -> Значение поля [два]");
		assert.strictEqual(chars("x".repeat(5000), "y"), "[" + "x".repeat(5000) + "] -> [y]", "long text");
	});

	QUnit.module("Diff: tables");

	const KEYED = [col("ID", { isKey: true }), col("TEXT"), col("AMOUNT", { uiType: "numeric" })];
	const row = (ID, TEXT, AMOUNT) => ({ ID, TEXT, AMOUNT });

	QUnit.test("rows are matched by the key", (assert) => {
		const o = Diff.compareTable(
			[row("1", "one", "1"), row("2", "two", "2"), row("3", "three", "3")],
			[row("0", "zero", "0"), row("1", "changed", "9"), row("2", "two", "2"), row("4", "three", "3")], KEYED);
		assert.strictEqual(str(o), "+./0 ~0/1 =1/2 -2/. +./3", "another key = another row");
		assert.deepEqual(o.rows[1].cells, [1, 2]);
		assert.deepEqual(o.diffColumns, [true, true, true]);
	});

	QUnit.test("removed 1st row does not shift the others", (assert) => {
		const aNested = [col("ID"), col("MAILS", { uiType: "table", columns: [{ name: "MAIL", uiType: "char" }] })];
		const rows = (sMail) => Array.from({ length: 250 }, (v, i) => ({ ID: "K" + i, MAILS: [{ MAIL: sMail + i }] }));
		const o = Diff.compareTable(rows("a"), rows("b").slice(1), aNested);
		assert.deepEqual([o.count.removed, o.count.changed, o.count.added], [1, 249, 0], "all columns without nested tables = key");
		assert.strictEqual(o.rows[0].status, "-");
		assert.deepEqual(o.rows[5].cells, [1]);
	});

	QUnit.test("tables without a key", (assert) => {
		const aColumns = [col("A"), col("B"), col("C")];
		const abc = (A, B, C) => ({ A, B, C });
		assert.strictEqual(str(Diff.compareTable([abc("1", "2", "3")], [abc("1", "2", "4")], aColumns)), "~0/0", "similar");
		assert.strictEqual(str(Diff.compareTable([abc("1", "2", "3")], [abc("7", "8", "9")], aColumns)), "-0/. +./0", "not similar");
		const o = Diff.compareTable([abc("1", "", "3"), abc("5", "", "5")], [abc("1", "", "4"), abc("5", "", "5")], aColumns);
		assert.deepEqual(o.diffColumns, [false, false, true]);
		const m = Diff.compareTable([abc("1", "a", "3"), abc("5", "b", "5")], [abc("5", "b", "5"), abc("1", "a", "3")], aColumns);
		assert.deepEqual([m.count.moved, m.total, m.diffColumns], [1, 1, [false, false, false]], "moved row");
		assert.strictEqual(str(Diff.compareTable([], [], aColumns)), "");
	});

	QUnit.test("nested values", (assert) => {
		const aColumns = [col("ID"), col("R", {
			uiType: "range", columns: ["SIGN", "OPTION", "LOW", "HIGH"].map((name) => ({ name, uiType: "char" }))
		})];
		const r = (sLow) => [{ SIGN: "I", OPTION: "EQ", LOW: sLow, HIGH: "" }];
		const o = Diff.compareTable([{ ID: "1", R: r("10") }], [{ ID: "1", R: r("20") }], aColumns);
		assert.strictEqual(str(o), "~0/0");
		assert.deepEqual(o.rows[0].cells, [1]);
		// Order of the properties does not matter
		const o2 = Diff.compareTable([{ ID: "1", R: r("10") }], [{ R: [{ HIGH: "", LOW: "10", OPTION: "EQ", SIGN: "I" }], ID: "1" }], aColumns);
		assert.strictEqual(o2.total, 0);
		const o3 = Diff.compareTable([{ ID: "1" }], [{ ID: "1", R: [] }], aColumns);
		assert.strictEqual(o3.total, 0, "a column that did not exist");
	});

	QUnit.test("compareValues & cellText", (assert) => {
		const oFixed = col("F", { fixed: [{ key: "S", text: "Single" }] });
		assert.strictEqual(Diff.cellText("S", oFixed), "S - Single");
		assert.strictEqual(Diff.cellText(true, col("B", { uiType: "boolean" })), "X");
		assert.strictEqual(Diff.cellText([1, 2], col("T", { uiType: "table", columns: [] }), (n) => "Rows: " + n), "Rows: 2");
		assert.strictEqual(Diff.cellText(undefined, col("X")), "");
		assert.strictEqual(str(Diff.compareValues(false, true, col("B", { uiType: "boolean" }))), "+./0");
		const oRange = { uiType: "range", columns: [] };
		const o = Diff.compareValues([{ SIGN: "I", OPTION: "BT", LOW: "1", HIGH: "5" }], [{ SIGN: "I", OPTION: "BT", LOW: "1", HIGH: "7" },
			{ SIGN: "E", OPTION: "EQ", LOW: "3", HIGH: "" }], oRange);
		assert.deepEqual([o.old, o.new], [["1 … 5"], ["1 … 7", "!(3)"]]);
		assert.strictEqual(str(o), "~0/0 +./1");
	});
});
