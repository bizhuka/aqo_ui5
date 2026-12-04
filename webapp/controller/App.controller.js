sap.ui.define([
	"zaqo/ui5/controller/BaseController"
], function (BaseController) {
	"use strict";

	return BaseController.extend("zaqo.ui5.controller.App", {
		onInit: function () {
			this.getView().addStyleClass(this.getOwnerComponent().getContentDensityClass());
		},

		onStateChange: function (oEvent) {
			const oComponent = this.getOwnerComponent();
			const oModel = oComponent.getModel("fcl");
			const sLayout = oEvent.getParameter("layout");
			oModel.setProperty("/phone", oEvent.getParameter("maxColumnsCount") === 1);
			oComponent.setLayout(sLayout);

			// Arrows or drag & drop: keep the size (but do not open the next table hidden)
			const sName = sLayout.startsWith("Three") ? "table" : (sLayout.startsWith("Two") ? "option" : "");
			if (sName && !sLayout.endsWith("EndHidden") && !oEvent.getParameter("isResize")) {
				oModel.setProperty("/" + sName, sLayout);
				oModel.setProperty("/normal", sLayout);
			}
		}
	});
});
