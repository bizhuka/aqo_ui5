/** Icon and text of the type of a field */
sap.ui.define([], function () {
	"use strict";

	const ICONS = {
		char: "text", numc: "numbered-text", numeric: "number-sign", boolean: "complete", date: "calendar", time: "fob-watch",
		string: "document-text", range: "multiselect-all", table: "table-view", fixed: "drop-down-list", unknown: "alert"
	};

	const FieldTypes = {
		/** @returns {string} key of ICONS and of the i18n text type_* */
		getKind: function (oField) {
			if (oField.error || !oField.meta) {
				return "unknown";
			}
			if (oField.meta.fixed) {
				return "fixed";
			}
			return ICONS[oField.meta.uiType] ? oField.meta.uiType : "unknown";
		},

		getIcon: function (oField) {
			return "sap-icon://" + ICONS[FieldTypes.getKind(oField)];
		},

		getIcons: function () {
			return Object.values(ICONS).map((s) => "sap-icon://" + s);
		},

		/** "Text 30", "Number 15.2", "Table, columns: 5" */
		getText: function (oField, fnText) {
			const sKind = FieldTypes.getKind(oField);
			const sText = fnText("type_" + sKind);
			const oMeta = oField.meta;
			if (sKind === "unknown") {
				return sText;
			}
			if (sKind === "table") {
				return sText + ", " + fnText("columnCount", [(oMeta.columns || []).length]);
			}
			if (!oMeta.length || ["boolean", "date", "time", "string", "range"].includes(sKind)) {
				return sText;
			}
			return sText + " " + oMeta.length + (oMeta.decimals ? "." + oMeta.decimals : "");
		}
	};

	return FieldTypes;
});
