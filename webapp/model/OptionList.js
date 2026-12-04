/** Lists of options: search, filter, sort order, groups, recently opened. Pure JavaScript, no controls. */
sap.ui.define([
	"zaqo/ui5/model/Dates",
	"zaqo/ui5/model/OptionTree"
], function (Dates, OptionTree) {
	"use strict";

	const SEARCH_FIELDS = ["PackageId", "PackageText", "OptionId", "Description", "Caller", "CreatedBy"];
	const RECENT_MAX = 20;

	// Not localeCompare: $ and _ are significant
	const fnCompare = (a, b) => (a < b ? -1 : (a > b ? 1 : 0));
	const fnByKey = (a, b) => fnCompare(a.PackageId, b.PackageId) || fnCompare(a.OptionId, b.OptionId);

	const SORT = {
		package: fnByKey,
		option: (a, b) => fnCompare(a.OptionId, b.OptionId) || fnByKey(a, b),
		created: (a, b) => fnCompare(a.CreatedDate || "", b.CreatedDate || "") || fnByKey(a, b),
		user: (a, b) => fnCompare(a.CreatedBy || "", b.CreatedBy || "") || fnByKey(a, b)
	};

	const GROUP = {
		folder: (o) => OptionTree.getFolder(o.PackageId),
		user: (o) => (o.CreatedBy ? o.CreatedBy + (o.CreatedName ? " - " + o.CreatedName : "") : ""),
		year: (o) => (o.CreatedDate || "").slice(0, 4)
	};

	// Groups in this order, the newest ones first
	const GROUP_SORT = {
		folder: (a, b) => fnCompare(a, b),
		user: (a, b) => fnCompare(a, b),
		year: (a, b) => fnCompare(b, a)
	};

	const OptionList = {
		toId: function (o) {
			return o.PackageId + " " + o.OptionId;
		},

		getDefaults: function () {
			return { sort: "package", descending: false, group: "", users: [], days: 0, locked: false };
		},

		search: function (aOptions, sSearch) {
			const s = (sSearch || "").toLowerCase();
			return !s ? aOptions : aOptions.filter((o) =>
				SEARCH_FIELDS.some((sName) => String(o[sName] || "").toLowerCase().includes(s)));
		},

		hasFilter: function (mSettings) {
			return mSettings.users.length > 0 || mSettings.days > 0 || mSettings.locked;
		},

		filter: function (aOptions, mSettings, oNow) {
			return aOptions.filter((o) => {
				if (mSettings.users.length && !mSettings.users.includes(o.CreatedBy)) {
					return false;
				}
				if (mSettings.locked && !o.LockedBy) {
					return false;
				}
				if (mSettings.days) {
					const oDate = Dates.parse(o.CreatedDate);
					return !!oDate && Dates.daysBetween(oDate, oNow) <= mSettings.days;
				}
				return true;
			});
		},

		/** 2nd line of an option */
		getDetail: function (o) {
			return o.Description || o.Caller || o.PackageText || "";
		},

		/** Rows for the list "All": sorted, with "group", "detail" and "info" */
		build: function (aOptions, mSettings, oNow) {
			const fnGroup = GROUP[mSettings.group] || (() => "");
			const fnSort = SORT[mSettings.sort] || SORT.package;
			const fnInfo = {
				created: (o) => Dates.format(o.CreatedDate),
				user: (o) => o.CreatedBy
			}[mSettings.sort] || (() => "");
			return OptionList.filter(aOptions, mSettings, oNow)
				.map((o) => Object.assign({}, o, { group: fnGroup(o), detail: OptionList.getDetail(o), info: fnInfo(o) }))
				.sort((a, b) => (mSettings.group ? GROUP_SORT[mSettings.group](a.group, b.group) : 0)
					|| (mSettings.descending ? -1 : 1) * fnSort(a, b));
		},

		// ------------------------------------------------------------------ recently opened

		/** Also the format before 0.3.0: array of ids */
		normalizeRecent: function (vStored) {
			return (Array.isArray(vStored) ? vStored : [])
				.map((v) => (typeof v === "string" ? { id: v, time: 0 } : v))
				.filter((o) => o && o.id);
		},

		addRecent: function (aRecent, sId, iTime) {
			return [{ id: sId, time: iTime }].concat(aRecent.filter((o) => o.id !== sId)).slice(0, RECENT_MAX);
		},

		/** Rows for the list "Recent" in the order of opening, "group" = today, yesterday, week, earlier */
		buildRecent: function (aOptions, aRecent, oNow) {
			const oById = new Map(aOptions.map((o) => [OptionList.toId(o), o]));
			return aRecent.filter((o) => oById.has(o.id)).map((oRecent) => {
				const o = oById.get(oRecent.id);
				const iDays = oRecent.time ? Dates.daysBetween(new Date(oRecent.time), oNow) : 1000;
				return Object.assign({}, o, {
					detail: OptionList.getDetail(o),
					group: iDays <= 0 ? "today" : (iDays === 1 ? "yesterday" : (iDays < 7 ? "week" : "earlier")),
					info: oRecent.time ? Dates.formatMoment(oRecent.time, oNow) : ""
				});
			});
		}
	};

	return OptionList;
});
