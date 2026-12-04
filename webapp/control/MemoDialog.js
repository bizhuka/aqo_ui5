/** Long text */
sap.ui.define([
	"sap/m/Button",
	"sap/m/Dialog",
	"sap/m/TextArea",
	"sap/ui/Device",
	"sap/ui/base/ManagedObject",
	"zaqo/ui5/model/ValueCodec"
], function (Button, Dialog, TextArea, Device, ManagedObject, ValueCodec) {
	"use strict";

	/** @returns {Promise<string|null>} new text, null = cancelled or not changed */
	function open(mParam) {
		const t = mParam.getText;
		return new Promise((resolve) => {
			let vResult = null;
			let bChanged = false;
			const oArea = new TextArea({
				width: "100%", height: "100%", growing: false, editable: mParam.editable,
				liveChange: () => {
					bChanged = true;
				}
			}).addStyleClass("zaqoMemo");
			oArea.setValue(mParam.value);

			const oDialog = new Dialog({
				title: ManagedObject.escapeSettingsValue(mParam.meta.label),
				contentWidth: "60rem",
				contentHeight: "32rem",
				resizable: true,
				draggable: true,
				stretch: Device.system.phone,
				// The text area has its own scrolling, see also style.css
				verticalScrolling: false,
				horizontalScrolling: false,
				initialFocus: oArea,
				content: [oArea],
				beginButton: new Button({
					text: t("ok"), type: "Emphasized", visible: mParam.editable,
					press: () => {
						vResult = bChanged ? ValueCodec.restoreLineBreaks(oArea.getValue(), mParam.value) : null;
						oDialog.close();
					}
				}),
				endButton: new Button({ text: t(mParam.editable ? "cancel" : "close"), press: () => oDialog.close() }),
				afterClose: () => {
					oDialog.destroy();
					resolve(vResult);
				}
			}).addStyleClass("zaqoMemoDialog");
			mParam.owner.addDependent(oDialog);
			oDialog.open();
		});
	}

	return { open: open };
});
