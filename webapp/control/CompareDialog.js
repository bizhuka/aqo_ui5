/** Compare the option with another system (RFC destination of the type 3) */
sap.ui.define([
	"sap/m/Button",
	"sap/m/CheckBox",
	"sap/m/Column",
	"sap/m/ColumnListItem",
	"sap/m/Dialog",
	"sap/m/HBox",
	"sap/m/Input",
	"sap/m/Label",
	"sap/m/MessageStrip",
	"sap/m/ObjectIdentifier",
	"sap/m/ObjectStatus",
	"sap/m/OverflowToolbar",
	"sap/m/Table",
	"sap/m/Text",
	"sap/m/ToolbarSpacer",
	"sap/m/VBox",
	"sap/ui/Device",
	"sap/ui/base/ManagedObject",
	"zaqo/ui5/control/HistoryDialog",
	"zaqo/ui5/control/ValueHelp",
	"zaqo/ui5/model/Compare",
	"zaqo/ui5/model/Dates",
	"zaqo/ui5/model/Diff",
	"zaqo/ui5/model/ValueCodec"
], function (Button, CheckBox, Column, ColumnListItem, Dialog, HBox, Input, Label, MessageStrip, ObjectIdentifier, ObjectStatus,
	OverflowToolbar, Table, Text, ToolbarSpacer, VBox, Device, ManagedObject, HistoryDialog, ValueHelp, Compare, Dates, Diff,
	ValueCodec) {
	"use strict";

	const STORAGE_KEY = "zaqo.ui5.destination";
	const MAX_TEXT = 100;
	const STATE = { differ: "Warning", onlyHere: "Information", onlyThere: "Information", error: "Error", type: "Information", equal: "None" };
	const ICON = {
		differ: "compare", onlyHere: "arrow-left", onlyThere: "arrow-right", error: "alert", type: "information", equal: "accept"
	};
	const fnEscape = (s) => ManagedObject.escapeSettingsValue(s);
	const fnJoin = (aParts, sSeparator) => aParts.filter((s) => s).join(sSeparator);

	function readDestination() {
		try {
			return window.localStorage.getItem(STORAGE_KEY) || "";
		} catch (e) {
			return "";
		}
	}

	function writeDestination(sDestination) {
		try {
			window.localStorage.setItem(STORAGE_KEY, sDestination);
		} catch (e) {
			// Private mode of the browser
		}
	}

	/**
	 * @param {object} mParam { service, key, store, getText, owner }
	 * @returns {Promise<int>} number of taken values
	 */
	function open(mParam) {
		const t = mParam.getText;
		let aRemote = [];
		let aRows = [];
		let iRequest = 0;
		let iTaken = 0;
		const fnFields = () => mParam.store.getModel().getProperty("/fields");

		const oStrip = new MessageStrip({ visible: false, type: "Error", showIcon: true }).addStyleClass("sapUiSmallMarginBeginEnd sapUiTinyMarginBottom");
		const oOnly = new CheckBox({ text: t("diffOnly"), selected: true, select: () => fill() });
		const oCount = new Text({ wrapping: false });
		const oTake = new Button({
			text: t("compareTake"), type: "Emphasized", enabled: false, visible: mParam.store.getModel().getProperty("/header/CanEdit") === true,
			press: () => {
				const aSelected = getSelected().filter((o) => o.canTake);
				aSelected.forEach((o) => mParam.store.setValue([o.name], ValueCodec.clone(o.remote)));
				iTaken += aSelected.length;
				show();
			}
		});

		const oTable = new Table({
			mode: "MultiSelect",
			sticky: ["ColumnHeaders", "HeaderToolbar"],
			busyIndicatorDelay: 0,
			noDataText: t("compareStart"),
			columns: [
				new Column({ width: "11rem", header: new Text({ text: t("state") }) }),
				new Column({ header: new Text({ text: t("field") }) }),
				new Column({ header: new Text({ text: t("compareHere") }), minScreenWidth: "Tablet", demandPopin: true }),
				new Column({ header: new Text({ text: t("compareThere") }), minScreenWidth: "Tablet", demandPopin: true }),
				new Column({ width: "4rem", header: new Text({ text: "" }), hAlign: "End" })
			],
			selectionChange: () => oTake.setEnabled(getSelected().some((o) => o.canTake)),
			headerToolbar: new OverflowToolbar({ content: [oCount, new ToolbarSpacer(), oOnly] })
		});

		const oInput = new Input({
			width: "20rem",
			value: fnEscape(readDestination()),
			placeholder: t("destination"),
			showValueHelp: true,
			valueHelpRequest: () => mParam.service.getDestinations().then((aDestinations) => ValueHelp.openClient({
				title: t("destinationTitle"),
				rows: aDestinations,
				meta: { columns: [{ name: "Destination", label: t("destination") }, { name: "Text", label: t("description") }] },
				getText: t,
				owner: mParam.owner
			})).then((sDestination) => {
				if (sDestination) {
					oInput.setValue(sDestination);
					load();
				}
			}).catch(showError),
			submit: () => load()
		});

		function showError(oError) {
			if (!oStrip.bIsDestroyed) {
				oStrip.setText(oError.message).setVisible(true);
			}
		}

		function getSelected() {
			return oTable.getSelectedItems().map((oItem) => oItem.data("row"));
		}

		function load() {
			const sDestination = oInput.getValue().trim();
			const iCurrent = ++iRequest;
			oStrip.setVisible(false);
			aRemote = [];
			show();
			if (!sDestination) {
				return;
			}
			oTable.setBusy(true);
			mParam.service.getRemoteFields(mParam.key, sDestination)
				.then((aResult) => {
					if (iCurrent === iRequest && !oTable.bIsDestroyed) {
						writeDestination(sDestination);
						aRemote = aResult;
						show();
					}
				})
				.catch((oError) => {
					if (iCurrent === iRequest) {
						showError(oError);
					}
				})
				.finally(() => {
					if (iCurrent === iRequest && !oTable.bIsDestroyed) {
						oTable.setBusy(false);
					}
				});
		}

		/** Also after taking of values: the status is new */
		function show() {
			aRows = Compare.build(aRemote, fnFields());
			fill();
		}

		function getValueText(vValue, oRow) {
			if (oRow.error || vValue === null) {
				return "";
			}
			if (oRow.meta.uiType === "boolean") {
				return t(vValue ? "yes" : "no");
			}
			const sText = Diff.cellText(vValue, oRow.meta, (n) => t("rowCount", [n])).replace(/\s+/g, " ");
			return (sText.length > MAX_TEXT ? sText.slice(0, MAX_TEXT) + "…" : sText) || t("valueEmpty");
		}

		function createItem(oRow) {
			const oItem = new ColumnListItem({
				vAlign: "Middle",
				cells: [
					new ObjectStatus({
						text: t("compare_" + oRow.status), state: STATE[oRow.status], icon: "sap-icon://" + ICON[oRow.status],
						tooltip: !oRow.sameType && oRow.status === "differ" ? t("compare_type") : ""
					}),
					new ObjectIdentifier({ title: fnEscape(oRow.label), text: fnEscape(oRow.name) }),
					new Text({ text: fnEscape(getValueText(oRow.value, oRow)) }),
					new VBox({
						items: [
							new Text({ text: fnEscape(oRow.error || getValueText(oRow.remote, oRow)) }),
							new Text({ text: fnEscape(fnJoin([Dates.format(oRow.changed), oRow.changedBy], " ")) }).addStyleClass("zaqoItemDetail")
						]
					}),
					new Button({
						icon: "sap-icon://compare", type: "Transparent", tooltip: t("compareField"),
						visible: oRow.status === "differ", press: () => compareField(oRow)
					})
				]
			});
			oItem.data("row", oRow);
			return oItem;
		}

		function fill() {
			oTable.destroyItems();
			oTake.setEnabled(false);
			aRows.filter((o) => !oOnly.getSelected() || o.status !== "equal").forEach((o) => oTable.addItem(createItem(o)));
			const mCount = Compare.count(aRows);
			oCount.setText(aRows.length
				? aRows[0].system + " · " + Compare.STATUS.filter((s) => mCount[s]).map((s) => t("compare_" + s) + ": " + mCount[s]).join(", ")
				: "");
			oTable.setNoDataText(t(aRows.length ? "diffNone" : "compareStart"));
		}

		function compareField(oRow) {
			HistoryDialog.openVersions({
				versions: [
					{ position: 0, isScreen: true, error: "", value: ValueCodec.clone(oRow.value), text: t("compareHere") },
					{
						position: 1, error: "", value: oRow.remote,
						text: fnJoin([oRow.system, Dates.format(oRow.changed), oRow.changedBy], " · ")
					}
				],
				field: fnFields().find((o) => o.name === oRow.name),
				title: oRow.system + ": " + oRow.label,
				restoreText: t("compareTakeLeft"),
				comparison: true,
				getText: t,
				owner: mParam.owner
			}).then((oResult) => {
				if (oResult) {
					mParam.store.setValue([oRow.name], oResult.value);
					iTaken++;
					show();
				}
			});
		}

		return new Promise((resolve) => {
			const oDialog = new Dialog({
				title: fnEscape(t("compareTitle", [mParam.key.PackageId + " / " + mParam.key.OptionId])),
				contentWidth: "72rem",
				contentHeight: "40rem",
				resizable: true,
				draggable: true,
				stretch: Device.system.phone,
				content: [
					new HBox({
						alignItems: "Center",
						wrap: "Wrap",
						items: [
							new Label({ text: t("destination"), showColon: true, labelFor: oInput }).addStyleClass("sapUiTinyMarginEnd"),
							oInput.addStyleClass("sapUiTinyMarginEnd"),
							new Button({ text: t("compareRun"), press: () => load() })
						]
					}).addStyleClass("sapUiSmallMargin"),
					oStrip,
					oTable
				],
				buttons: [oTake, new Button({ text: t("close"), press: () => oDialog.close() })],
				initialFocus: oInput,
				afterClose: () => {
					oDialog.destroy();
					resolve(iTaken);
				}
			}).addStyleClass("zaqoCompare");
			mParam.owner.addDependent(oDialog);
			oDialog.open();
		});
	}

	return { open: open };
});
