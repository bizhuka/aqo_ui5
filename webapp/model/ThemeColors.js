/** Theme parameters as CSS variables --zaqo_<name> for style.css (UI5 1.120 has no --sap... variables) */
sap.ui.define([
	"sap/ui/core/Theming",
	"sap/ui/core/theming/Parameters"
], function (Theming, Parameters) {
	"use strict";

	const NAMES = [
		"sapContent_FocusColor",
		"sapContent_LabelColor",
		"sapCriticalColor",
		"sapCriticalElementColor",
		"sapErrorBackground",
		"sapFontFamily",
		"sapInformationBackground",
		"sapInformativeColor",
		"sapLinkColor",
		"sapList_Background",
		"sapList_BorderColor",
		"sapList_GroupHeaderBackground",
		"sapList_HeaderBackground",
		"sapNegativeColor",
		"sapNegativeTextColor",
		"sapPositiveColor",
		"sapPositiveTextColor",
		"sapSelectedColor",
		"sapSuccessBackground",
		"sapTextColor",
		"sapWarningBackground"
	];

	function apply(mValues) {
		Object.keys(mValues || {}).filter((sName) => mValues[sName]).forEach((sName) => {
			document.documentElement.style.setProperty("--zaqo_" + sName, mValues[sName]);
		});
	}

	return {
		/** @returns {function} stops the updates */
		start: function () {
			const fnApplied = () => {
				// undefined = the callback is called later
				apply(Parameters.get({ name: NAMES, callback: apply }));
			};
			Theming.attachApplied(fnApplied);
			return () => Theming.detachApplied(fnApplied);
		}
	};
});
