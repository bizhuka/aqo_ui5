/**
 * Links like adt:// and mailto: start another program, the page stays open.
 * But the browser raises "beforeunload" for them too.
 */
sap.ui.define([], function () {
	"use strict";

	const DELAY = 1000;
	let iExternal = 0;

	const Leave = {
		/** Before a link to another program */
		external: function () {
			iExternal = Date.now();
		},

		isExternal: function () {
			return Date.now() - iExternal < DELAY;
		},

		/** @returns {function} stop */
		start: function (fnIsDirty) {
			const fnHandler = (oEvent) => {
				if (fnIsDirty() && !Leave.isExternal()) {
					oEvent.preventDefault();
				}
			};
			// Before the navigation of the link (Enter is a click too)
			const fnClick = (oEvent) => {
				const oLink = oEvent.target.closest && oEvent.target.closest("a[href^='adt:'], a[href^='mailto:']");
				if (oLink) {
					Leave.external();
				}
			};
			window.addEventListener("beforeunload", fnHandler);
			document.addEventListener("click", fnClick, true);
			return () => {
				window.removeEventListener("beforeunload", fnHandler);
				document.removeEventListener("click", fnClick, true);
			};
		}
	};

	return Leave;
});
