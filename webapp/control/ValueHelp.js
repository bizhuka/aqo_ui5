/** Value help: DDIC search helps (server) or another table of the option (client) */
sap.ui.define([
	"sap/m/Button",
	"sap/m/Column",
	"sap/m/ColumnListItem",
	"sap/m/Dialog",
	"sap/m/HBox",
	"sap/m/Input",
	"sap/m/Label",
	"sap/m/MessageStrip",
	"sap/m/SearchField",
	"sap/m/Select",
	"sap/m/Table",
	"sap/m/Text",
	"sap/m/VBox",
	"sap/ui/core/Item",
	"sap/ui/base/ManagedObject"
], function (Button, Column, ColumnListItem, Dialog, HBox, Input, Label, MessageStrip, SearchField, Select, Table, Text, VBox,
	Item, ManagedObject) {
	"use strict";

	const MAX_ROWS = 200;
	const MAX_FILTERS = 4;
	const fnEscape = (s) => ManagedObject.escapeSettingsValue(s);

	/** Fill the table with rows of { value, cells } */
	function fillTable(oTable, aColumns, aRows) {
		oTable.destroyColumns();
		oTable.destroyItems();
		aColumns.forEach((o) => oTable.addColumn(new Column({
			header: new Text({ text: fnEscape(o.label) }), minScreenWidth: "Phone"
		})));
		aRows.forEach((oRow) => {
			const oItem = new ColumnListItem({
				type: "Active",
				cells: aColumns.map((o) => new Text({ text: fnEscape(String(oRow.cells[o.name] === undefined ? "" : oRow.cells[o.name])) }))
			});
			oItem.data("value", oRow.value);
			oTable.addItem(oItem);
		});
	}

	function openDialog(mParam, aContent, oTable, fnInit) {
		return new Promise((resolve) => {
			let vResult = null;
			const oDialog = new Dialog({
				title: fnEscape(mParam.title),
				contentWidth: "48rem",
				contentHeight: "32rem",
				resizable: true,
				draggable: true,
				content: aContent.concat(oTable),
				endButton: new Button({ text: mParam.getText("cancel"), press: () => oDialog.close() }),
				afterClose: () => {
					oDialog.destroy();
					resolve(vResult);
				}
			});
			oTable.attachItemPress((oEvent) => {
				vResult = oEvent.getParameter("listItem").data("value");
				oDialog.close();
			});
			mParam.owner.addDependent(oDialog);
			oDialog.open();
			fnInit();
		});
	}

	/**
	 * @param {object} mParam { service, key, path, title, getText, owner }
	 * @returns {Promise<string|null>} selected value
	 */
	function openServer(mParam) {
		const t = mParam.getText;
		return mParam.service.getValueHelps(mParam.key, mParam.path).then((aHelps) => {
			if (!aHelps.length) {
				throw new Error(t("f4NotFound"));
			}

			let oHelp = aHelps[0];
			let iRequest = 0;
			let mFilter = {};
			const oTable = new Table({ growing: true, growingThreshold: 50, sticky: ["ColumnHeaders"], noDataText: t("f4NoData") });
			const oStrip = new MessageStrip({ visible: false, type: "Warning", showIcon: true });
			const oFilters = new HBox({ wrap: "Wrap" });

			const fnLoad = () => {
				const iCurrent = ++iRequest;
				oTable.setBusy(true);
				mParam.service.getValueHelpRows(mParam.key, mParam.path, oHelp.HelpId, mFilter, MAX_ROWS)
					.then((oResult) => {
						if (iCurrent !== iRequest || oTable.bIsDestroyed) {
							return;
						}
						fillTable(oTable, oHelp.columns, oResult.rows);
						oStrip.setText(t("f4More", [oResult.rows.length])).setType("Warning").setVisible(oResult.more);
					})
					.catch((oError) => {
						if (!oTable.bIsDestroyed) {
							oStrip.setText(oError.message).setType("Error").setVisible(true);
						}
					})
					.finally(() => {
						if (iCurrent === iRequest && !oTable.bIsDestroyed) {
							oTable.setBusy(false);
						}
					});
			};
			const fnShowHelp = () => {
				mFilter = {};
				oFilters.destroyItems();
				oHelp.columns.filter((o) => o.filter).slice(0, MAX_FILTERS).forEach((o) => {
					const oInput = new Input({
						change: (oEvent) => {
							mFilter[o.name] = oEvent.getParameter("value").trim();
							fnLoad();
						}
					});
					oFilters.addItem(new VBox({
						items: [new Label({ text: fnEscape(o.label), labelFor: oInput }), oInput]
					}).addStyleClass("sapUiTinyMarginEnd"));
				});
				fillTable(oTable, oHelp.columns, []);
				fnLoad();
			};
			const oSelect = new Select({
				visible: aHelps.length > 1,
				width: "100%",
				items: aHelps.map((o, i) => new Item({ key: String(i), text: fnEscape(o.Text) })),
				change: (oEvent) => {
					oHelp = aHelps[parseInt(oEvent.getParameter("selectedItem").getKey(), 10)];
					fnShowHelp();
				}
			});
			const oBox = new VBox({ items: [oSelect, oFilters] }).addStyleClass("sapUiSmallMargin");
			return openDialog(mParam, [oBox, oStrip], oTable, fnShowHelp);
		});
	}

	/**
	 * @param {object} mParam { rows, meta, title, getText, owner }: the 1st column = key, the 2nd = text
	 * @returns {Promise<string|null>} selected value
	 */
	function openClient(mParam) {
		const aColumns = mParam.meta.columns.filter((o) => !o.columns).slice(0, 2);
		const aRows = mParam.rows.map((o) => ({ value: o[aColumns[0].name], cells: o }));
		const oTable = new Table({ growing: true, growingThreshold: 50, sticky: ["ColumnHeaders"] });
		const oSearch = new SearchField({
			liveChange: (oEvent) => {
				const sValue = oEvent.getParameter("newValue").toLowerCase();
				fillTable(oTable, aColumns, aRows.filter((o) =>
					aColumns.some((oColumn) => String(o.cells[oColumn.name]).toLowerCase().includes(sValue))));
			}
		});
		return openDialog(mParam, [oSearch], oTable, () => fillTable(oTable, aColumns, aRows));
	}

	return { openServer: openServer, openClient: openClient };
});
