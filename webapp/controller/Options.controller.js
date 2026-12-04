sap.ui.define([
	"zaqo/ui5/controller/BaseController",
	"sap/m/ViewSettingsDialog",
	"sap/m/ViewSettingsFilterItem",
	"sap/m/ViewSettingsItem",
	"sap/m/library",
	"sap/ui/base/ManagedObject",
	"sap/ui/model/Sorter",
	"sap/ui/model/json/JSONModel",
	"zaqo/ui5/model/OptionList",
	"zaqo/ui5/model/OptionTree"
], function (BaseController, ViewSettingsDialog, ViewSettingsFilterItem, ViewSettingsItem, mLibrary, ManagedObject, Sorter,
	JSONModel, OptionList, OptionTree) {
	"use strict";

	const URLHelper = mLibrary.URLHelper;
	const RECENT_KEY = "zaqo.ui5.recent";
	const TAB_KEY = "zaqo.ui5.tab";
	const LIST_KEY = "zaqo.ui5.list";
	const TABS = ["tree", "recent", "all"];
	const SORTS = ["package", "option", "created", "user"];
	const GROUPS = ["folder", "user", "year"];
	const DAYS = [30, 90, 365];

	function readStorage(sKey) {
		try {
			return JSON.parse(window.localStorage.getItem(sKey));
		} catch (e) {
			return null;
		}
	}

	function writeStorage(sKey, vValue) {
		try {
			window.localStorage.setItem(sKey, JSON.stringify(vValue));
		} catch (e) {
			// Private mode of the browser
		}
	}

	return BaseController.extend("zaqo.ui5.controller.Options", {
		onInit: function () {
			const sTab = readStorage(TAB_KEY);
			this._model = new JSONModel({
				busy: false, inValues: false, tab: TABS.includes(sTab) ? sTab : "tree", options: [], tree: [], recent: [], all: [],
				count: "", countRecent: "", countAll: "", sortText: "", filterText: "", system: "", isDev: true
			});
			this._model.setSizeLimit(100000);
			this.getView().setModel(this._model, "view");
			this._settings = Object.assign(OptionList.getDefaults(), readStorage(LIST_KEY));
			this._search = "";
			this._open = new Set();

			this.getRouter().getRoute("option").attachPatternMatched(this._onMatched, this);
			this.getRouter().getRoute("table").attachPatternMatched(this._onMatched, this);
			this.getRouter().getRoute("options").attachPatternMatched(() => {
				this._current = null;
				["list", "recent", "tree"].forEach((s) => this.byId(s).removeSelections(true));
			});
			this.getOwnerComponent().getEventBus().subscribe("zaqo", "saved", () => this._load());
			this.getOwnerComponent().getEventBus().subscribe("zaqo", "deleted", (sChannel, sEvent, oKey) => {
				const sId = OptionList.toId(oKey);
				writeStorage(RECENT_KEY, this._getRecent().filter((o) => o.id !== sId));
				this._load();
			});

			this.getService().getSettings().then((o) => {
				this._model.setProperty("/system", o.SysId + " / " + o.Client + " / " + o.UserName);
				this._model.setProperty("/isDev", o.IsDev === true);
			}).catch(() => {
				// The same error is shown by the list
			});
			this._load();
		},

		_load: function () {
			const iRequest = this._request = (this._request || 0) + 1;
			this._model.setProperty("/busy", true);
			return this.getService().getOptions(this._model.getProperty("/inValues") ? this._search : "")
				.then((aOptions) => {
					if (iRequest === this._request) {
						this._model.setProperty("/options", aOptions);
						this._filter();
						this._selectCurrent();
					}
				})
				.catch((oError) => this.showError(oError))
				.finally(() => {
					if (iRequest === this._request) {
						this._model.setProperty("/busy", false);
					}
				});
		},

		_filter: function () {
			const oNow = new Date();
			const aFound = this._getFiltered();
			const aAll = OptionList.build(aFound, this._settings, oNow);
			const aRecent = OptionList.buildRecent(aFound, this._getRecent(), oNow);
			this._setRows("list", "/all", aAll, !!this._settings.group, (sKey) => sKey || this.getText("groupEmpty"));
			this._setRows("recent", "/recent", aRecent, true, (sKey) => this.getText("recent_" + sKey));
			this._model.setProperty("/count", String(aFound.length));
			this._model.setProperty("/countRecent", String(aRecent.length));
			this._model.setProperty("/countAll", String(aAll.length));
			this._fillTexts();
			this._fillTree();
		},

		/** Rows are sorted already, the sorter is only for group headers */
		_setRows: function (sList, sPath, aRows, bGroup, fnText) {
			const oBinding = this.byId(sList).getBinding("items");
			oBinding.sort([]);
			this._model.setProperty(sPath, aRows);
			if (bGroup) {
				oBinding.sort(new Sorter("group", false, (oContext) => {
					const sKey = oContext.getProperty("group");
					return { key: sKey, text: fnText(sKey) };
				}, () => 0));
			}
		},

		onLiveSearch: function (oEvent) {
			this._search = oEvent.getParameter("newValue").trim();
			if (!this._model.getProperty("/inValues")) {
				this._filter();
			}
		},

		onSearch: function (oEvent) {
			this._search = (oEvent.getParameter("query") || "").trim();
			if (this._model.getProperty("/inValues")) {
				this._load();
			} else {
				this._filter();
			}
		},

		onInValues: function () {
			this._load();
		},

		onRefresh: function () {
			this._load();
		},

		/** In the language of the user */
		onHelp: function () {
			URLHelper.redirect(this.getText("helpUrl"), true);
		},

		onTab: function (oEvent) {
			this._model.setProperty("/tab", oEvent.getParameter("key"));
			writeStorage(TAB_KEY, oEvent.getParameter("key"));
			this._filter();
			this._selectCurrent();
		},

		onSelect: function (oEvent) {
			const o = oEvent.getParameter("listItem").getBindingContext("view").getObject();
			this.navToOption({ PackageId: o.PackageId, OptionId: o.OptionId });
		},

		// ------------------------------------------------------------------ tree

		_getFiltered: function () {
			return OptionList.search(this._model.getProperty("/options"), this._model.getProperty("/inValues") ? "" : this._search);
		},

		_fillTree: function () {
			if (this._model.getProperty("/tab") !== "tree") {
				return;
			}
			const aTree = OptionTree.build(this._getFiltered());
			const oTree = this.byId("tree");
			oTree.collapseAll();
			this._model.setProperty("/tree", aTree);
			this._expand(this._search ? aTree.map((o) => o.folder) : Array.from(this._open));
		},

		_expand: function (aFolders) {
			const oTree = this.byId("tree");
			const aIndexes = [];
			oTree.getItems().forEach((oItem, i) => {
				const sFolder = oItem.getBindingContext("view").getProperty("folder");
				if (sFolder !== undefined && aFolders.includes(sFolder) && !oItem.getExpanded()) {
					aIndexes.push(i);
				}
			});
			if (aIndexes.length) {
				oTree.expand(aIndexes);
			}
		},

		onTreeToggle: function (oEvent) {
			// Folders opened by a search are closed after it
			if (!this._search) {
				this._setOpen(oEvent.getParameter("itemContext").getProperty("folder"), oEvent.getParameter("expanded"));
			}
		},

		_setOpen: function (sFolder, bOpen) {
			if (bOpen) {
				this._open.add(sFolder);
			} else {
				this._open.delete(sFolder);
			}
		},

		onTreeSelect: function (oEvent) {
			const oTree = this.byId("tree");
			const oItem = oEvent.getParameter("listItem");
			const o = oItem.getBindingContext("view").getObject();
			if (o.folder === undefined) {
				this.navToOption({ PackageId: o.PackageId, OptionId: o.OptionId });
				return;
			}
			const iIndex = oTree.indexOfItem(oItem);
			const bOpen = !oItem.getExpanded();
			oTree[bOpen ? "expand" : "collapse"](iIndex);
			if (!this._search) {
				this._setOpen(o.folder, bOpen);
			}
			this._markInTree();
		},

		/** Selects the current option if its folder is open */
		_markInTree: function () {
			const oTree = this.byId("tree");
			const sId = this._current ? OptionList.toId(this._current) : null;
			oTree.removeSelections(true);
			const oFound = oTree.getItems().find((oItem) => {
				const o = oItem.getBindingContext("view").getObject();
				return o.folder === undefined && OptionList.toId(o) === sId;
			});
			if (oFound) {
				oTree.setSelectedItem(oFound);
			}
		},

		_onMatched: function (oEvent) {
			this._current = this.getKeyFromRoute(oEvent.getParameter("arguments"));
			this._addRecent(this._current);
			if (this._model.getProperty("/tab") !== "recent") {
				// The list does not jump under the cursor
				this._filter();
			}
			this._selectCurrent();
		},

		_selectCurrent: function () {
			const sId = this._current ? OptionList.toId(this._current) : null;
			["list", "recent"].forEach((sList) => this.byId(sList).getItems().forEach((oItem) => {
				const oContext = oItem.getBindingContext("view");
				if (oContext && OptionList.toId(oContext.getObject()) === sId) {
					this.byId(sList).setSelectedItem(oItem);
				}
			}));
			if (this._model.getProperty("/tab") === "tree") {
				if (this._current) {
					const sFolder = OptionTree.getFolder(this._current.PackageId);
					this._open.add(sFolder);
					this._expand([sFolder]);
				}
				this._markInTree();
			}
		},

		// ------------------------------------------------------------------ recently opened

		_getRecent: function () {
			return OptionList.normalizeRecent(readStorage(RECENT_KEY));
		},

		_addRecent: function (oKey) {
			writeStorage(RECENT_KEY, OptionList.addRecent(this._getRecent(), OptionList.toId(oKey), Date.now()));
		},

		onClearRecent: function () {
			writeStorage(RECENT_KEY, []);
			this._filter();
		},

		// ------------------------------------------------------------------ sort, group, filter

		_fillTexts: function () {
			const m = this._settings;
			this._model.setProperty("/sortText", this.getText("sort_" + m.sort));
			const aFilter = m.users.slice();
			if (m.days) {
				aFilter.push(this.getText("filterDays", [m.days]));
			}
			if (m.locked) {
				aFilter.push(this.getText("filterLocked"));
			}
			this._model.setProperty("/filterText", aFilter.length ? this.getText("filterText", [aFilter.join(", ")]) : "");
		},

		/** Created for each call: the list of users depends on the options */
		onSettings: function (oEvent) {
			const t = this.getText.bind(this);
			const m = this._settings;
			const oCount = new Map();
			this._model.getProperty("/options").forEach((o) => oCount.set(o.CreatedBy, {
				count: (oCount.has(o.CreatedBy) ? oCount.get(o.CreatedBy).count : 0) + 1, name: o.CreatedName
			}));
			const aUsers = Array.from(oCount.keys()).filter((s) => s).sort();

			const oDialog = new ViewSettingsDialog({
				sortDescending: m.descending,
				sortItems: SORTS.map((s) => new ViewSettingsItem({ key: s, text: t("sort_" + s), selected: s === m.sort })),
				groupItems: GROUPS.map((s) => new ViewSettingsItem({ key: s, text: t("group_" + s), selected: s === m.group })),
				filterItems: [
					new ViewSettingsFilterItem({
						key: "users", text: t("createdBy"), items: aUsers.map((s) => new ViewSettingsItem({
							key: ManagedObject.escapeSettingsValue(s),
							text: ManagedObject.escapeSettingsValue([s, oCount.get(s).name].filter((v) => v).join(" - ") + " (" + oCount.get(s).count + ")"),
							selected: m.users.includes(s)
						}))
					}),
					new ViewSettingsFilterItem({
						key: "days", text: t("created"), multiSelect: false, items: DAYS.map((n) => new ViewSettingsItem({
							key: String(n), text: t("filterDays", [n]), selected: m.days === n
						}))
					}),
					new ViewSettingsFilterItem({
						key: "locked", text: t("state"), items: [new ViewSettingsItem({ key: "X", text: t("filterLocked"), selected: m.locked })]
					})
				],
				confirm: (oConfirm) => {
					const oParams = oConfirm.getParameters();
					const fnKeys = (sKey) => oParams.filterItems.filter((o) => o.getParent().getKey() === sKey).map((o) => o.getKey());
					this._setSettings({
						sort: oParams.sortItem ? oParams.sortItem.getKey() : "package",
						descending: oParams.sortDescending,
						group: oParams.groupItem ? oParams.groupItem.getKey() : "",
						users: fnKeys("users"),
						days: parseInt(fnKeys("days")[0], 10) || 0,
						locked: fnKeys("locked").length > 0
					});
				}
			});
			oDialog.addStyleClass(this.getOwnerComponent().getContentDensityClass());
			this.getView().addDependent(oDialog);
			// There is no event after the closing with Cancel only
			if (this._dialog) {
				this._dialog.destroy();
			}
			this._dialog = oDialog;
			const sId = oEvent.getSource().getId().split("--").pop();
			oDialog.open(sId === "sort" || sId === "group" ? sId : "filter");
		},

		onClearFilter: function () {
			this._setSettings({ users: [], days: 0, locked: false });
		},

		_setSettings: function (mChange) {
			this._settings = Object.assign({}, this._settings, mChange);
			writeStorage(LIST_KEY, this._settings);
			this._filter();
			this._selectCurrent();
		}
	});
});
