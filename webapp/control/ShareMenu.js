/** "Share": link to the opened option */
sap.ui.define([
	"sap/m/Button",
	"sap/m/MessageToast",
	"sap/m/ResponsivePopover",
	"sap/m/VBox",
	"sap/m/library",
	"zaqo/ui5/model/Leave"
], function (Button, MessageToast, ResponsivePopover, VBox, mLibrary, Leave) {
	"use strict";

	/** navigator.clipboard exists in https only */
	function copy(sText) {
		if (navigator.clipboard && window.isSecureContext) {
			return navigator.clipboard.writeText(sText);
		}
		return new Promise((resolve, reject) => {
			const oArea = document.createElement("textarea");
			oArea.value = sText;
			oArea.style.position = "fixed";
			oArea.style.opacity = "0";
			document.body.appendChild(oArea);
			oArea.select();
			const bOk = document.execCommand("copy");
			oArea.remove();
			if (bOk) {
				resolve();
			} else {
				reject(new Error(sText));
			}
		});
	}

	/**
	 * @param {object} mParam { opener, subject, text, getText, owner }
	 */
	function open(mParam) {
		const t = mParam.getText;
		const sUrl = window.location.href;
		let fnAction = null;
		const fnButton = (sClass, sIcon, sText, fnPress) => new Button({
			icon: "sap-icon://" + sIcon, text: sText, type: "Transparent", width: "100%",
			press: () => {
				// The focus cannot leave an open popover
				fnAction = fnPress;
				oPopover.close();
			}
		}).addStyleClass(sClass);

		const oPopover = new ResponsivePopover({
			title: t("share"),
			placement: "Bottom",
			content: [new VBox({
				items: [
					fnButton("zaqoShareCopy", "copy", t("shareCopy"), () => copy(sUrl)
						.then(() => MessageToast.show(t("shareCopied")))
						.catch(() => MessageToast.show(sUrl, { duration: 10000 }))),
					fnButton("zaqoShareMail", "email", t("shareMail"), () => {
						Leave.external();
						mLibrary.URLHelper.triggerEmail("", mParam.subject, [mParam.text, sUrl].filter((s) => s).join("\n\n"));
					})
				]
			}).addStyleClass("sapUiTinyMargin")],
			afterClose: () => {
				if (fnAction) {
					fnAction();
				}
				setTimeout(() => oPopover.destroy(), 0);
			}
		});
		mParam.owner.addDependent(oPopover);
		oPopover.openBy(mParam.opener);
	}

	return { open: open };
});
