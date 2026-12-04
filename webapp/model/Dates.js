/** Dates of the service: yyyy-MM-dd */
sap.ui.define([
	"sap/ui/core/format/DateFormat"
], function (DateFormat) {
	"use strict";

	const DAY = 24 * 60 * 60 * 1000;
	const fnMidnight = (oDate) => new Date(oDate.getFullYear(), oDate.getMonth(), oDate.getDate());

	const Dates = {
		/** @returns {Date|null} local date */
		parse: function (sDate) {
			const aMatch = /^(\d{4})-(\d\d)-(\d\d)$/.exec(sDate || "");
			return aMatch ? new Date(Number(aMatch[1]), Number(aMatch[2]) - 1, Number(aMatch[3])) : null;
		},

		/** In the format of the user */
		format: function (sDate) {
			const oDate = Dates.parse(sDate);
			return oDate ? DateFormat.getDateInstance({ style: "medium" }).format(oDate) : sDate || "";
		},

		/** Calendar days, not 24 hours */
		daysBetween: function (oFrom, oTo) {
			return Math.round((fnMidnight(oTo) - fnMidnight(oFrom)) / DAY);
		},

		/** Time of today, date of other days */
		formatMoment: function (iTime, oNow) {
			const oDate = new Date(iTime);
			return Dates.daysBetween(oDate, oNow) === 0
				? DateFormat.getTimeInstance({ style: "short" }).format(oDate)
				: DateFormat.getDateInstance({ style: "medium" }).format(oDate);
		}
	};

	return Dates;
});
