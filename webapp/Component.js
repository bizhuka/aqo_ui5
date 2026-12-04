sap.ui.define([
	"sap/ui/core/UIComponent",
	"sap/ui/Device",
	"sap/ui/model/json/JSONModel",
	"zaqo/ui5/model/Leave",
	"zaqo/ui5/model/Service",
	"zaqo/ui5/model/OptionStore",
	"zaqo/ui5/model/ThemeColors",
	"zaqo/ui5/model/ValueCodec"
], function (UIComponent, Device, JSONModel, Leave, Service, OptionStore, ThemeColors, ValueCodec) {
	"use strict";

	return UIComponent.extend("zaqo.ui5.Component", {
		metadata: {
			manifest: "json",
			interfaces: ["sap.ui.core.IAsyncContentCreation"]
		},

		init: function () {
			UIComponent.prototype.init.apply(this, arguments);

			this._stopColors = ThemeColors.start();
			this._service = new Service(this.getModel("odata"));
			this._store = new OptionStore(this._service);
			this.setModel(this._store.getModel(), "opt");

			this._stopLeave = Leave.start(() => this._store.isDirty());

			this._layout = new JSONModel({
				layout: "OneColumn",
				// Layout of the route without the full screen mode
				normal: "OneColumn",
				fullScreen: false,
				// The table is the only visible column
				tableOnly: false,
				phone: false,
				// Name of the field in the 3rd column
				field: "",
				// Last sizes selected by the user
				option: "TwoColumnsMidExpanded",
				table: "ThreeColumnsMidExpanded"
			});
			this.setModel(this._layout, "fcl");
			// Here and not in App.controller: the root view is created after the 1st route.
			// And not "layout" in manifest.json: it depends on the depth of the table
			this.getRouter().attachBeforeRouteMatched(this._onBeforeRouteMatched, this);
			this.getRouter().initialize();
		},

		_onBeforeRouteMatched: function (oEvent) {
			const sRoute = oEvent.getParameter("name");
			const mArguments = oEvent.getParameter("arguments");
			const aPath = sRoute === "table" ? ValueCodec.urlToPath(decodeURIComponent(mArguments.path)) : [];

			let sLayout = this._layout.getProperty("/" + sRoute) || "OneColumn";
			if (aPath.length > 1) {
				// A table of a table needs the whole width
				sLayout = "EndColumnFullScreen";
			}
			this._layout.setProperty("/normal", sLayout);
			this._layout.setProperty("/field", aPath[0] || "");

			const bFull = sRoute === "option" && this._layout.getProperty("/fullScreen");
			this.setLayout(bFull ? "MidColumnFullScreen" : sLayout);
		},

		setLayout: function (sLayout) {
			this._layout.setProperty("/layout", sLayout);
			this._layout.setProperty("/tableOnly", sLayout === "EndColumnFullScreen" || this._layout.getProperty("/phone"));
		},

		/** Full screen of the 2nd or the 3rd column */
		toggleFullScreen: function (sFullLayout) {
			const bFull = this._layout.getProperty("/layout") !== sFullLayout;
			if (sFullLayout === "MidColumnFullScreen") {
				// Also for the next option
				this._layout.setProperty("/fullScreen", bFull);
			}
			this.setLayout(bFull ? sFullLayout : this._layout.getProperty("/normal"));
		},

		destroy: function () {
			this._stopLeave();
			this._stopColors();
			UIComponent.prototype.destroy.apply(this, arguments);
		},

		getService: function () {
			return this._service;
		},

		getStore: function () {
			return this._store;
		},

		getText: function (sKey, aArgs) {
			return this.getModel("i18n").getResourceBundle().getText(sKey, aArgs);
		},

		getContentDensityClass: function () {
			return Device.support.touch ? "sapUiSizeCozy" : "sapUiSizeCompact";
		}
	});
});
