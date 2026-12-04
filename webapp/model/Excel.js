/** Rows of a table -> columns and data of sap.ui.export.Spreadsheet. Pure JavaScript */
sap.ui.define([
	"zaqo/ui5/model/Dates",
	"zaqo/ui5/model/ValueCodec"
], function (Dates, ValueCodec) {
	"use strict";

	// Limits of Excel
	const MAX_DIGITS = 15;
	const MAX_CELL = 32767;

	const fnDigits = (s) => s.replace(/[eE].*$/, "").replace(/\D/g, "").replace(/^0+/, "").length;
	const fnIsNumber = (s) => s === "" || /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s);
	// Property of a row: names like /ABC/FIELD would be a path
	const fnProperty = (i) => "C" + i;

	const Excel = {
		/** @returns {string} String, Number, Date, Boolean (EdmType) */
		getType: function (oColumn, aRows) {
			switch (oColumn.uiType) {
				case "numeric":
					// Excel would round more digits. Wrong input of the user stays a text
					return aRows.every((o) => {
						const s = String(o[oColumn.name] || "");
						return fnIsNumber(s) && fnDigits(s) <= MAX_DIGITS;
					}) ? "Number" : "String";
				case "date":
					return aRows.every((o) => !o[oColumn.name] || Dates.parse(o[oColumn.name])) ? "Date" : "String";
				case "boolean":
					return "Boolean";
				default:
					return "String";
			}
		},

		getValue: function (vValue, oColumn, sType) {
			if (sType === "Boolean") {
				return vValue === true;
			}
			if (vValue === undefined || vValue === null || vValue === "") {
				return null;
			}
			switch (sType) {
				case "Number":
					return Number(vValue);
				case "Date": {
					// Spreadsheet uses UTC
					const o = Dates.parse(vValue);
					return new Date(Date.UTC(o.getFullYear(), o.getMonth(), o.getDate()));
				}
			}
			let sText = String(vValue);
			if (oColumn.uiType === "range") {
				sText = ValueCodec.rangeToText(vValue, Infinity);
			} else if (oColumn.uiType === "table") {
				sText = vValue.length ? JSON.stringify(vValue) : "";
			} else if (oColumn.fixed) {
				sText = ValueCodec.fixedText(vValue, oColumn);
			}
			return sText.length > MAX_CELL ? sText.slice(0, MAX_CELL - 1) + "…" : sText;
		},

		/** @returns {{columns: object[], rows: object[]}} */
		build: function (oMeta, aRows) {
			const aTypes = oMeta.columns.map((o) => Excel.getType(o, aRows));
			const mNames = oMeta.columns.reduce((m, o) => {
				m[o.label] = (m[o.label] || 0) + 1;
				return m;
			}, {});
			return {
				columns: oMeta.columns.map((o, i) => {
					const oColumn = {
						// Equal labels are confusing
						label: !o.label || mNames[o.label] > 1 ? (o.label + " (" + o.name + ")").trim() : o.label,
						property: fnProperty(i),
						type: aTypes[i],
						width: Math.min(60, Math.max(8, Math.ceil((o.uiType === "string" ? 40 : o.length || 12) * 1.1)))
					};
					if (aTypes[i] === "Number") {
						oColumn.scale = o.decimals;
						oColumn.delimiter = false;
					}
					if (aTypes[i] === "Boolean") {
						oColumn.trueValue = "X";
						oColumn.falseValue = "";
					}
					return oColumn;
				}),
				rows: aRows.map((oRow) => oMeta.columns.reduce((oResult, o, i) => {
					oResult[fnProperty(i)] = Excel.getValue(oRow[o.name], o, aTypes[i]);
					return oResult;
				}, {}))
			};
		},

		/** /ABC/PACK, OPT, FIELD.4.EMAILS -> ABC_PACK_OPT_FIELD.4.EMAILS.xlsx */
		getFileName: function (aParts) {
			return aParts.join("_").replace(/[\\/:*?"<>|\s]+/g, "_").replace(/^_+/, "").slice(0, 120) + ".xlsx";
		},

		getSheetName: function (sName) {
			return sName.replace(/[\\/:*?[\]]/g, "_").slice(0, 31) || "Data";
		}
	};

	return Excel;
});
