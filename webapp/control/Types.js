/** Simple types of cells. They never throw: errors are shown by the value state (see CellFactory) */
sap.ui.define([
	"sap/ui/model/SimpleType",
	"zaqo/ui5/model/ValueCodec"
], function (SimpleType, ValueCodec) {
	"use strict";

	function define(sName, fnFormat, fnParse) {
		return SimpleType.extend("zaqo.ui5.control.Types." + sName, {
			constructor: function (oMeta) {
				SimpleType.apply(this, []);
				this._meta = oMeta;
			},
			formatValue: function (vValue) {
				this._last = vValue;
				return fnFormat(vValue, this._meta);
			},
			parseValue: function (vValue) {
				return fnParse(vValue, this._meta, this._last);
			},
			validateValue: function () {}
		});
	}

	const fnText = (v) => (v === null || v === undefined ? "" : String(v));

	return {
		Text: define("Text", fnText, (s, oMeta) => (oMeta.upper ? s.toUpperCase() : s)),
		Number: define("Number", fnText, (s) => ValueCodec.parseNumber(s)),
		Fixed: define("Fixed",
			(v, oMeta) => ValueCodec.fixedText(fnText(v), oMeta),
			(s, oMeta) => ValueCodec.fixedKey(s, oMeta)),
		Memo: define("Memo", fnText, (s, oMeta, sOld) => ValueCodec.restoreLineBreaks(s, sOld))
	};
});
