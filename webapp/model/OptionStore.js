/** State of 1 opened option: header, fields, changes, messages */
sap.ui.define([
	"sap/ui/model/json/JSONModel",
	"zaqo/ui5/model/ValueCodec"
], function (JSONModel, ValueCodec) {
	"use strict";

	function emptyState() {
		return {
			busy: false,
			loaded: false,
			dirty: false,
			orderDirty: false, // Drag & drop in the Technical tab
			canSave: false,
			header: {},
			edit: { description: "", prevValueCnt: 0, menuMode: "0" },
			fields: [],
			errors: {},     // path of ABAP -> text
			messages: []    // MessagePopover
		};
	}

	// Initial = View (default)
	const menuMode = (oHeader) => oHeader.MenuMode || "0";

	function toEdit(oHeader) {
		return { description: oHeader.Description, prevValueCnt: oHeader.PrevValueCnt, menuMode: menuMode(oHeader) };
	}

	/** Technical settings of a field */
	function toTech(o) {
		return {
			label: o.Label || "", rollname: o.Rollname || "", isEditable: o.IsEditable === true, deleted: false,
			// Tables only: field catalog (model/Catalog.js)
			catalog: o.CatalogJson ? JSON.parse(o.CatalogJson) : null
		};
	}

	class OptionStore {
		constructor(oService) {
			this._service = oService;
			this._key = null;
			this._loadedHandlers = [];
			this._model = new JSONModel(emptyState());
			this._model.setSizeLimit(1000000);
			this._model.attachPropertyChange((oEvent) => {
				const sPath = oEvent.getParameter("path");
				const oContext = oEvent.getParameter("context");
				// The context is also filled for absolute paths
				this._onChange(sPath.charAt(0) === "/" || !oContext ? sPath : oContext.getPath() + "/" + sPath);
			});
		}

		getModel() {
			return this._model;
		}

		/** @param {function} fnLoaded after every load */
		attachLoaded(fnLoaded) {
			this._loadedHandlers.push(fnLoaded);
		}

		getKey() {
			return this._key;
		}

		isDirty() {
			return this._model.getProperty("/dirty");
		}

		isOpen(oKey) {
			return !!this._key && this._key.PackageId === oKey.PackageId && this._key.OptionId === oKey.OptionId
				&& this._model.getProperty("/loaded");
		}

		/** @returns {Promise} */
		open(oKey) {
			return this.isOpen(oKey) ? Promise.resolve() : this.load(oKey);
		}

		load(oKey) {
			// Parallel calls for the same key (option + table pages)
			const sKey = oKey.PackageId + "\n" + oKey.OptionId;
			if (this._loading && this._loading.key === sKey) {
				return this._loading.promise;
			}
			this._key = { PackageId: oKey.PackageId, OptionId: oKey.OptionId };
			this._model.setData(Object.assign(emptyState(), { busy: true }));

			const oLoading = { key: sKey };
			oLoading.promise = Promise.all([this._service.getOption(this._key), this._service.getFields(this._key)])
				.then(([oHeader, aFields]) => {
					if (this._loading === oLoading) {
						this._fill(oHeader, aFields);
						this._loadedHandlers.forEach((fn) => fn());
					}
				})
				.finally(() => {
					if (this._loading === oLoading) {
						this._loading = null;
						this._model.setProperty("/busy", false);
					}
				});
			this._loading = oLoading;
			return oLoading.promise;
		}

		_fill(oHeader, aFields) {
			const aResult = aFields.slice().sort((a, b) => a.Position - b.Position).map((o) => {
				const oField = {
					name: o.Name,
					label: o.Label || o.Name,
					uiType: o.UiType,
					isEditable: o.IsEditable === true,
					canEdit: o.CanEdit === true,
					canEditSaved: o.CanEdit === true,
					error: o.Error || "",
					historyCnt: o.HistoryCnt,
					changed: o.Changed,
					changedBy: o.ChangedBy,
					dirty: false,
					tech: toTech(o),
					techOriginal: JSON.stringify(toTech(o)),
					techDirty: false,
					// Order: the model path /fields/N stays, the tables are sorted by "pos"
					pos: 0,
					posOriginal: 0,
					meta: null,
					value: null
				};
				if (!oField.error) {
					oField.meta = ValueCodec.normalizeMeta(JSON.parse(o.MetaJson));
					oField.value = ValueCodec.parse(o.ValueJson);
					oField.original = JSON.stringify(oField.value);
				}
				return oField;
			});
			aResult.forEach((oField, i) => {
				oField.pos = i;
				oField.posOriginal = i;
			});
			this._model.setData(Object.assign(emptyState(), {
				busy: true,
				loaded: true,
				header: oHeader,
				edit: toEdit(oHeader),
				fields: aResult
			}));
		}

		_onChange(sPath) {
			const aMatch = /^\/fields\/(\d+)\/value/.exec(sPath);
			const aTech = /^\/fields\/(\d+)\/tech\//.exec(sPath);
			if (aMatch) {
				this.touch(parseInt(aMatch[1], 10));
			} else if (aTech) {
				this.touchTech(parseInt(aTech[1], 10));
			} else if (sPath.indexOf("/edit/") === 0) {
				this._updateDirty();
			}
		}

		/** After a change of the value of the field */
		touch(iField) {
			const oField = this._model.getProperty("/fields/" + iField);
			this._model.setProperty("/fields/" + iField + "/dirty", JSON.stringify(oField.value) !== oField.original);

			this._clearErrors(oField.name);
			this._updateDirty();
		}

		/** After a change of the technical settings of the field */
		touchTech(iField) {
			const sPath = "/fields/" + iField;
			const oField = this._model.getProperty(sPath);
			// Values of a deleted field are not saved
			this._model.setProperty(sPath + "/canEdit", oField.canEditSaved && !oField.tech.deleted);
			this._model.setProperty(sPath + "/techDirty", JSON.stringify(oField.tech) !== oField.techOriginal);
			this._clearErrors(oField.name);
			this._updateDirty();
		}

		/** New field catalog of the table */
		setCatalog(sName, aCatalog) {
			const iField = this.findField(sName);
			this._model.setProperty("/fields/" + iField + "/tech/catalog", aCatalog);
			this.touchTech(iField);
		}

		/** The field is deleted by the next save */
		setDeleted(sName, bDeleted) {
			const iField = this.findField(sName);
			this._model.setProperty("/fields/" + iField + "/tech/deleted", bDeleted);
			this.touchTech(iField);
		}

		/**
		 * New position of a field (drag & drop). Indexes of /fields, not of the sorted table
		 * @param {int} iFrom moved field
		 * @param {int} iTo the field at the drop position
		 * @param {boolean} bAfter after it, otherwise before it
		 */
		moveField(iFrom, iTo, bAfter) {
			const aFields = this._model.getProperty("/fields");
			if (iFrom === iTo || !aFields[iFrom] || !aFields[iTo]) {
				return;
			}
			const aOrder = aFields.map((o, i) => i).sort((a, b) => aFields[a].pos - aFields[b].pos);
			aOrder.splice(aOrder.indexOf(iFrom), 1);
			aOrder.splice(aOrder.indexOf(iTo) + (bAfter ? 1 : 0), 0, iFrom);
			aOrder.forEach((iField, iPos) => {
				aFields[iField].pos = iPos;
			});
			// The list bindings see the same objects: sort again
			this._model.refresh(true);
			this._model.setProperty("/orderDirty", aFields.some((o) => o.pos !== o.posOriginal));
			this._updateDirty();
		}

		/** @returns {string[]} names in the new order, without deleted fields */
		getOrder() {
			return this._model.getProperty("/fields").filter((o) => !o.tech.deleted)
				.sort((a, b) => a.pos - b.pos).map((o) => o.name);
		}

		/** Old errors are not valid any more (row numbers could be changed) */
		_clearErrors(sName) {
			const mErrors = this._model.getProperty("/errors");
			const mNew = {};
			Object.keys(mErrors).forEach((sPath) => {
				if (ValueCodec.abapToPath(sPath)[0] !== sName) {
					mNew[sPath] = mErrors[sPath];
				}
			});
			if (Object.keys(mNew).length !== Object.keys(mErrors).length) {
				this._model.setProperty("/errors", mNew);
			}
		}

		_isHeaderChanged() {
			const oData = this._model.getData();
			return oData.edit.description !== oData.header.Description
				|| Number(oData.edit.prevValueCnt) !== oData.header.PrevValueCnt
				|| oData.edit.menuMode !== menuMode(oData.header);
		}

		_updateDirty() {
			const bDirty = this._model.getProperty("/fields").some((o) => o.dirty || o.techDirty) || this._isHeaderChanged()
				|| this._model.getProperty("/orderDirty");
			this._model.setProperty("/dirty", bDirty);
			this._model.setProperty("/canSave", bDirty && this._model.getProperty("/header/CanEdit") === true);
		}

		findField(sName) {
			return this._model.getProperty("/fields").findIndex((o) => o.name === sName);
		}

		/** ["T_ROW", 4, "EMAILS"] -> /fields/3/value/4/EMAILS */
		toModelPath(aPath) {
			const iField = this.findField(aPath[0]);
			return iField < 0 ? null : ["/fields", iField, "value"].concat(aPath.slice(1)).join("/");
		}

		/** /fields/3/value/4/EMAILS -> ["T_ROW", 4, "EMAILS"] */
		fromModelPath(sPath) {
			const aPart = sPath.split("/");
			const oField = this._model.getProperty("/fields/" + aPart[2]);
			return [oField.name].concat(aPart.slice(4).map((s) => (/^\d+$/.test(s) ? parseInt(s, 10) : s)));
		}

		/** Replace the value by path */
		setValue(aPath, vValue) {
			this._model.setProperty(this.toModelPath(aPath), vValue);
			this.touch(this.findField(aPath[0]));
		}

		getValue(aPath) {
			const sPath = this.toModelPath(aPath);
			return sPath ? this._model.getProperty(sPath) : undefined;
		}

		reset() {
			this._model.getProperty("/fields").forEach((oField, i) => {
				if (oField.dirty) {
					this._model.setProperty("/fields/" + i + "/value", JSON.parse(oField.original));
					this.touch(i);
				}
				if (oField.techDirty) {
					this._model.setProperty("/fields/" + i + "/tech", JSON.parse(oField.techOriginal));
					this.touchTech(i);
				}
			});
			if (this._model.getProperty("/orderDirty")) {
				this._model.getProperty("/fields").forEach((oField) => {
					oField.pos = oField.posOriginal;
				});
				this._model.refresh(true);
				this._model.setProperty("/orderDirty", false);
			}
			const oHeader = this._model.getProperty("/header");
			this._model.setProperty("/edit", toEdit(oHeader));
			this.setMessages([]);
			this._updateDirty();
		}

		setMessages(aMessages) {
			const mErrors = {};
			aMessages.forEach((o) => {
				if (o.path) {
					mErrors[o.path] = o.text;
				}
			});
			this._model.setProperty("/errors", mErrors);
			this._model.setProperty("/messages", aMessages);
		}

		getChange(sTask) {
			const oData = this._model.getData();
			const aFields = oData.fields.filter((o) => o.dirty && !o.tech.deleted).map((o) => ({
				NAME: o.name,
				VALUE: ValueCodec.serialize(o.value)
			}));
			const aSettings = oData.fields.filter((o) => o.techDirty).map((o) => ({
				NAME: o.name,
				LABEL: o.tech.label,
				ROLLNAME: o.tech.rollname,
				IS_EDITABLE: o.tech.isEditable ? "X" : "",
				DELETED: o.tech.deleted ? "X" : "",
				// Only a changed one
				CATALOG: o.tech.catalog && JSON.stringify(o.tech.catalog) !== JSON.stringify(JSON.parse(o.techOriginal).catalog)
					? JSON.stringify(o.tech.catalog) : ""
			}));
			return Object.assign({
				Version: oData.header.Version,
				Task: sTask || "",
				Description: oData.edit.description,
				PrevValueCnt: Number(oData.edit.prevValueCnt),
				MenuMode: oData.edit.menuMode === menuMode(oData.header) ? "" : oData.edit.menuMode,
				FieldsJson: JSON.stringify({ DATA: aFields }),
				// ORDER: all names, only after a drag & drop
				SettingsJson: aSettings.length || oData.orderDirty
					? JSON.stringify(Object.assign({ DATA: aSettings }, oData.orderDirty ? { ORDER: this.getOrder() } : {})) : ""
			}, this._key);
		}

		/** Nothing is opened */
		clear() {
			this._key = null;
			this._model.setData(emptyState());
		}

		/** @returns {Promise<string>} message */
		deleteOption(sTask) {
			this._model.setProperty("/busy", true);
			return this._service.deleteOption(this._key, this._model.getProperty("/header/Version"), sTask)
				.then((oResult) => {
					this.clear();
					return oResult.Info;
				})
				.finally(() => this._model.setProperty("/busy", false));
		}

		/** @returns {Promise<string>} message */
		save(sTask) {
			const oKey = this._key;
			this._model.setProperty("/busy", true);
			this.setMessages([]);
			return this._service.saveChanges(this.getChange(sTask))
				.then((oResult) => this.load(oKey).then(() => oResult.Info))
				.catch((oError) => {
					if (oError.messages) {
						this.setMessages(oError.messages);
					}
					throw oError;
				})
				.finally(() => this._model.setProperty("/busy", false));
		}
	}

	return OptionStore;
});
