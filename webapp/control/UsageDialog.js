/** Scan of ABAP code: where the option is used, with links to ADT (Eclipse, VS Code) */
sap.ui.define([
	"sap/m/Button",
	"sap/m/CheckBox",
	"sap/m/Column",
	"sap/m/ColumnListItem",
	"sap/m/Dialog",
	"sap/m/Link",
	"sap/m/OverflowToolbar",
	"sap/m/SearchField",
	"sap/m/Table",
	"sap/m/Text",
	"sap/m/ToolbarSpacer",
	"sap/ui/Device",
	"sap/ui/base/ManagedObject",
	"sap/ui/core/Icon",
	"zaqo/ui5/control/AdtHelp",
	"zaqo/ui5/model/Dates"
], function (Button, CheckBox, Column, ColumnListItem, Dialog, Link, OverflowToolbar, SearchField, Table, Text,
	ToolbarSpacer, Device, ManagedObject, Icon, AdtHelp, Dates) {
	"use strict";

	const fnEscape = (s) => ManagedObject.escapeSettingsValue(s);

	/**
	 * @param {object} mParam { service, key, getText, owner }
	 * @returns {Promise} the list is loaded
	 */
	function open(mParam) {
		const t = mParam.getText;
		let aRows = [];
		let sSearch = "";

		const fnColumn = (sKey, mMore) => new Column(Object.assign({ header: new Text({ text: t(sKey) }) }, mMore));
		const mPopin = { minScreenWidth: "Tablet", demandPopin: true, popinDisplay: "Inline" };
		const oTable = new Table({
			sticky: ["ColumnHeaders", "HeaderToolbar"],
			busyIndicatorDelay: 0,
			noDataText: t("usageNoData"),
			growing: true,
			growingThreshold: 100,
			columns: [
				fnColumn("usageFound", { width: "5rem", hAlign: "Center" }),
				fnColumn("usageProgram"),
				fnColumn("usageLine", { width: "5rem", hAlign: "End" }),
				fnColumn("usageMethod", mPopin),
				fnColumn("changed", Object.assign({ width: "11rem" }, mPopin))
			]
		});

		const oCount = new Text();
		const oOnly = new CheckBox({ text: t("usageOnlySure"), visible: false, select: () => fill() });
		const oSearchField = new SearchField({
			width: "16rem",
			liveChange: (oEvent) => {
				sSearch = oEvent.getParameter("newValue").trim();
				fill();
			}
		});
		oTable.setHeaderToolbar(new OverflowToolbar({ content: [oCount, new ToolbarSpacer(), oOnly, oSearchField, AdtHelp.createButton(t)] }));

		function fill() {
			const sLower = sSearch.toLowerCase();
			const aShown = aRows.filter((o) => (!oOnly.getSelected() || o.Found)
				&& (!sLower || [o.Program, o.Include, o.Method, o.ChangedBy].some((s) => (s || "").toLowerCase().includes(sLower))));
			oTable.destroyItems();
			aShown.forEach((o) => oTable.addItem(new ColumnListItem({
				vAlign: "Middle",
				cells: [
					new Icon({
						src: o.Found ? "sap-icon://accept" : "sap-icon://question-mark", color: o.Found ? "Positive" : "Neutral",
						tooltip: t(o.Found ? "usageSure" : "usageNotSure")
					}),
					o.AdtUrl
						? new Link({ text: fnEscape(o.Program), href: fnEscape(o.AdtUrl), tooltip: t("openAdt"), wrapping: true, emphasized: !!o.Found })
						: new Text({ text: fnEscape(o.Program) }),
					new Text({ text: String(o.Line) }),
					new Text({ text: fnEscape(o.Method || (o.Include !== o.Program ? o.Include : "")) }),
					new Text({ text: fnEscape([Dates.format(o.Changed), o.ChangedBy].filter((s) => s).join(" ")) })
				]
			})));
			oCount.setText(t("rowCountFiltered", [aShown.length, aRows.length]));
		}

		const oDialog = new Dialog({
			title: fnEscape(t("usageTitle", [mParam.key.PackageId + " / " + mParam.key.OptionId])),
			contentWidth: "60rem",
			contentHeight: "32rem",
			resizable: true,
			draggable: true,
			stretch: Device.system.phone,
			content: [oTable],
			endButton: new Button({ text: t("close"), press: () => oDialog.close() }),
			afterClose: () => oDialog.destroy()
		}).addStyleClass("zaqoUsage");
		mParam.owner.addDependent(oDialog);
		oDialog.open();

		oTable.setBusy(true);
		return mParam.service.getUsages(mParam.key)
			.then((aResult) => {
				aRows = aResult;
				if (!oDialog.bIsDestroyed) {
					oOnly.setVisible(aRows.some((o) => o.Found) && aRows.some((o) => !o.Found));
					fill();
				}
			})
			.catch((oError) => {
				if (!oDialog.bIsDestroyed) {
					oDialog.close();
				}
				throw oError;
			})
			.finally(() => {
				if (!oTable.bIsDestroyed) {
					oTable.setBusy(false);
				}
			});
	}

	return { open: open };
});
