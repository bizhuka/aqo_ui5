sap.ui.define([
	"zaqo/ui5/model/Catalog",
	"zaqo/ui5/model/OptionStore"
], function (Catalog, OptionStore) {
	"use strict";

	const table = (m) => Object.assign({
		PATH: "T", TABLE_KIND: "O", UNIQUE: true, KEY_DEFKIND: "U", KEY: ["LAND1"],
		COLUMNS: [
			{ NAME: "LAND1", LABEL: "Country", UI_TYPE: "char", ROLLNAME: "T005-LAND1", F4_TABLE: "", SYS_TYPE: "C", LENGTH: 3, DECIMALS: 0 },
			{ NAME: "BUKRS", LABEL: "Company", UI_TYPE: "range", ROLLNAME: "", F4_TABLE: "", SYS_TYPE: "h", LENGTH: 0, DECIMALS: 0 },
			{ NAME: "EMAILS", LABEL: "E-mails", UI_TYPE: "table", ROLLNAME: "", F4_TABLE: "", SYS_TYPE: "h", LENGTH: 0, DECIMALS: 0 }
		]
	}, m);

	QUnit.module("Catalog");

	QUnit.test("table kind and key", (assert) => {
		const oStd = Catalog.normalize([table({ TABLE_KIND: "S", UNIQUE: false, KEY: [] })])[0];
		assert.strictEqual(oStd.KEY_DEFKIND, "D", "standard + user key without fields = default key");

		const o = table();
		Catalog.setKind(o, "H");
		assert.ok(o.UNIQUE, "hashed is unique");
		Catalog.setKind(o, "S");
		assert.notOk(o.UNIQUE, "standard is not unique");
		Catalog.setDefKind(o, "E");
		assert.deepEqual(o.KEY, [], "no fields of the empty key");
		Catalog.setKind(o, "O");
		assert.strictEqual(o.KEY_DEFKIND, "U", "sorted table has a key");
		assert.ok(Catalog.getKeyError(o), "user key needs fields");
		o.KEY = ["LAND1"];
		assert.notOk(Catalog.getKeyError(o));

		assert.deepEqual(table().COLUMNS.filter(Catalog.canBeKey).map((c) => c.NAME), ["LAND1"], "no ranges and tables in the key");
		const t = (s, a) => s + (a ? " " + a[0] : "");
		assert.strictEqual(Catalog.getSummary(table(), t), "tableKind_O, catalogUniqueKey LAND1");
		assert.strictEqual(Catalog.getSummary(table({ TABLE_KIND: "S", KEY: [] }), t), "tableKind_S");
	});

	QUnit.test("F4 tables", (assert) => {
		const field = (name, sKind, m) => Object.assign({
			name, uiType: "table", error: "", tech: { deleted: false, catalog: [table({ TABLE_KIND: sKind })] }
		}, m);
		const aFields = [
			field("SELF", "H"), field("SORTED", "O"), field("HASHED", "H"), field("STANDARD", "S"),
			field("DELETED", "H", { tech: { deleted: true, catalog: [table()] } }), field("BROKEN", "H", { error: "x" }),
			{ name: "CHAR", uiType: "char", error: "", tech: { deleted: false, catalog: null } }
		];
		assert.deepEqual(Catalog.getF4Tables(aFields, "SELF"), ["SORTED", "HASHED"]);
	});

	QUnit.module("OptionStore: field catalog");

	QUnit.test("only a changed catalog is sent", (assert) => {
		const oStore = new OptionStore({
			getOption: () => Promise.resolve({ Version: "1", Description: "D", PrevValueCnt: 5, MenuMode: "", CanEdit: true, CanEditHead: true }),
			getFields: () => Promise.resolve([{
				Name: "T", Position: 1, Label: "T", UiType: "table", Rollname: "", IsEditable: false, CanEdit: true, Error: "", HistoryCnt: 1,
				MetaJson: JSON.stringify({ name: "T", uiType: "table", columns: [{ name: "LAND1", uiType: "char", length: 3 }] }),
				ValueJson: JSON.stringify({ DATA: [] }), CatalogJson: JSON.stringify([table()])
			}])
		});
		return oStore.load({ PackageId: "P", OptionId: "O" }).then(() => {
			const oModel = oStore.getModel();
			assert.strictEqual(oModel.getProperty("/fields/0/tech/catalog/0/TABLE_KIND"), "O");

			const aCatalog = JSON.parse(JSON.stringify(oModel.getProperty("/fields/0/tech/catalog")));
			aCatalog[0].TABLE_KIND = "H";
			oStore.setCatalog("T", aCatalog);
			assert.ok(oStore.isDirty());
			const oSetting = JSON.parse(oStore.getChange("").SettingsJson).DATA[0];
			assert.strictEqual(JSON.parse(oSetting.CATALOG)[0].TABLE_KIND, "H");

			aCatalog[0].TABLE_KIND = "O";
			oStore.setCatalog("T", JSON.parse(JSON.stringify(aCatalog)));
			assert.notOk(oStore.isDirty(), "the same again");
			assert.strictEqual(oStore.getChange("").SettingsJson, "");
		});
	});
});
