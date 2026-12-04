/** Fields of an option in 2 systems. Pure JavaScript */
sap.ui.define([
	"zaqo/ui5/model/ValueCodec"
], function (ValueCodec) {
	"use strict";

	// Order of the list
	const STATUS = ["differ", "onlyHere", "onlyThere", "error", "type", "equal"];

	const Compare = {
		STATUS: STATUS,

		/**
		 * @param {object[]} aRemote RemoteFields of the service
		 * @param {object[]} aLocal fields of OptionStore with values from the screen
		 * @returns {object[]} { name, label, system, status, sameType, hasLocal, hasRemote, changed, changedBy, error, meta, value, remote, canTake }
		 */
		build: function (aRemote, aLocal) {
			const aRows = aRemote.slice().sort((a, b) => a.Position - b.Position).map((o) => {
				const oLocal = aLocal.find((oField) => oField.name === o.Name);
				const oRow = {
					name: o.Name,
					label: o.Label || o.Name,
					system: o.System,
					sameType: o.SameType === true,
					hasLocal: !!oLocal,
					hasRemote: o.InRemote === true,
					changed: o.Changed || "",
					changedBy: o.ChangedBy || "",
					error: o.Error || (oLocal && oLocal.error) || "",
					meta: null,
					value: null,
					remote: null
				};
				if (!oRow.error) {
					oRow.meta = oLocal ? oLocal.meta : ValueCodec.normalizeMeta(JSON.parse(o.MetaJson));
					oRow.value = oLocal ? oLocal.value : null;
					oRow.remote = oRow.hasRemote ? ValueCodec.parse(o.ValueJson) : null;
				}
				oRow.status = Compare.getStatus(oRow);
				oRow.canTake = oRow.status === "differ" && oLocal.canEdit === true;
				return oRow;
			});
			// Stable: fields with the same status stay in the order of the option
			return aRows.sort((a, b) => STATUS.indexOf(a.status) - STATUS.indexOf(b.status));
		},

		isEqual: function (oRow) {
			return JSON.stringify(oRow.value) === JSON.stringify(oRow.remote);
		},

		getStatus: function (oRow) {
			if (!oRow.hasRemote) {
				return "onlyHere";
			}
			if (!oRow.hasLocal) {
				return "onlyThere";
			}
			if (oRow.error) {
				return "error";
			}
			if (!Compare.isEqual(oRow)) {
				return "differ";
			}
			return oRow.sameType ? "equal" : "type";
		},

		/** @returns {object} status -> count */
		count: function (aRows) {
			return aRows.reduce((m, o) => {
				m[o.status] = (m[o.status] || 0) + 1;
				return m;
			}, {});
		}
	};

	return Compare;
});
