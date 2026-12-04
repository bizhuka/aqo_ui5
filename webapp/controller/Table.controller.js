sap.ui.define([
	"zaqo/ui5/controller/BaseController",
	"sap/m/Label",
	"sap/m/Link",
	"sap/ui/base/ManagedObject",
	"sap/ui/core/Lib",
	"sap/ui/model/Filter",
	"sap/ui/model/json/JSONModel",
	"sap/ui/table/Column",
	"sap/ui/table/plugins/MultiSelectionPlugin",
	"zaqo/ui5/control/CellFactory",
	"zaqo/ui5/model/Excel",
	"zaqo/ui5/model/ValueCodec"
], function (BaseController, Label, Link, ManagedObject, Lib, Filter, JSONModel, Column, MultiSelectionPlugin, CellFactory, Excel, ValueCodec) {
	"use strict";

	const WIDTH = { boolean: "5rem", date: "10rem", time: "8rem", numeric: "9rem", range: "14rem", table: "9rem", string: "16rem" };
	const fnEscape = (s) => ManagedObject.escapeSettingsValue(s);

	return BaseController.extend("zaqo.ui5.controller.Table", {
		onInit: function () {
			this._model = new JSONModel({ title: "", countText: "", editable: false, selected: 0 });
			this.getView().setModel(this._model, "view");
			this._cellHandler = this.createCellHandler();
			this._path = null;

			this._selection = new MultiSelectionPlugin({
				limit: 0,
				selectionChange: () => this._model.setProperty("/selected", this._selection.getSelectedIndices().length)
			});
			this.byId("table").addDependent(this._selection);

			this.getRouter().getRoute("table").attachPatternMatched(this._onMatched, this);
			this.getOwnerComponent().getEventBus().subscribe("zaqo", "showRow", (sChannel, sEvent, oData) => {
				this._showRow = oData.row;
				if (this._path && ValueCodec.pathToUrl(this._path) === ValueCodec.pathToUrl(oData.path)) {
					this._scrollToRow();
				}
			});
		},

		_onMatched: function (oEvent) {
			const mArguments = oEvent.getParameter("arguments");
			const oKey = this.getKeyFromRoute(mArguments);
			const aPath = ValueCodec.urlToPath(decodeURIComponent(mArguments.path));
			const oStore = this.getStore();

			const oOld = oStore.getKey();
			const oConfirm = oStore.isOpen(oKey) ? Promise.resolve(true) : this.confirmLoss();
			oConfirm.then((bOk) => {
				if (!bOk) {
					this.navToOption(oOld, true);
					return undefined;
				}
				return oStore.open(oKey).then(() => this._show(aPath));
			}).catch((oError) => this.showError(oError));
		},

		_show: function (aPath) {
			const oStore = this.getStore();
			const iField = oStore.findField(aPath[0]);
			const oField = iField < 0 ? null : oStore.getModel().getProperty("/fields/" + iField);
			const oMeta = oField && oField.meta ? ValueCodec.findMeta(oField.meta, aPath) : null;
			if (!oMeta || oMeta.uiType !== "table" || !Array.isArray(oStore.getValue(aPath))) {
				// Wrong link or the row was deleted
				this.navToOption(oStore.getKey(), true);
				return;
			}

			this._path = aPath;
			this._meta = oMeta;
			this._model.setProperty("/title", oMeta.label);
			this._model.setProperty("/editable", oField.canEdit);
			this._model.setProperty("/selected", 0);
			this._fillCrumbs(oField);

			const oTable = this.byId("table");
			oTable.unbindRows();
			oTable.destroyColumns();
			this.byId("search").setValue("");
			const sF4Path = ValueCodec.pathToF4(aPath);
			oMeta.columns.forEach((oColumn) => oTable.addColumn(this._createColumn(oColumn, sF4Path, oField.canEdit)));
			oTable.bindRows({
				path: "opt>" + oStore.toModelPath(aPath),
				events: { change: () => this._updateCount() }
			});
			this._updateCount();
			this._scrollToRow();
		},

		_createColumn: function (oMeta, sF4Path, bEditable) {
			let sWidth = WIDTH[oMeta.uiType];
			if (!sWidth || oMeta.fixed) {
				sWidth = oMeta.fixed ? "14rem" : Math.min(20, Math.max(8, oMeta.length * 0.6 + 3)) + "rem";
			}
			const oColumn = new Column({
				label: new Label({
					text: fnEscape((oMeta.isKey ? "* " : "") + oMeta.label),
					tooltip: fnEscape(oMeta.name + "\n" + oMeta.label)
				}),
				width: sWidth,
				autoResizable: true,
				template: CellFactory.create(oMeta, {
					path: oMeta.name,
					editable: bEditable,
					inTable: true,
					f4Path: sF4Path + "/" + oMeta.name,
					handler: this._cellHandler
				})
			});
			if (!ValueCodec.isNested(oMeta)) {
				oColumn.setSortProperty(oMeta.name);
				if (oMeta.uiType !== "boolean") {
					oColumn.setFilterProperty(oMeta.name);
				}
			}
			return oColumn;
		},

		_fillCrumbs: function (oField) {
			const oCrumbs = this.byId("crumbs");
			oCrumbs.destroyLinks();
			oCrumbs.addLink(new Link({
				text: fnEscape(this.getStore().getKey().OptionId),
				press: () => this.navToOption(this.getStore().getKey())
			}));
			for (let i = 1; i < this._path.length; i += 2) {
				const aParent = this._path.slice(0, i);
				const oMeta = ValueCodec.findMeta(oField.meta, aParent);
				oCrumbs.addLink(new Link({
					text: fnEscape(oMeta.label + " [" + (this._path[i] + 1) + "]"),
					press: () => this.navToPath(aParent)
				}));
			}
		},

		_updateCount: function () {
			const oBinding = this.byId("table").getBinding("rows");
			if (!oBinding || !this._path) {
				return;
			}
			const aRows = this.getStore().getValue(this._path) || [];
			const iLength = oBinding.getLength();
			this._model.setProperty("/countText", iLength === aRows.length
				? this.getText("rowCount", [iLength])
				: this.getText("rowCountFiltered", [iLength, aRows.length]));
		},

		_scrollToRow: function () {
			const oTable = this.byId("table");
			if (this._showRow !== undefined && oTable.getBinding("rows")) {
				this._clearFilter();
				oTable.setFirstVisibleRow(Math.max(0, this._showRow - 1));
				this._showRow = undefined;
			}
		},

		_clearFilter: function () {
			const oTable = this.byId("table");
			this.byId("search").setValue("");
			oTable.getColumns().forEach((oColumn) => {
				oColumn.setFilterValue("");
				oColumn.setFiltered(false);
			});
			oTable.getBinding("rows").filter([], "Application");
			oTable.getBinding("rows").filter([], "Control");
		},

		onSearch: function (oEvent) {
			const sValue = oEvent.getParameter("newValue").toLowerCase();
			const aColumns = this._meta.columns;
			const fnText = (oRow, oMeta) => {
				const v = oRow[oMeta.name];
				if (ValueCodec.isNested(oMeta)) {
					return JSON.stringify(v);
				}
				return oMeta.fixed ? ValueCodec.fixedText(v, oMeta) : String(v);
			};
			this.byId("table").getBinding("rows").filter(sValue ? [new Filter({
				path: "",
				test: (oRow) => aColumns.some((oMeta) => fnText(oRow, oMeta).toLowerCase().includes(sValue))
			})] : [], "Application");
		},

		// ------------------------------------------------------------------ rows

		/** Indexes in the value (not in the filtered & sorted table) */
		_getSelected: function () {
			const oTable = this.byId("table");
			return this._selection.getSelectedIndices()
				.map((i) => oTable.getContextByIndex(i))
				.filter((o) => !!o)
				.map((o) => parseInt(o.getPath().split("/").pop(), 10))
				.sort((a, b) => a - b);
		},

		_setRows: function (aRows) {
			this._selection.clearSelection();
			this._model.setProperty("/selected", 0);
			this.getStore().setValue(this._path, aRows);
			this._updateCount();
		},

		_insert: function (iIndex, aNew) {
			const aRows = this.getStore().getValue(this._path).slice();
			aRows.splice(iIndex, 0, ...aNew);
			this._setRows(aRows);
			this._showRow = iIndex;
			this._scrollToRow();
		},

		onAdd: function () {
			const aSelected = this._getSelected();
			const iLength = this.getStore().getValue(this._path).length;
			this._insert(aSelected.length ? aSelected[aSelected.length - 1] + 1 : iLength, [ValueCodec.newRow(this._meta)]);
		},

		onCopy: function () {
			const aSelected = this._getSelected();
			const aRows = this.getStore().getValue(this._path);
			this._insert(aSelected[aSelected.length - 1] + 1, aSelected.map((i) => ValueCodec.clone(aRows[i])));
		},

		onDelete: function () {
			const oSelected = new Set(this._getSelected());
			this._setRows(this.getStore().getValue(this._path).filter((o, i) => !oSelected.has(i)));
		},

		/** Rows as they are shown: filter, search, order */
		onExcel: function () {
			const oBinding = this.byId("table").getBinding("rows");
			const aRows = oBinding.getContexts(0, oBinding.getLength()).map((o) => o.getObject());
			const oKey = this.getStore().getKey();
			const oData = Excel.build(this._meta, aRows);
			Lib.load({ name: "sap.ui.export" })
				.then(() => new Promise((resolve, reject) => sap.ui.require(["sap/ui/export/Spreadsheet"], resolve, reject)))
				.then((Spreadsheet) => {
					const oSheet = new Spreadsheet({
						workbook: { columns: oData.columns, context: { sheetName: Excel.getSheetName(this._meta.label || this._meta.name) } },
						dataSource: oData.rows,
						fileName: Excel.getFileName([oKey.PackageId, oKey.OptionId, ValueCodec.pathToUrl(this._path)]),
						showProgress: false,
						worker: false
					});
					return oSheet.build().finally(() => oSheet.destroy());
				})
				.catch((oError) => this.showError(oError instanceof Error ? oError : new Error(String(oError))));
		},

		onFullScreen: function () {
			this.getOwnerComponent().toggleFullScreen("EndColumnFullScreen");
		},

		onClose: function () {
			this.navToOption(this.getStore().getKey());
		},

		onBack: function () {
			if (this._path && this._path.length > 1) {
				this.navToPath(this._path.slice(0, -2));
			} else {
				this.navToOption(this.getStore().getKey());
			}
		}
	});
});
