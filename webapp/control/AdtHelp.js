/** "?" next to adt:// links: how to let Eclipse open them */
sap.ui.define([
	"sap/m/Button",
	"sap/m/FormattedText",
	"sap/m/ResponsivePopover"
], function (Button, FormattedText, ResponsivePopover) {
	"use strict";

	/** @returns {sap.m.Button} the button opens the help */
	function createButton(fnText, sId) {
		return new Button(sId, {
			icon: "sap-icon://sys-help", type: "Transparent", tooltip: fnText("adtHelp"), ariaHasPopup: "Dialog",
			press: (oEvent) => open(oEvent.getSource(), fnText)
		}).addStyleClass("zaqoAdtHelp");
	}

	function open(oOpener, fnText) {
		const oPopover = new ResponsivePopover({
			title: fnText("adtHelp"),
			placement: "Auto",
			contentWidth: "28rem",
			content: [new FormattedText({ htmlText: fnText("adtHelpText") }).addStyleClass("sapUiSmallMargin")],
			afterClose: () => setTimeout(() => oPopover.destroy(), 0)
		});
		oOpener.addDependent(oPopover);
		oPopover.openBy(oOpener);
	}

	return { createButton: createButton, open: open };
});
