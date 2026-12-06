sap.ui.define([
	"zaqo/ui5/controller/BaseController",
	"sap/m/Button",
	"sap/m/ColumnListItem",
	"sap/m/HBox",
	"sap/m/MessageBox",
	"sap/m/MessageToast",
	"sap/m/ObjectIdentifier",
	"sap/m/ObjectStatus",
	"sap/m/VBox",
	"sap/ui/core/Icon",
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator",
	"sap/ui/model/json/JSONModel",
	"zaqo/ui5/control/AdtHelp",
	"zaqo/ui5/control/CatalogDialog",
	"zaqo/ui5/control/CellFactory",
	"zaqo/ui5/control/CompareDialog",
	"zaqo/ui5/control/HistoryDialog",
	"zaqo/ui5/control/ShareMenu",
	"zaqo/ui5/control/UsageDialog",
	"zaqo/ui5/model/Catalog",
	"zaqo/ui5/model/Dates",
	"zaqo/ui5/model/FieldTypes",
	"sap/ui/model/Sorter"
], function (BaseController, Button, ColumnListItem, HBox, MessageBox, MessageToast, ObjectIdentifier, ObjectStatus, VBox, Icon, Filter,
	FilterOperator, JSONModel, AdtHelp, CatalogDialog, CellFactory, CompareDialog, HistoryDialog, ShareMenu, UsageDialog, Catalog, Dates, FieldTypes,
	Sorter) {
	"use strict";

	return BaseController.extend("zaqo.ui5.controller.Option", {
		onInit: function () {
			this._cellHandler = this.createCellHandler();
			this._model = new JSONModel({ tab: "values", transports: [], transportBusy: false });
			this.getView().setModel(this._model, "view");
			this.byId("fields").bindItems({
				path: "opt>/fields",
				// The order of the Technical tab (drag & drop)
				sorter: new Sorter("pos"),
				// 1 line = 1 field: controls depend on the type
				factory: (sId, oContext) => this._createField(oContext)
			});
			// Drag & drop of the order: UI5 cancels the drag while an input has the focus or a text is selected
			this.byId("tech").addEventDelegate({
				onmousedown: (oEvent) => {
					if (!oEvent.target.closest || !oEvent.target.closest(".zaqoDragHandle")) {
						return;
					}
					const oActive = document.activeElement;
					if (oActive && oActive.matches && oActive.matches("input, textarea")) {
						oActive.blur();
					}
					window.getSelection().removeAllRanges();
				}
			});
			this.getRouter().getRoute("option").attachPatternMatched(this._onMatched, this);
			this.getOwnerComponent().getEventBus().subscribe("zaqo", "showTab", (sChannel, sEvent, oData) =>
				this._model.setProperty("/tab", oData.tab));
			// Every load: another option, refresh, save
			this.getStore().attachLoaded(() => {
				this._model.setProperty("/transports", []);
				this._transportsOf = null;
				this._loadTransports();
			});
		},

		_onMatched: function (oEvent) {
			const oKey = this.getKeyFromRoute(oEvent.getParameter("arguments"));
			const oStore = this.getStore();
			if (oStore.isOpen(oKey)) {
				return;
			}
			const oOld = oStore.getKey();
			this.confirmLoss().then((bOk) => {
				if (bOk) {
					this._load(oKey);
				} else {
					this.navToOption(oOld, true);
				}
			});
		},

		_load: function (oKey) {
			return this.getStore().load(oKey).catch((oError) => this.showError(oError));
		},

		// ------------------------------------------------------------------ tabs

		onTab: function (oEvent) {
			this._model.setProperty("/tab", oEvent.getParameter("key"));
			this._loadTransports();
		},

		/** Only if somebody looks at them */
		_loadTransports: function () {
			const oKey = this.getStore().getKey();
			if (this._model.getProperty("/tab") !== "transport" || !oKey || this._transportsOf === oKey) {
				return;
			}
			this._transportsOf = oKey;
			this._model.setProperty("/transportBusy", true);
			this.getService().getTransports(oKey).then((aTransports) => {
				if (this._transportsOf === oKey) {
					this._model.setProperty("/transports", aTransports);
				}
			}).catch((oError) => {
				this._transportsOf = null;
				this.showError(oError);
			}).finally(() => this._model.setProperty("/transportBusy", false));
		},

		formatDate: function (sDate) {
			return Dates.format(sDate);
		},

		formatTransport: function (sStatus) {
			return ["D", "L", "O", "R", "N"].includes(sStatus) ? this.getText("tr_" + sStatus) : sStatus;
		},

		formatTypeText: function (oMeta, sError) {
			return FieldTypes.getText({ meta: oMeta, error: sError }, this.getText.bind(this));
		},

		formatCatalog: function (aCatalog) {
			return aCatalog ? Catalog.getSummary(Catalog.normalize(JSON.parse(JSON.stringify(aCatalog)))[0], this.getText.bind(this)) : "";
		},

		formatTechError: function (mErrors, sName) {
			return (mErrors && mErrors[sName]) || "";
		},

		formatTechState: function (mErrors, sName, bDirty) {
			return bDirty && mErrors && mErrors[sName] ? "Error" : "None";
		},

		// ------------------------------------------------------------------ title

		onShare: function (oEvent) {
			const oHeader = this.getStore().getModel().getProperty("/header");
			ShareMenu.open({
				opener: oEvent.getSource(),
				subject: this.getText("shareSubject", [oHeader.PackageId + " / " + oHeader.OptionId]),
				text: oHeader.Description,
				getText: this.getText.bind(this),
				owner: this.getView()
			});
		},

		onCompare: function () {
			CompareDialog.open({
				service: this.getService(),
				key: this.getStore().getKey(),
				store: this.getStore(),
				getText: this.getText.bind(this),
				owner: this.getView()
			}).then((iTaken) => {
				if (iTaken) {
					MessageToast.show(this.getText("compareTaken", [iTaken]));
				}
			});
		},

		onAdtHelp: function (oEvent) {
			AdtHelp.open(oEvent.getSource(), this.getText.bind(this));
		},

		onUsages: function () {
			UsageDialog.open({
				service: this.getService(),
				key: this.getStore().getKey(),
				getText: this.getText.bind(this),
				owner: this.getView()
			}).catch((oError) => this.showError(oError));
		},

		// ------------------------------------------------------------------ technical settings

		/** Drag & drop in the Technical tab: the handle is dragged, the browser shows the whole row */
		onFieldDragStart: function (oEvent) {
			let oRow = oEvent.getParameter("target");
			while (oRow && !oRow.isA("sap.m.ColumnListItem")) {
				oRow = oRow.getParent();
			}
			const oRowDom = oRow && oRow.getDomRef();
			const oData = oEvent.getParameter("browserEvent").dataTransfer;
			if (oRowDom && oData && oData.setDragImage) {
				oData.setDragImage(oRowDom, 16, oRowDom.offsetHeight / 2);
			}
		},

		/** Drag & drop in the Technical tab: dragged = the handle, dropped = a row (both have the context of the field) */
		onFieldDrop: function (oEvent) {
			const fnIndex = (oItem) => parseInt(oItem.getBindingContext("opt").getPath().split("/")[2], 10);
			const oDragged = oEvent.getParameter("draggedControl");
			const oDropped = oEvent.getParameter("droppedControl");
			if (oDragged && oDropped) {
				this.getStore().moveField(fnIndex(oDragged), fnIndex(oDropped), oEvent.getParameter("dropPosition") === "After");
			}
		},

		onCatalog: function (oEvent) {
			const oField = oEvent.getSource().getBindingContext("opt").getObject();
			const oStore = this.getStore();
			CatalogDialog.open({
				field: { name: oField.name, label: oField.tech.label, tech: oField.tech },
				fields: oStore.getModel().getProperty("/fields"),
				editable: oStore.getModel().getProperty("/header/CanEditHead") === true && !oField.tech.deleted,
				getText: this.getText.bind(this),
				owner: this.getView()
			}).then((aCatalog) => {
				if (aCatalog) {
					oStore.setCatalog(oField.name, aCatalog);
				}
			});
		},

		onDeleteField: function (oEvent) {
			const oField = oEvent.getSource().getBindingContext("opt").getObject();
			this.getStore().setDeleted(oField.name, !oField.tech.deleted);
		},

		onDeleteOption: function () {
			const oKey = this.getStore().getKey();
			const sDelete = this.getText("delete");
			MessageBox.warning(this.getText("deleteOptionConfirm", [oKey.PackageId + " / " + oKey.OptionId]), {
				actions: [sDelete, MessageBox.Action.CANCEL],
				emphasizedAction: MessageBox.Action.CANCEL,
				initialFocus: MessageBox.Action.CANCEL,
				onClose: (sAction) => {
					if (sAction === sDelete) {
						this._deleteOption(oKey, sDelete);
					}
				}
			});
		},

		_deleteOption: function (oKey, sOkText) {
			this.selectTask(sOkText).then((sTask) => {
				if (sTask === null) {
					return undefined;
				}
				return this.getStore().deleteOption(sTask).then((sInfo) => {
					MessageToast.show(sInfo || this.getText("deleted"), { width: "30em" });
					this.getRouter().navTo("options", {}, true);
					this.getOwnerComponent().getEventBus().publish("zaqo", "deleted", oKey);
				});
			}).catch((oError) => this.showSaveError(oError));
		},

		// ------------------------------------------------------------------ fields

		_createField: function (oContext) {
			const sPath = oContext.getPath();
			const oField = oContext.getObject();

			const oIdentifier = new ObjectIdentifier({ title: "{opt>label}", text: "{opt>name}" });
			const oChanged = new ObjectStatus({
				text: this.getText("changed"), state: "Warning", icon: "sap-icon://edit", visible: "{= ${opt>dirty} && !${opt>tech/deleted} }"
			});
			const oDeleted = new ObjectStatus({
				text: this.getText("techDeleted"), state: "Error", icon: "sap-icon://delete", visible: "{opt>tech/deleted}"
			});
			let oValue;
			if (oField.error) {
				oValue = new ObjectStatus({
					text: "{opt>error}", state: "Error", icon: "sap-icon://alert", tooltip: this.getText("fieldError")
				});
			} else {
				oValue = CellFactory.create(oField.meta, {
					path: sPath + "/value",
					editable: sPath + "/canEdit",
					inTable: false,
					f4Path: oField.name,
					labelledBy: [oIdentifier],
					handler: this._cellHandler
				});
			}

			return new ColumnListItem({
				vAlign: "Middle",
				navigated: "{= ${fcl>/field} === ${opt>name} }",
				cells: [
					new VBox({ items: [oIdentifier, oChanged, oDeleted] }).addStyleClass("zaqoShrink"),
					oValue,
					new HBox({
						justifyContent: "End",
						alignItems: "Center",
						items: [
							new Icon({
								src: "sap-icon://customize", tooltip: this.getText("editableInProd"), visible: "{opt>isEditable}"
							}).addStyleClass("sapUiTinyMarginEnd"),
							new Button({
								icon: "sap-icon://history",
								type: "Transparent",
								text: "{opt>historyCnt}",
								tooltip: this.getText("history"),
								enabled: !oField.error && oField.historyCnt > 0,
								press: (oEvent) => this._onHistory(oEvent.getSource().getBindingContext("opt").getObject())
							})
						]
					})
				]
			});
		},

		_onHistory: function (oField) {
			HistoryDialog.open({
				service: this.getService(),
				key: this.getStore().getKey(),
				field: oField,
				getText: this.getText.bind(this),
				owner: this.getView()
			}).then((oResult) => {
				if (oResult) {
					this.getStore().setValue([oField.name], oResult.value);
					MessageToast.show(this.getText("restored"));
				}
			}).catch((oError) => this.showError(oError));
		},

		onFieldSearch: function (oEvent) {
			this._searchField("fields", oEvent.getParameter("newValue"));
		},

		onTechSearch: function (oEvent) {
			this._searchField("tech", oEvent.getParameter("newValue"));
		},

		_searchField: function (sTable, sValue) {
			this.byId(sTable).getBinding("items").filter(sValue ? [new Filter({
				filters: ["name", "label"].map((sPath) =>
					new Filter({ path: sPath, operator: FilterOperator.Contains, value1: sValue, caseSensitive: false })),
				and: false
			})] : []);
		},

		onRefresh: function () {
			this.confirmLoss().then((bOk) => {
				if (bOk) {
					this._load(this.getStore().getKey());
				}
			});
		},

		onCancel: function () {
			this.confirmLoss().then((bOk) => {
				if (bOk) {
					this.getStore().reset();
				}
			});
		},

		onClose: function () {
			this.confirmLoss().then((bOk) => {
				if (bOk) {
					this.getStore().reset();
					this.getRouter().navTo("options");
				}
			});
		},

		onFullScreen: function () {
			this.getOwnerComponent().toggleFullScreen("MidColumnFullScreen");
		}
	});
});
