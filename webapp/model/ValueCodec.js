/**
 * Wire format of option values <-> values of the UI. Pure JavaScript, no controls.
 * Every elementary value is a string in external format, boolean = true / false,
 * range & table = array of objects (see ZCL_AQO_UI5_VALUE).
 */
sap.ui.define([], function () {
	"use strict";

	const OPTIONS = ["EQ", "NE", "BT", "NB", "CP", "NP", "GT", "GE", "LT", "LE"];
	const SYMBOLS = { EQ: "=", NE: "≠", CP: "≈", NP: "≉", GT: ">", GE: "≥", LT: "<", LE: "≤" };

	const ValueCodec = {
		OPTIONS: OPTIONS,

		/** '{"DATA":"1"}' -> "1" */
		parse: function (sJson) {
			return JSON.parse(sJson).DATA;
		},

		/** "1" -> '{"DATA":"1"}' */
		serialize: function (vValue) {
			return JSON.stringify({ DATA: vValue });
		},

		/** /ui2/cl_json skips initial values */
		normalizeMeta: function (oMeta) {
			const oResult = Object.assign({
				label: oMeta.name, uiType: "", length: 0, decimals: 0, signed: false, upper: false,
				isKey: false, unique: false, hasF4: false, f4Table: ""
			}, oMeta);
			if (oMeta.fixed) {
				oResult.fixed = oMeta.fixed.map((o) => ({ key: o.key || "", text: o.text || "" }));
			}
			if (oMeta.columns) {
				oResult.columns = oMeta.columns.map(ValueCodec.normalizeMeta);
			}
			return oResult;
		},

		isNested: function (oMeta) {
			return oMeta.uiType === "table" || oMeta.uiType === "range";
		},

		initialValue: function (oMeta) {
			if (ValueCodec.isNested(oMeta)) {
				return [];
			}
			return oMeta.uiType === "boolean" ? false : "";
		},

		newRow: function (oMeta) {
			return oMeta.columns.reduce((oRow, oColumn) => {
				oRow[oColumn.name] = ValueCodec.initialValue(oColumn);
				return oRow;
			}, {});
		},

		clone: function (vValue) {
			return JSON.parse(JSON.stringify(vValue));
		},

		/** Text of the user "1 234,50" -> "1234.50". No conversion to JS numbers (31 digits!) */
		parseNumber: function (sText) {
			let s = String(sText === null || sText === undefined ? "" : sText).replace(/[\s  ']/g, "");
			const iComma = s.lastIndexOf(",");
			const iDot = s.lastIndexOf(".");
			if (iComma >= 0 && iDot >= 0) {
				// The last one is the decimal separator
				s = iComma > iDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
			} else if (iComma >= 0 && s.indexOf(",") === iComma) {
				s = s.replace(",", ".");
			}
			// Sign at the end as in SAP GUI
			if (/^[\d.]+-$/.test(s)) {
				s = "-" + s.slice(0, -1);
			}
			return s;
		},

		/** @returns {string} i18n key of the error or "" */
		validate: function (vValue, oMeta) {
			if (typeof vValue !== "string" || vValue === "") {
				return "";
			}
			if (oMeta.uiType === "numeric") {
				const aMatch = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE][+-]?\d+)?$/.exec(vValue);
				if (!aMatch || (!aMatch[2] && !aMatch[3])) {
					return "errNumber";
				}
				if (aMatch[1] === "-" && !oMeta.signed) {
					return "errSign";
				}
				if (oMeta.length && !/[eE]/.test(vValue)) {
					if ((aMatch[3] || "").replace(/0+$/, "").length > oMeta.decimals) {
						return "errDecimals";
					}
					if (aMatch[2].replace(/^0+/, "").length > oMeta.length - oMeta.decimals) {
						return "errTooLong";
					}
				}
				return "";
			}
			if (oMeta.uiType === "numc" && !/^\d*$/.test(vValue)) {
				return "errDigits";
			}
			if (oMeta.uiType === "date" && !/^\d{4}-\d\d-\d\d$/.test(vValue)) {
				return "errDate";
			}
			if (oMeta.uiType === "time" && !/^\d\d:\d\d:\d\d$/.test(vValue)) {
				return "errTime";
			}
			if (oMeta.length && vValue.length > oMeta.length) {
				return "errTooLong";
			}
			return "";
		},

		/** Text of 1 line of a range */
		rangeRowToText: function (oRow) {
			const sLow = oRow.LOW === "" ? "''" : oRow.LOW;
			let sText;
			if (oRow.OPTION === "BT" || oRow.OPTION === "NB") {
				sText = (oRow.OPTION === "NB" ? "∉ " : "") + sLow + " … " + oRow.HIGH;
			} else {
				const sSymbol = SYMBOLS[oRow.OPTION] || oRow.OPTION;
				sText = (sSymbol === "=" ? "" : sSymbol + " ") + sLow;
			}
			return oRow.SIGN === "E" ? "!(" + sText + ")" : sText;
		},

		rangeToText: function (aRange, iMax) {
			const iCount = iMax || 5;
			const aText = (aRange || []).slice(0, iCount).map(ValueCodec.rangeRowToText);
			if ((aRange || []).length > iCount) {
				aText.push("… +" + (aRange.length - iCount));
			}
			return aText.join("; ");
		},

		fixedText: function (sKey, oMeta) {
			const oFixed = (oMeta.fixed || []).find((o) => o.key === sKey);
			if (!oFixed || !oFixed.text) {
				return sKey;
			}
			return oFixed.key ? oFixed.key + " - " + oFixed.text : oFixed.text;
		},

		/** "S - Single byte" -> "S" */
		fixedKey: function (sText, oMeta) {
			const sTrimmed = (sText || "").trim();
			const oFixed = (oMeta.fixed || []).find((o) =>
				sText === ValueCodec.fixedText(o.key, oMeta) || sTrimmed.toUpperCase() === o.key.toUpperCase());
			return oFixed ? oFixed.key : sTrimmed;
		},

		/** Line breaks of TextArea are always \n */
		restoreLineBreaks: function (sNew, sOld) {
			return /\r\n/.test(sOld || "") ? sNew.replace(/\r?\n/g, "\r\n") : sNew;
		},

		// ----------------------------------------------------------------- paths

		/** ["ALT_LAND_TEXT", 4, "EMAILS"] <-> "ALT_LAND_TEXT.4.EMAILS" (URL) */
		pathToUrl: function (aPath) {
			return aPath.join(".");
		},

		urlToPath: function (sUrl) {
			return sUrl.split(".").map((s) => (/^\d+$/.test(s) ? parseInt(s, 10) : s));
		},

		/** ["ALT_LAND_TEXT", 4, "LAND1"] <-> "ALT_LAND_TEXT[5]/LAND1" (messages of ABAP) */
		pathToAbap: function (aPath) {
			return aPath.reduce((s, v) => (typeof v === "number" ? s + "[" + (v + 1) + "]" : s + (s ? "/" : "") + v), "");
		},

		abapToPath: function (sPath) {
			const aPath = [];
			(sPath || "").split("/").forEach((sPart) => {
				const aMatch = /^([^[\]]+)(?:\[(\d+)\])?$/.exec(sPart);
				if (aMatch) {
					aPath.push(aMatch[1]);
					if (aMatch[2]) {
						aPath.push(parseInt(aMatch[2], 10) - 1);
					}
				}
			});
			return aPath;
		},

		/** ["ALT_LAND_TEXT", 4, "LAND1"] -> "ALT_LAND_TEXT/LAND1" (value help) */
		pathToF4: function (aPath) {
			return aPath.filter((v) => typeof v === "string").join("/");
		},

		/** Meta of a sub field */
		findMeta: function (oFieldMeta, aPath) {
			return aPath.slice(1).reduce((oMeta, v) => {
				if (!oMeta || typeof v === "number") {
					return oMeta;
				}
				return (oMeta.columns || []).find((o) => o.name === v);
			}, oFieldMeta);
		}
	};

	return ValueCodec;
});
