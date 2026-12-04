/** Editor of a range: all signs & options, nothing is lost */
sap.ui.define([
	"sap/m/Button",
	"sap/m/Column",
	"sap/m/ColumnListItem",
	"sap/m/Dialog",
	"sap/m/Select",
	"sap/m/Table",
	"sap/m/Text",
	"sap/m/OverflowToolbar",
	"sap/m/ToolbarSpacer",
	"sap/ui/core/Item",
	"sap/ui/model/json/JSONModel",
	"sap/ui/base/ManagedObject",
	"zaqo/ui5/control/CellFactory",
	"zaqo/ui5/model/ValueCodec"
], function (Button, Column, ColumnListItem, Dialog, Select, Table, Text, OverflowToolbar, ToolbarSpacer, Item, JSONModel,
	ManagedObject, CellFactory, ValueCodec) {
	"use strict";

	/**
	 * @param {object} mParam
	 * @param {Array} mParam.value current lines
	 * @param {object} mParam.meta description
	 * @param {boolean} mParam.editable change mode
	 * @param {object} mParam.handler { getText, onF4( oInput, sF4Path, oMeta ) }
	 * @param {string} mParam.f4Path path of the range
	 * @param {sap.ui.core.Control} mParam.owner parent
	 * @returns {Promise<Array|null>} new lines, null = cancelled
	 */
	function open(mParam) {
		const t = mParam.handler.getText;
		const oLow = mParam.meta.columns.find((o) => o.name === "LOW");
		const oHigh = mParam.meta.columns.find((o) => o.name === "HIGH");
		const oModel = new JSONModel({ rows: ValueCodec.clone(mParam.value || []), errors: {} });
		oModel.setSizeLimit(1000000);

		// Cells are created by the common factory, but with their own model
		const oCellHandler = {
			getText: t,
			toPath: () => null,
			onF4: mParam.handler.onF4
		};
		const fnCell = (oMeta, sName) => CellFactory.create(oMeta, {
			path: sName, editable: mParam.editable, inTable: true, f4Path: mParam.f4Path, handler: oCellHandler
		});
		const fnSelect = (aKeys, sName, sPrefix) => new Select({
			selectedKey: "{opt>" + sName + "}",
			editable: mParam.editable,
			width: "100%",
			forceSelection: false,
			items: aKeys.map((s) => new Item({ key: s, text: t(sPrefix + s) }))
		});

		const oTable = new Table({
			mode: mParam.editable ? "MultiSelect" : "None",
			growing: true,
			growingThreshold: 50,
			sticky: ["ColumnHeaders", "HeaderToolbar"],
			noDataText: t("rangeNoData"),
			columns: [
				new Column({ width: "9.5rem", header: new Text({ text: t("rangeSign") }) }),
				new Column({ width: "11rem", header: new Text({ text: t("rangeOption") }) }),
				new Column({ header: new Text({ text: t("rangeLow") }) }),
				new Column({ header: new Text({ text: t("rangeHigh") }) })
			],
			headerToolbar: new OverflowToolbar({
				visible: mParam.editable,
				content: [
					new ToolbarSpacer(),
					new Button({
						icon: "sap-icon://add", text: t("add"),
						press: () => {
							const aRows = oModel.getProperty("/rows");
							aRows.push({ SIGN: "I", OPTION: "EQ", LOW: "", HIGH: "" });
							oModel.setProperty("/rows", aRows.slice());
						}
					}),
					new Button({
						icon: "sap-icon://delete", text: t("delete"),
						press: () => {
							const aRemove = oTable.getSelectedContexts().map((o) => o.getObject());
							oTable.removeSelections(true);
							oModel.setProperty("/rows", oModel.getProperty("/rows").filter((o) => !aRemove.includes(o)));
						}
					})
				]
			})
		});
		oTable.setModel(oModel, "opt");
		oTable.bindItems({
			path: "opt>/rows",
			factory: () => {
				const oHighCell = fnCell(oHigh, "HIGH");
				oHighCell.bindProperty("visible", {
					path: "opt>OPTION",
					formatter: (s) => s === "BT" || s === "NB"
				});
				return new ColumnListItem({
					vAlign: "Middle",
					cells: [
						fnSelect(["I", "E"], "SIGN", "sign"),
						fnSelect(ValueCodec.OPTIONS, "OPTION", "option"),
						fnCell(oLow, "LOW"),
						oHighCell
					]
				});
			}
		});

		return new Promise((resolve) => {
			let vResult = null;
			const oDialog = new Dialog({
				title: ManagedObject.escapeSettingsValue(mParam.meta.label),
				contentWidth: "56rem",
				contentHeight: "28rem",
				resizable: true,
				draggable: true,
				content: [oTable],
				beginButton: new Button({
					text: t("ok"), type: "Emphasized", visible: mParam.editable,
					press: () => {
						vResult = oModel.getProperty("/rows");
						oDialog.close();
					}
				}),
				endButton: new Button({ text: t(mParam.editable ? "cancel" : "close"), press: () => oDialog.close() }),
				afterClose: () => {
					oDialog.destroy();
					resolve(vResult);
				}
			});
			mParam.owner.addDependent(oDialog);
			oDialog.open();
		});
	}

	return { open: open };
});
