/** Control for a value by its UI type */
sap.ui.define([
	"sap/ui/base/ManagedObject",
	"sap/m/CheckBox",
	"sap/m/ComboBox",
	"sap/m/DatePicker",
	"sap/m/Input",
	"sap/m/Link",
	"sap/m/Text",
	"sap/m/TextArea",
	"sap/m/TimePicker",
	"sap/ui/core/ListItem",
	"zaqo/ui5/control/Types",
	"zaqo/ui5/model/ValueCodec"
], function (ManagedObject, CheckBox, ComboBox, DatePicker, Input, Link, Text, TextArea, TimePicker, ListItem,
	Types, ValueCodec) {
	"use strict";

	const MODEL = "opt";

	const CellFactory = {
		/**
		 * @param {object} oMeta description of the value
		 * @param {object} mOptions
		 * @param {string} mOptions.path binding path (relative for tables)
		 * @param {string|boolean} mOptions.editable binding path or a constant
		 * @param {boolean} mOptions.inTable compact version
		 * @param {string} mOptions.f4Path ALT_LAND_TEXT/LAND1
		 * @param {object} mOptions.handler onNested( aPath, oMeta ), onMemo( aPath, oMeta ), onF4( oInput, sF4Path, oMeta ),
		 *                                  toPath( oControl, sPath ), getText( sKey, aArgs )
		 * @returns {sap.ui.core.Control} control
		 */
		create: function (oMeta, mOptions) {
			const oHandler = mOptions.handler;
			const oBinding = (oType) => {
				const o = { path: MODEL + ">" + mOptions.path };
				if (oType) {
					o.type = oType;
				}
				return o;
			};
			const vEditable = typeof mOptions.editable === "string"
				? { path: MODEL + ">" + mOptions.editable }
				: mOptions.editable;
			const fnGetPath = (oControl) => oHandler.toPath(oControl, mOptions.path);

			// Texts come from the system: { } must not be a binding
			const sTooltip = ManagedObject.escapeSettingsValue(oMeta.label);
			const fnError = function (vValue, mErrors) {
				const sError = CellFactory.getError(this, vValue, mErrors, oMeta, fnGetPath, oHandler);
				return sError;
			};
			const mState = {
				ariaLabelledBy: mOptions.labelledBy || [],
				tooltip: sTooltip,
				valueStateText: { parts: [{ path: MODEL + ">" + mOptions.path }, { path: MODEL + ">/errors" }], formatter: fnError },
				valueState: {
					parts: [{ path: MODEL + ">" + mOptions.path }, { path: MODEL + ">/errors" }],
					formatter: function () {
						return fnError.apply(this, arguments) ? "Error" : "None";
					}
				}
			};

			switch (oMeta.uiType) {
				case "boolean":
					return new CheckBox({ selected: oBinding(), editable: vEditable, tooltip: sTooltip });

				case "range":
				case "table":
					return new Link({
						text: {
							path: MODEL + ">" + mOptions.path,
							formatter: (aValue) => CellFactory.nestedText(aValue, oMeta, oHandler)
						},
						wrapping: !mOptions.inTable,
						tooltip: sTooltip,
						press: (oEvent) => oHandler.onNested(fnGetPath(oEvent.getSource()), oMeta)
					});

				case "date":
					return new DatePicker(Object.assign({
						value: oBinding(), valueFormat: "yyyy-MM-dd", displayFormat: "medium", editable: vEditable
					}, mState));

				case "time":
					return new TimePicker(Object.assign({
						value: oBinding(), valueFormat: "HH:mm:ss", displayFormat: "HH:mm:ss", support2400: true, editable: vEditable
					}, mState));

				case "numeric":
					return new Input(Object.assign({
						value: oBinding(new Types.Number(oMeta)), textAlign: "End", editable: vEditable
					}, mState));

				case "string":
					if (mOptions.inTable) {
						return new Link({
							text: {
								path: MODEL + ">" + mOptions.path,
								formatter: (s) => (s ? s.replace(/\s+/g, " ").slice(0, 60) : "…")
							},
							tooltip: sTooltip,
							press: (oEvent) => oHandler.onMemo(fnGetPath(oEvent.getSource()), oMeta)
						});
					}
					return new TextArea({
						value: oBinding(new Types.Memo(oMeta)), editable: vEditable, width: "100%",
						rows: 1, growing: true, growingMaxLines: 12, tooltip: sTooltip
					});
			}

			if (oMeta.fixed) {
				return new ComboBox(Object.assign({
					value: oBinding(new Types.Fixed(oMeta)),
					editable: vEditable,
					width: "100%",
					items: oMeta.fixed.map((o) => new ListItem({
						key: ManagedObject.escapeSettingsValue(o.key),
						text: ManagedObject.escapeSettingsValue(ValueCodec.fixedText(o.key, oMeta))
					}))
				}, mState));
			}

			if (!oMeta.uiType) {
				return new Text({ text: oBinding() });
			}

			const bF4 = !!(oMeta.hasF4 || oMeta.f4Table);
			return new Input(Object.assign({
				value: oBinding(new Types.Text(oMeta)),
				maxLength: oMeta.length || 0,
				editable: vEditable,
				showValueHelp: bF4,
				valueHelpRequest: (oEvent) => oHandler.onF4(oEvent.getSource(), mOptions.f4Path, oMeta)
			}, mState));
		},

		nestedText: function (aValue, oMeta, oHandler) {
			if (oMeta.uiType === "range") {
				return ValueCodec.rangeToText(aValue) || oHandler.getText("rangeEmpty");
			}
			return oHandler.getText("rowCount", [(aValue || []).length]);
		},

		getError: function (oControl, vValue, mErrors, oMeta, fnGetPath, oHandler) {
			const sKey = ValueCodec.validate(vValue, oMeta);
			if (sKey) {
				return oHandler.getText(sKey, [oMeta.length, oMeta.decimals]);
			}
			if (mErrors && Object.keys(mErrors).length) {
				const aPath = fnGetPath(oControl);
				return (aPath && mErrors[ValueCodec.pathToAbap(aPath)]) || "";
			}
			return "";
		}
	};

	return CellFactory;
});
