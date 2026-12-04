/** Access to the OData service ZAQO_UI5_SRV */
sap.ui.define([
	"sap/ui/model/Filter",
	"sap/ui/model/FilterOperator"
], function (Filter, FilterOperator) {
	"use strict";

	class ServiceError extends Error {
		/**
		 * @param {string} sMessage text
		 * @param {int} iStatus HTTP status
		 * @param {Array<{path: string, text: string}>} aMessages details
		 */
		constructor(sMessage, iStatus, aMessages) {
			super(sMessage);
			this.status = iStatus;
			this.messages = aMessages;
		}
	}

	function toError(oResponse) {
		const iStatus = parseInt(oResponse.statusCode, 10) || 0;
		let sText = oResponse.statusText || oResponse.message || "Error";
		let aMessages = [];
		try {
			const oError = JSON.parse(oResponse.responseText).error;
			sText = (oError.message && oError.message.value) || sText;
			const aDetails = (oError.innererror && oError.innererror.errordetails) || [];
			aDetails.forEach((o) => {
				// The last one is a common text of the exception class
				if (!o.message || /CX_MGW_BUSI_EXCEPTION/.test(o.code || "")) {
					return;
				}
				const oMessage = { path: o.target || o.propertyref || "", text: o.message };
				if (!aMessages.some((m) => m.path === oMessage.path && m.text === oMessage.text)) {
					aMessages.push(oMessage);
				}
			});
		} catch (e) {
			// Not JSON: ICF error page etc.
		}
		if (!aMessages.length) {
			aMessages = [{ path: "", text: sText }];
		}
		return new ServiceError(sText, iStatus, aMessages);
	}

	class Service {
		constructor(oModel) {
			this._model = oModel;
		}

		_read(sSet, mFilter, mParams) {
			const aFilters = Object.keys(mFilter || {}).map((sName) => new Filter(sName, FilterOperator.EQ, mFilter[sName]));
			return new Promise((resolve, reject) => {
				this._model.read("/" + sSet, {
					filters: aFilters,
					urlParameters: mParams,
					groupId: "$direct",
					success: (oData) => resolve(oData.results || [oData]),
					error: (oResponse) => reject(toError(oResponse))
				});
			});
		}

		getSettings() {
			return this._read("Settings").then((a) => a[0]);
		}

		getOptions(sSearchValue) {
			return this._read("Options", sSearchValue ? { SearchValue: sSearchValue } : {});
		}

		getOption(oKey) {
			return this._read("Options", oKey).then((a) => a[0]);
		}

		getFields(oKey) {
			return this._read("Fields", oKey);
		}

		getHistory(oKey, sName) {
			return this._read("History", Object.assign({ Name: sName }, oKey));
		}

		getTransports(oKey) {
			return this._read("Transports", oKey);
		}

		getUsages(oKey) {
			return this._read("Usages", oKey);
		}

		getDestinations() {
			return this._read("Destinations");
		}

		getRemoteFields(oKey, sDestination) {
			return this._read("RemoteFields", Object.assign({ Destination: sDestination }, oKey));
		}

		getTasks(oKey) {
			return this._read("TransportTasks", oKey);
		}

		getValueHelps(oKey, sPath) {
			return this._read("ValueHelps", Object.assign({ Path: sPath }, oKey)).then((aHelps) =>
				aHelps.map((o) => Object.assign({}, o, { columns: JSON.parse(o.ColumnsJson) })));
		}

		getValueHelpRows(oKey, sPath, sHelpId, mFilter, iTop) {
			const aFilters = Object.keys(mFilter).filter((s) => mFilter[s]).map((s) => ({ NAME: s, VALUE: mFilter[s] }));
			const mParam = Object.assign({ Path: sPath, HelpId: sHelpId }, oKey);
			if (aFilters.length) {
				mParam.FiltersJson = JSON.stringify({ DATA: aFilters });
			}
			return this._read("ValueHelpRows", mParam, { $top: iTop }).then((aRows) => ({
				more: aRows.length > 0 && aRows[0].More === true,
				rows: aRows.map((o) => ({ value: o.Value, cells: JSON.parse(o.CellsJson) }))
			}));
		}

		saveChanges(oChange) {
			return this._create("OptionChanges", oChange);
		}

		deleteOption(oKey, sVersion, sTask) {
			return this._create("OptionDeletions", Object.assign({ Version: sVersion, Task: sTask || "" }, oKey));
		}

		_create(sSet, oData) {
			return new Promise((resolve, reject) => {
				this._model.create("/" + sSet, oData, {
					groupId: "$direct",
					success: resolve,
					error: (oResponse) => reject(toError(oResponse))
				});
			});
		}
	}

	Service.ServiceError = ServiceError;
	return Service;
});
