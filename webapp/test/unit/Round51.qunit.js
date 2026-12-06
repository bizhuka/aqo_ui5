sap.ui.define([
	"zaqo/ui5/model/OptionStore"
], function (OptionStore) {
	"use strict";

	const field = (sName, iPos) => ({
		Name: sName, Position: iPos, Label: sName, UiType: "char", Rollname: "", IsEditable: false, CanEdit: true, Error: "", HistoryCnt: 1,
		MetaJson: JSON.stringify({ name: sName, uiType: "char", length: 10 }), ValueJson: JSON.stringify({ DATA: "" }), CatalogJson: ""
	});

	const store = () => new OptionStore({
		getOption: () => Promise.resolve({ Version: "1", Description: "D", PrevValueCnt: 5, MenuMode: "", CanEdit: true, CanEditHead: true }),
		getFields: () => Promise.resolve([field("C", 3), field("A", 1), field("B", 2)])
	});

	QUnit.module("OptionStore: order of the fields");

	QUnit.test("drag & drop changes only the position", (assert) => {
		const oStore = store();
		return oStore.load({ PackageId: "P", OptionId: "O" }).then(() => {
			const oModel = oStore.getModel();
			assert.deepEqual(oStore.getOrder(), ["A", "B", "C"], "by Position");
			assert.strictEqual(oStore.getChange("").SettingsJson, "", "nothing moved");

			// C before A: the model paths stay
			oStore.moveField(2, 0, false);
			assert.strictEqual(oModel.getProperty("/fields/2/name"), "C", "the same path");
			assert.deepEqual(oStore.getOrder(), ["C", "A", "B"]);
			assert.ok(oStore.isDirty());
			assert.ok(oModel.getProperty("/orderDirty"));
			assert.deepEqual(JSON.parse(oStore.getChange("").SettingsJson), { DATA: [], ORDER: ["C", "A", "B"] });

			// A after B
			oStore.moveField(0, 1, true);
			assert.deepEqual(oStore.getOrder(), ["C", "B", "A"]);

			// Deleted fields are not sent
			oStore.setDeleted("B", true);
			const oJson = JSON.parse(oStore.getChange("").SettingsJson);
			assert.deepEqual(oJson.ORDER, ["C", "A"]);
			assert.strictEqual(oJson.DATA[0].DELETED, "X");

			oStore.reset();
			assert.deepEqual(oStore.getOrder(), ["A", "B", "C"], "reset");
			assert.notOk(oStore.isDirty());
		});
	});

	QUnit.test("back to the old order = no change", (assert) => {
		const oStore = store();
		return oStore.load({ PackageId: "P", OptionId: "O" }).then(() => {
			oStore.moveField(0, 2, true);
			assert.ok(oStore.isDirty());
			oStore.moveField(0, 1, false);
			assert.deepEqual(oStore.getOrder(), ["A", "B", "C"]);
			assert.notOk(oStore.isDirty());
			oStore.moveField(1, 1, false);
			assert.notOk(oStore.isDirty(), "on itself");
		});
	});
});
