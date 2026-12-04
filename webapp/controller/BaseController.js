sap.ui.define([
	"sap/ui/core/mvc/Controller",
	"sap/ui/core/CustomData",
	"sap/m/MessageBox",
	"sap/m/MessageItem",
	"sap/m/MessagePopover",
	"sap/m/MessageToast",
	"sap/base/strings/formatMessage",
	"zaqo/ui5/control/MemoDialog",
	"zaqo/ui5/control/RangeDialog",
	"zaqo/ui5/control/TransportDialog",
	"zaqo/ui5/control/ValueHelp",
	"zaqo/ui5/model/ValueCodec"
], function (Controller, CustomData, MessageBox, MessageItem, MessagePopover, MessageToast, formatMessage,
	MemoDialog, RangeDialog, TransportDialog, ValueHelp, ValueCodec) {
	"use strict";

	return Controller.extend("zaqo.ui5.controller.BaseController", {
		formatMessage: formatMessage,

		getRouter: function () {
			return this.getOwnerComponent().getRouter();
		},

		getStore: function () {
			return this.getOwnerComponent().getStore();
		},

		getService: function () {
			return this.getOwnerComponent().getService();
		},

		getText: function (sKey, aArgs) {
			return this.getOwnerComponent().getText(sKey, aArgs);
		},

		showError: function (oError) {
			const sText = oError.messages && oError.messages.length
				? oError.messages.slice(0, 10).map((o) => o.text).join("\n")
				: oError.message;
			MessageBox.error(sText);
		},

		/** @returns {Promise<boolean>} true = continue without saving */
		confirmLoss: function () {
			if (!this.getStore().isDirty()) {
				return Promise.resolve(true);
			}
			return new Promise((resolve) => {
				const sDiscard = this.getText("discard");
				MessageBox.warning(this.getText("confirmLoss"), {
					actions: [sDiscard, MessageBox.Action.CANCEL],
					emphasizedAction: sDiscard,
					onClose: (sAction) => resolve(sAction === sDiscard)
				});
			});
		},

		// ------------------------------------------------------------------ navigation

		navToPath: function (aPath, bReplace) {
			const oKey = this.getStore().getKey();
			this.getRouter().navTo("table", {
				packageId: encodeURIComponent(oKey.PackageId),
				optionId: encodeURIComponent(oKey.OptionId),
				path: encodeURIComponent(ValueCodec.pathToUrl(aPath))
			}, bReplace);
		},

		navToOption: function (oKey, bReplace) {
			this.getRouter().navTo("option", {
				packageId: encodeURIComponent(oKey.PackageId),
				optionId: encodeURIComponent(oKey.OptionId)
			}, bReplace);
		},

		/** Key from arguments of the route */
		getKeyFromRoute: function (mArguments) {
			return {
				PackageId: decodeURIComponent(mArguments.packageId),
				OptionId: decodeURIComponent(mArguments.optionId)
			};
		},

		// ------------------------------------------------------------------ cells

		/** Handler for CellFactory */
		createCellHandler: function () {
			return {
				getText: this.getText.bind(this),
				toPath: this._toPath.bind(this),
				onNested: this._onNested.bind(this),
				onMemo: this._onMemo.bind(this),
				onF4: this._onF4.bind(this)
			};
		},

		_toPath: function (oControl, sPath) {
			if (sPath.charAt(0) === "/") {
				return this.getStore().fromModelPath(sPath);
			}
			const oContext = oControl.getBindingContext("opt");
			return oContext ? this.getStore().fromModelPath(oContext.getPath() + "/" + sPath) : null;
		},

		isPathEditable: function (aPath) {
			const iField = this.getStore().findField(aPath[0]);
			return this.getStore().getModel().getProperty("/fields/" + iField + "/canEdit");
		},

		_onNested: function (aPath, oMeta) {
			if (oMeta.uiType === "table") {
				this.navToPath(aPath);
				return;
			}
			RangeDialog.open({
				value: this.getStore().getValue(aPath),
				meta: oMeta,
				editable: this.isPathEditable(aPath),
				f4Path: ValueCodec.pathToF4(aPath),
				handler: this.createCellHandler(),
				owner: this.getView()
			}).then((aValue) => {
				if (aValue) {
					this.getStore().setValue(aPath, aValue);
				}
			});
		},

		_onMemo: function (aPath, oMeta) {
			MemoDialog.open({
				value: this.getStore().getValue(aPath),
				meta: oMeta,
				editable: this.isPathEditable(aPath),
				getText: this.getText.bind(this),
				owner: this.getView()
			}).then((sValue) => {
				if (sValue !== null) {
					this.getStore().setValue(aPath, sValue);
				}
			});
		},

		_onF4: function (oInput, sF4Path, oMeta) {
			const oStore = this.getStore();
			const mParam = {
				service: this.getService(),
				key: oStore.getKey(),
				path: sF4Path,
				title: oMeta.label,
				getText: this.getText.bind(this),
				owner: this.getView()
			};

			let oPromise;
			const iTable = oMeta.f4Table ? oStore.findField(oMeta.f4Table) : -1;
			const oTable = iTable >= 0 ? oStore.getModel().getProperty("/fields/" + iTable) : null;
			if (oTable && oTable.meta && oTable.meta.columns) {
				oPromise = ValueHelp.openClient(Object.assign(mParam, { rows: oTable.value, meta: oTable.meta }));
			} else {
				oPromise = ValueHelp.openServer(mParam);
			}
			oPromise.then((sValue) => {
				if (sValue !== null && sValue !== undefined) {
					oInput.setValue(sValue);
					oInput.fireChange({ value: sValue });
				}
			}).catch((oError) => MessageToast.show(oError.message));
		},

		// ------------------------------------------------------------------ save

		/** @returns {Promise<string|null>} "" = not necessary, null = cancelled */
		selectTask: function (sOkText) {
			const oStore = this.getStore();
			if (oStore.getModel().getProperty("/header/NeedsTask") !== true) {
				return Promise.resolve("");
			}
			return this.getService().getTasks(oStore.getKey()).then((aTasks) => TransportDialog.open({
				tasks: aTasks,
				okText: sOkText,
				getText: this.getText.bind(this),
				owner: this.getView()
			}));
		},

		onSave: function () {
			const oStore = this.getStore();
			this.selectTask()
				.then((sTask) => {
					if (sTask === null) {
						return undefined;
					}
					return oStore.save(sTask).then((sInfo) => {
						MessageToast.show(sInfo || this.getText("saved"), { width: "30em" });
						this.getOwnerComponent().getEventBus().publish("zaqo", "saved");
					});
				})
				.catch((oError) => this.showSaveError(oError));
		},

		showSaveError: function (oError) {
			if (oError.status === 409) {
				this._onConflict(oError);
			} else {
				this.showError(oError);
			}
		},

		/** Changed by another user */
		_onConflict: function (oError) {
			const sReload = this.getText("reload");
			MessageBox.warning(oError.messages[0].text, {
				actions: [sReload, MessageBox.Action.CANCEL],
				emphasizedAction: MessageBox.Action.CANCEL,
				onClose: (sAction) => {
					if (sAction === sReload) {
						this.getStore().load(this.getStore().getKey()).catch((o) => this.showError(o));
					}
				}
			});
		},

		onMessages: function (oEvent) {
			if (!this._messagePopover) {
				this._messagePopover = new MessagePopover({
					activeTitlePress: (oPress) => {
						const sPath = oPress.getParameter("item").data("path");
						this._messagePopover.close();
						this._navToMessage(ValueCodec.abapToPath(sPath));
					},
					items: {
						path: "opt>/messages",
						template: new MessageItem({
							type: "Error",
							title: "{opt>text}",
							subtitle: "{opt>path}",
							activeTitle: "{= !!${opt>path} }",
							customData: [new CustomData({ key: "path", value: "{opt>path}" })]
						})
					}
				});
				this.getView().addDependent(this._messagePopover);
			}
			this._messagePopover.toggle(oEvent.getSource());
		},

		/** ["T_ROW", 4, "EMAILS", 0, "EMAIL"] -> the innermost table */
		_navToMessage: function (aPath) {
			const iField = this.getStore().findField(aPath[0]);
			const fnShowTab = (sTab) => {
				this.getOwnerComponent().getEventBus().publish("zaqo", "showTab", { tab: sTab });
				this.navToOption(this.getStore().getKey());
			};
			if (iField < 0) {
				// Description, PrevValueCnt, MenuMode
				fnShowTab("info");
				return;
			}
			const oField = this.getStore().getModel().getProperty("/fields/" + iField);
			let aTable = null;
			aPath.forEach((v, i) => {
				const aSub = aPath.slice(0, i + 1);
				const oMeta = ValueCodec.findMeta(oField.meta, aSub);
				if (typeof v === "string" && oMeta && oMeta.uiType === "table") {
					aTable = aSub;
				}
			});
			if (aTable) {
				this.navToPath(aTable);
				const iRow = aPath[aTable.length];
				if (typeof iRow === "number") {
					this.getOwnerComponent().getEventBus().publish("zaqo", "showRow", { path: aTable, row: iRow });
				}
			} else {
				fnShowTab(oField.techDirty && !oField.dirty ? "tech" : "values");
			}
		}
	});
});
