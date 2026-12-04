/**
 * Field catalog of a table (CatalogJson of the field). Pure JavaScript
 * [{ PATH: "T_ROW", TABLE_KIND: "S|O|H", UNIQUE: true, KEY_DEFKIND: "D|U|E", KEY: ["LAND1"], COLUMNS: [{ NAME, LABEL, UI_TYPE, ROLLNAME, F4_TABLE, ... }] },
 *  { PATH: "T_ROW/EMAILS", ... }]
 */
sap.ui.define([], function () {
	"use strict";

	const Catalog = {
		/** Standard table + user key without fields = default key (ZCL_EUI_TYPE=>CREATE_TYPE_DESCR) */
		normalize: function (aCatalog) {
			aCatalog.forEach((o) => {
				if (o.TABLE_KIND === "S" && o.KEY_DEFKIND === "U" && !o.KEY.length) {
					o.KEY_DEFKIND = "D";
				}
			});
			return aCatalog;
		},

		canBeKey: function (oColumn) {
			return oColumn.UI_TYPE !== "table" && oColumn.UI_TYPE !== "range";
		},

		/** @returns {boolean} user-defined key without fields */
		getKeyError: function (oTable) {
			return oTable.KEY_DEFKIND === "U" && !oTable.KEY.length;
		},

		setKind: function (oTable, sKind) {
			oTable.TABLE_KIND = sKind;
			if (sKind === "S") {
				oTable.UNIQUE = false;
			} else if (sKind === "H") {
				oTable.UNIQUE = true;
			}
			if (sKind !== "S" && oTable.KEY_DEFKIND === "E") {
				oTable.KEY_DEFKIND = "U";
			}
		},

		setDefKind: function (oTable, sDefKind) {
			oTable.KEY_DEFKIND = sDefKind;
			if (sDefKind !== "U") {
				oTable.KEY = [];
			}
		},

		/** F4 from another table of the option: sorted or hashed (as in SAP GUI) */
		getF4Tables: function (aFields, sSelf) {
			return aFields.filter((o) => o.name !== sSelf && !o.error && o.uiType === "table" && !o.tech.deleted
				&& o.tech.catalog && o.tech.catalog[0].TABLE_KIND !== "S").map((o) => o.name);
		},

		/** @returns {string} "Sorted table, unique key LAND1" */
		getSummary: function (oTable, fnText) {
			const aParts = [fnText("tableKind_" + oTable.TABLE_KIND)];
			if (oTable.KEY.length) {
				aParts.push(fnText(oTable.UNIQUE ? "catalogUniqueKey" : "catalogKey", [oTable.KEY.join(", ")]));
			}
			return aParts.join(", ");
		}
	};

	return Catalog;
});
