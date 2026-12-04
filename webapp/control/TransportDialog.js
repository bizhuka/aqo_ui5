/** Transport task for saving in a DEV client */
sap.ui.define([
	"sap/m/Button",
	"sap/m/Dialog",
	"sap/m/List",
	"sap/m/StandardListItem",
	"sap/ui/base/ManagedObject"
], function (Button, Dialog, List, StandardListItem, ManagedObject) {
	"use strict";

	const fnEscape = (s) => ManagedObject.escapeSettingsValue(s);

	/**
	 * @param {object} mParam { tasks, getText, owner, okText }
	 * @returns {Promise<string|null>} task, null = cancelled
	 */
	function open(mParam) {
		const t = mParam.getText;
		const oDefault = mParam.tasks.find((o) => o.IsDefault);
		return new Promise((resolve) => {
			let sResult = null;
			const oOk = new Button({
				text: mParam.okText || t("save"), type: "Emphasized", enabled: !!oDefault,
				press: () => {
					sResult = oList.getSelectedItem().data("task");
					oDialog.close();
				}
			});
			const oList = new List({
				mode: "SingleSelectLeft",
				noDataText: t("transportNoData"),
				selectionChange: () => oOk.setEnabled(true)
			});
			mParam.tasks.forEach((o) => {
				const oItem = new StandardListItem({
					title: fnEscape(o.Task + "  " + o.Text),
					description: fnEscape(t("transportRequest", [o.Request, o.Owner])),
					info: o.IsDefault ? t("transportDefault") : "",
					infoState: "Success",
					selected: o === oDefault
				});
				oItem.data("task", o.Task);
				oList.addItem(oItem);
			});

			const oDialog = new Dialog({
				title: t("transportTitle"),
				contentWidth: "40rem",
				content: [oList],
				beginButton: oOk,
				endButton: new Button({ text: t("cancel"), press: () => oDialog.close() }),
				afterClose: () => {
					oDialog.destroy();
					resolve(sResult);
				}
			});
			mParam.owner.addDependent(oDialog);
			oDialog.open();
		});
	}

	return { open: open };
});
