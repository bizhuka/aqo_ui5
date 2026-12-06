/**
 * Development server without SAP: static files of webapp + a simple copy of ZAQO_UI5_SRV (CSRF, errors, versions).
 * UI5 is redirected to https://ui5.sap.com/1.120.53/
 *
 * node test/server.js [port]
 */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = parseInt(process.argv[2], 10) || 8087;
// WEBAPP=dist: test of the build
const WEBAPP = path.join(__dirname, "..", process.env.WEBAPP || "webapp");
const UI5 = "https://ui5.sap.com/1.120.53/";
const SERVICE = "/sap/opu/odata/sap/ZAQO_UI5_SRV/";
const TOKEN = "mock-token";
const MIME = {
	".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".xml": "application/xml",
	".css": "text/css", ".properties": "text/plain; charset=utf-8"
};

// ---------------------------------------------------------------------- data

const SETS = {
	Settings: ["Setting", "Id", "Id IsDev:b CanEdit:b UserName SysId Client"],
	Options: ["Option", "PackageId OptionId", "PackageId OptionId PackageText Description CreatedDate CreatedBy CreatedName PrevValueCnt:i "
		+ "Caller LockedBy IsBadi:b Version CanEdit:b CanEditHead:b NeedsTask:b MenuMode CallProgram CallInclude CallLine:i CallBlock CallUrl SearchValue"],
	Fields: ["Field", "PackageId OptionId Name", "PackageId OptionId Name Position:i Label UiType Rollname IsEditable:b CanEdit:b Error HistoryCnt:i "
		+ "Changed ChangedBy MetaJson ValueJson CatalogJson"],
	History: ["HistoryItem", "PackageId OptionId Name Position", "PackageId OptionId Name Position:i Changed ChangedBy IsCurrent:b Error ValueJson"],
	ValueHelps: ["ValueHelp", "PackageId OptionId Path HelpId", "PackageId OptionId Path HelpId Text ReturnColumn ColumnsJson"],
	ValueHelpRows: ["ValueHelpRow", "PackageId OptionId Path HelpId Position", "PackageId OptionId Path HelpId Position:i Value CellsJson More:b FiltersJson"],
	TransportTasks: ["TransportTask", "PackageId OptionId Task", "PackageId OptionId Task Request Text Owner IsDefault:b"],
	OptionChanges: ["OptionChange", "PackageId OptionId", "PackageId OptionId Version Task Description PrevValueCnt:i MenuMode FieldsJson SettingsJson Info"],
	OptionDeletions: ["OptionDeletion", "PackageId OptionId", "PackageId OptionId Version Task Info"],
	Transports: ["Transport", "PackageId OptionId Position", "PackageId OptionId Position:i Request Task Text Owner Changed Time Status AdtUrl"],
	Usages: ["Usage", "PackageId OptionId Position", "PackageId OptionId Position:i Found:b Program Include Line:i Method Changed ChangedBy AdtUrl"],
	Destinations: ["Destination", "Destination", "Destination Text"],
	RemoteFields: ["RemoteField", "PackageId OptionId Destination Name", "PackageId OptionId Destination Name Position:i Label System InLocal:b "
		+ "InRemote:b SameType:b Changed ChangedBy Error MetaJson ValueJson"]
};

const FIELDS = JSON.parse(fs.readFileSync(path.join(__dirname, "fields.json"), "utf8"));
FIELDS.push({
	PackageId: "$TMP", OptionId: "STRUCT_OPT", Name: "NOT_SUPPORTED", Position: FIELDS.length + 1, Label: "{Not} supported", UiType: "",
	IsEditable: false, CanEdit: false, Error: "The type is not supported on the web NOT_SUPPORTED", HistoryCnt: 1, Changed: "2026-01-01",
	ChangedBy: "DEVELOPER", MetaJson: "", ValueJson: ""
});
// F4 from another table of the option
FIELDS.push({
	PackageId: "$TMP", OptionId: "STRUCT_OPT", Name: "LANG_REF", Position: FIELDS.length + 1, Label: "Language (F4 from T002_TAB)", UiType: "char",
	IsEditable: true, CanEdit: true, Error: "", HistoryCnt: 1, Changed: "2026-01-01", ChangedBy: "DEVELOPER",
	MetaJson: JSON.stringify({ name: "LANG_REF", label: "Language (F4 from T002_TAB)", uiType: "char", length: 2, f4Table: "T002_TAB" }),
	ValueJson: JSON.stringify({ DATA: "EN" })
});

// Long text in a table
FIELDS.push({
	PackageId: "$TMP", OptionId: "STRUCT_OPT", Name: "MEMO_TAB", Position: FIELDS.length + 1, Label: "Commands", UiType: "table",
	IsEditable: true, CanEdit: true, Error: "", HistoryCnt: 1, Changed: "2026-01-01", ChangedBy: "DEVELOPER",
	MetaJson: JSON.stringify({
		name: "MEMO_TAB", label: "Commands", uiType: "table",
		columns: [{ name: "ID", label: "Id", uiType: "char", length: 10 }, { name: "PROMPT", label: "Prompt", uiType: "string" }]
	}),
	ValueJson: JSON.stringify({
		DATA: [
			{ ID: "1", PROMPT: Array.from({ length: 80 }, (v, i) => "Line " + (i + 1)).join("\r\n") },
			{ ID: "2", PROMPT: "" }
		]
	})
});

function copyOption(sPackage, sOption) {
	FIELDS.filter((o) => o.OptionId === "STRUCT_OPT").forEach((o) =>
		FIELDS.push(Object.assign({}, o, { PackageId: sPackage, OptionId: sOption })));
}
copyOption("/ABC/PACK", "WITH_TASK");
copyOption("ZVIEW", "READ_ONLY");
FIELDS.filter((o) => o.PackageId === "ZVIEW").forEach((o) => {
	o.CanEdit = false;
});

const OPTIONS = [
	{ PackageId: "$TMP", OptionId: "STRUCT_OPT", Description: "Demo of ZAQO_TESTER", Caller: "ZAQO_TESTER" },
	{ PackageId: "/ABC/PACK", OptionId: "WITH_TASK", PackageText: "Namespace", Description: "Needs a transport task", NeedsTask: true },
	{ PackageId: "ZVIEW", OptionId: "READ_ONLY", Description: "Without authorization", CanEdit: false, LockedBy: "Other User (OTHER_USER)" },
	// ZCL_AQO_OPTION=>FIND_BADI
	{ PackageId: "$AQO_DEMO", OptionId: "ZIF_AQO_BADI_TEST", Description: "Active implementations", IsBadi: true },
	// For the tree
	{ PackageId: "ZPT_003", OptionId: "DEFAULT", Description: "Time management" },
	{ PackageId: "ZPT_002", OptionId: "MAIN" },
	{ PackageId: "ZPY047", OptionId: "REPORT", Description: "Payroll" }
].map((o) => Object.assign({
	PackageText: "", CreatedDate: "2022-10-19", CreatedBy: "DEVELOPER", CreatedName: "Developer Name", PrevValueCnt: 5, Caller: "", LockedBy: "", IsBadi: false,
	Version: "1", CanEdit: true, CanEditHead: o.CanEdit !== false, NeedsTask: false, SearchValue: "",
	MenuMode: "0", CallProgram: "", CallInclude: "", CallLine: 0, CallBlock: "", CallUrl: ""
}, o));
Object.assign(OPTIONS[0], {
	CallProgram: "ZAQO_TESTER", CallInclude: "ZAQO_TESTER", CallLine: 89, CallBlock: "START-OF-SELECTION",
	CallUrl: "adt://MOCK/sap/bc/adt/programs/programs/zaqo_tester/source/main#start=89,0"
});
// The program was not transported
Object.assign(OPTIONS[1], { CallProgram: "ZNOT_EXISTING", CallInclude: "ZNOT_EXISTING", CallLine: 1 });
FIELDS.forEach((o) => {
	o.Rollname = o.Name === "SUM" ? "BSEG-WRBTR" : o.Rollname || "";
});

// Field catalog of tables (ZCL_AQO_UI5_OPTION->_GET_CATALOG)
function buildCatalog(oMeta, sPath, aResult) {
	const sKind = oMeta.name === "T002_TAB" ? "H" : oMeta.unique ? "O" : "S";
	const aKey = sKind === "H" ? [oMeta.columns[0].name] : (oMeta.columns || []).filter((o) => o.isKey).map((o) => o.name);
	aResult.push({
		PATH: sPath, TABLE_KIND: sKind, UNIQUE: sKind !== "S", KEY_DEFKIND: aKey.length ? "U" : "D", KEY: aKey,
		COLUMNS: (oMeta.columns || []).map((o) => ({
			NAME: o.name, LABEL: o.label, UI_TYPE: o.uiType, ROLLNAME: o.rollname || "", F4_TABLE: o.f4Table || "",
			SYS_TYPE: "", LENGTH: o.length || 0, DECIMALS: o.decimals || 0
		}))
	});
	(oMeta.columns || []).filter((o) => o.uiType === "table").forEach((o) => buildCatalog(o, sPath + "/" + o.name, aResult));
	return aResult;
}
FIELDS.forEach((o) => {
	o.CatalogJson = o.UiType === "table" && o.MetaJson ? JSON.stringify(buildCatalog(JSON.parse(o.MetaJson), o.Name, [])) : "";
});

const HISTORY = {};

// Previous values for the comparison: newest first
function addHistory(sName, ...aChanges) {
	const oField = FIELDS.find((o) => o.OptionId === "STRUCT_OPT" && o.Name === sName);
	let vValue = JSON.parse(oField.ValueJson).DATA;
	HISTORY["$TMP" + "STRUCT_OPT" + sName] = aChanges.map((fnChange) => {
		vValue = fnChange(JSON.parse(JSON.stringify(vValue)));
		return JSON.stringify({ DATA: vValue });
	});
	oField.HistoryCnt = 1 + aChanges.length;
}
addHistory("ALT_LAND_TEXT", (a) => {
	// Compared with the current value: 2 rows added, 1 removed, 1 moved, 3 changed (1 of them in the nested table)
	a.splice(10, 2);
	a.splice(20, 0, { ...a[20], LAND1: "Q1", LANDX50: "Removed country" });
	a.push(a.splice(30, 1)[0]);
	a[40].LANDX50 = "Old " + a[40].LANDX50;
	a[41].LANDX50 += " (old)";
	a[50].EMAILS = [{ ...(a.find((o) => o.EMAILS.length) || { EMAILS: [{}] }).EMAILS[0], EMAIL: "old@test.com" }];
	return a;
}, (a) => a.slice(0, 100));
addHistory("MEMO_TAB", (a) => {
	const aLines = a[0].PROMPT.split("\r\n");
	aLines.splice(5, 1, "Line 6 was another one <b>&amp;</b>", "Removed line");
	aLines.splice(60, 3);
	aLines.push(aLines.splice(20, 1)[0]);
	a[0].PROMPT = aLines.join("\r\n");
	return a;
});
addHistory("SOME_TEXT", () => "First line\nthe second line of the text\n  Third line\nlast", () => "First line\nthe 2nd line of the text\nTHIRD line\nlast");
addHistory("ALLOWED_BUKRS", () => [{ SIGN: "I", OPTION: "BT", LOW: "1000", HIGH: "4000" }, { SIGN: "E", OPTION: "EQ", LOW: "2000", HIGH: "" }]);
addHistory("COMBO", () => "D", () => "M");

// Differences of another system
const REMOTE = {
	EDIT_MASK: () => ({ ValueJson: JSON.stringify({ DATA: "{remote}" }) }),
	SUM: () => ({ ValueJson: JSON.stringify({ DATA: "77.00" }), SameType: false }),
	PACK_BLOCKED: () => ({ SameType: false }),
	ALT_LAND_TEXT: (o) => ({ ValueJson: JSON.stringify({ DATA: JSON.parse(o.ValueJson).DATA.slice(0, 10) }) }),
	LANG_REF: () => ({ InRemote: false, ValueJson: JSON.stringify({ DATA: "" }) })
};

const same = (o, f) => ["PackageId", "OptionId"].every((s) => f[s] === undefined || f[s] === o[s]);

class MockError extends Error {
	constructor(iStatus, aMessages) {
		super(aMessages[0].message);
		this.status = iStatus;
		this.messages = aMessages;
	}
}

const READ = {
	Settings: () => [{ Id: "1", IsDev: true, CanEdit: true, UserName: "DEVELOPER", SysId: "MOCK", Client: "100" }],
	Options: (f) => OPTIONS.filter((o) => same(o, f) && (!f.SearchValue
		|| FIELDS.some((oField) => same(oField, o) && oField.ValueJson.toLowerCase().includes(f.SearchValue.toLowerCase())))),
	Fields: (f) => FIELDS.filter((o) => same(o, f)),
	History: (f) => {
		const oField = FIELDS.find((o) => same(o, f) && o.Name === f.Name);
		const aOld = HISTORY[f.PackageId + f.OptionId + f.Name] || [];
		return [oField.ValueJson].concat(aOld).map((s, i) => ({
			PackageId: f.PackageId, OptionId: f.OptionId, Name: f.Name, Position: i + 1, Changed: "2026-01-0" + (9 - i), ChangedBy: "DEVELOPER",
			IsCurrent: i === 0, Error: "", ValueJson: s
		}));
	},
	Transports: (f) => (f.OptionId !== "STRUCT_OPT" ? [] : [
		{ Request: "MOCK900011", Task: "", Text: "Second {transport}", Owner: "OTHER_USER", Changed: "2026-11-02", Time: "10:11:12", Status: "D" },
		{ Request: "MOCK900001", Task: "MOCK900002", Text: "First transport", Owner: "DEVELOPER", Changed: "2026-01-02", Time: "08:00:00", Status: "R" }
	]).map((o, i) => Object.assign({
		PackageId: f.PackageId, OptionId: f.OptionId, Position: i + 1, AdtUrl: "adt://MOCK/sap/bc/adt/cts/transportrequests/" + o.Request
	}, o)),
	Usages: (f) => (f.OptionId !== "STRUCT_OPT" ? [] : [
		{ Found: true, Program: "ZAQO_TESTER", Include: "ZAQO_TESTER", Line: 89, Method: "", Url: "programs/programs/zaqo_tester/source/main#start=89,0" },
		{ Found: false, Program: "ZCL_AQO_TESTER", Include: "ZCL_AQO_TESTER================CM001", Line: 17, Method: "READ", Url: "oo/classes/zcl_aqo_tester/source/main#start=49,0" },
		{ Found: false, Program: "ZOTHER", Include: "ZOTHER_F01", Line: 5, Method: "" }
	]).map((o, i) => ({
		PackageId: f.PackageId, OptionId: f.OptionId, Position: i + 1, Found: o.Found, Program: o.Program, Include: o.Include, Line: o.Line,
		Method: o.Method, Changed: "2026-10-0" + (i + 1), ChangedBy: "DEVELOPER", AdtUrl: o.Url ? "adt://MOCK/sap/bc/adt/" + o.Url : ""
	})),
	Destinations: () => [
		{ Destination: "QASCLNT500", Text: "Quality {system}" }, { Destination: "PRDCLNT500", Text: "Production" }, { Destination: "no_logon", Text: "Error" }
	],
	RemoteFields: (f) => {
		if (f.Destination !== "QASCLNT500" && f.Destination !== "PRDCLNT500") {
			throw new MockError(400, [{ message: f.Destination + ": no logon data" }]);
		}
		const aFields = FIELDS.filter((o) => same(o, f));
		const aResult = aFields.map((o) => Object.assign({
			Name: o.Name, Label: o.Label, InLocal: true, InRemote: true, SameType: true, Error: o.Error, MetaJson: o.MetaJson, ValueJson: o.ValueJson
		}, REMOTE[o.Name] ? REMOTE[o.Name](o) : {}));
		aResult.push({
			Name: "ONLY_IN_QAS", Label: "Only in {QAS}", InLocal: false, InRemote: true, SameType: false, Error: "",
			MetaJson: JSON.stringify({ name: "ONLY_IN_QAS", label: "Only in {QAS}", uiType: "char", length: 5 }), ValueJson: JSON.stringify({ DATA: "{x}" })
		});
		return aResult.map((o, i) => Object.assign(o, {
			PackageId: f.PackageId, OptionId: f.OptionId, Destination: f.Destination, Position: i + 1, System: f.Destination.slice(0, 3) + "/500",
			Changed: "2025-05-05", ChangedBy: "QAS_USER"
		}));
	},
	TransportTasks: (f) => [
		{ Task: "MOCK900002", Request: "MOCK900001", Text: "Contains {the} option", Owner: "DEVELOPER", IsDefault: true },
		{ Task: "MOCK900004", Request: "MOCK900003", Text: "Other request", Owner: "DEVELOPER", IsDefault: false }
	].map((o) => Object.assign({ PackageId: f.PackageId, OptionId: f.OptionId }, o)),
	ValueHelps: (f) => {
		const aColumns = [{ name: "KEY", label: "Key", length: 4, filter: true }, { name: "TEXT", label: "Text", length: 30, filter: true }];
		return ["Search help A", "Search help B"].map((s, i) => Object.assign({}, f, {
			HelpId: "SH-" + i, Text: s, ReturnColumn: "KEY", ColumnsJson: JSON.stringify(aColumns)
		}));
	},
	ValueHelpRows: (f, iTop) => {
		const aFilter = f.FiltersJson ? JSON.parse(f.FiltersJson).DATA : [];
		const aRows = [];
		for (let i = 1; i <= 500; i++) {
			const oCells = { KEY: String(1000 + i), TEXT: "Value {" + i + "}" };
			if (aFilter.every((o) => oCells[o.NAME].toUpperCase().includes(o.VALUE.toUpperCase()))) {
				aRows.push(oCells);
			}
		}
		return aRows.slice(0, iTop).map((o, i) => Object.assign({}, f, {
			Position: i + 1, Value: o.KEY, CellsJson: JSON.stringify(o), More: aRows.length > iTop
		}));
	}
};

function check(oChange) {
	const oOption = OPTIONS.find((o) => same(o, oChange));
	if (!oOption.CanEdit) {
		throw new MockError(403, [{ message: "No authorization to change options" }]);
	}
	if (oOption.Version !== oChange.Version) {
		throw new MockError(409, [{ message: "The option was changed by another user. Please reload it "
			+ "Last change of a value: Other User (OTHER_USER), 01/09/2026" }]);
	}
	if (oOption.NeedsTask && !/^MOCK/.test(oChange.Task)) {
		throw new MockError(400, [{ message: "Please select a transport task" }]);
	}
	return oOption;
}

function deleteOption(oDeletion) {
	const oOption = check(oDeletion);
	OPTIONS.splice(OPTIONS.indexOf(oOption), 1);
	for (let i = FIELDS.length - 1; i >= 0; i--) {
		if (same(FIELDS[i], oDeletion)) {
			FIELDS.splice(i, 1);
		}
	}
	return Object.assign({}, oDeletion, { Info: "Deleted! " + (oDeletion.Task || "") });
}

function save(oChange) {
	const oOption = check(oChange);
	const aValues = JSON.parse(oChange.FieldsJson).DATA;
	const aSettings = oChange.SettingsJson ? JSON.parse(oChange.SettingsJson).DATA : [];
	// Drag & drop: all names in the new order
	const aOrder = oChange.SettingsJson ? JSON.parse(oChange.SettingsJson).ORDER || [] : [];
	const aMessages = [];
	aSettings.forEach((o) => {
		if (!o.DELETED && !o.LABEL.trim()) {
			aMessages.push({ message: o.NAME + ": Enter a description of the field", target: o.NAME });
		}
		(o.CATALOG ? JSON.parse(o.CATALOG) : []).forEach((oTable) => {
			if (oTable.KEY_DEFKIND === "U" && !oTable.KEY.length) {
				aMessages.push({ message: oTable.PATH + ": Enter key fields", target: o.NAME });
			}
			oTable.COLUMNS.filter((c) => !c.LABEL.trim()).forEach((c) => aMessages.push({
				message: oTable.PATH + "/" + c.NAME + ": Enter a description of the field", target: o.NAME
			}));
		});
	});
	if (oChange.PrevValueCnt > 20) {
		aMessages.push({ message: "Too many previous values", target: "PrevValueCnt" });
	}
	aValues.forEach((oValue) => {
		const vValue = JSON.parse(oValue.VALUE).DATA;
		if (oValue.NAME === "SUM" && vValue.charAt(0) === "-") {
			aMessages.push({ message: "SUM: \"SUM\" is less than zero", target: "SUM" });
		}
		if (oValue.NAME === "ALT_LAND_TEXT") {
			const oKeys = new Set();
			vValue.forEach((oRow, i) => {
				if (oKeys.has(oRow.LAND1)) {
					aMessages.push({ message: "ALT_LAND_TEXT[" + (i + 1) + "]: Duplicate key", target: "ALT_LAND_TEXT[" + (i + 1) + "]" });
				}
				oKeys.add(oRow.LAND1);
				if (oRow.LAND1 === "???") {
					aMessages.push({ message: "Wrong country", target: "ALT_LAND_TEXT[" + (i + 1) + "]/LAND1" });
				}
			});
		}
	});
	if (aMessages.length) {
		throw new MockError(400, aMessages);
	}

	aValues.forEach((oValue) => {
		const oField = FIELDS.find((o) => same(o, oChange) && o.Name === oValue.NAME);
		const sKey = oChange.PackageId + oChange.OptionId + oValue.NAME;
		HISTORY[sKey] = [oField.ValueJson].concat(HISTORY[sKey] || []);
		oField.ValueJson = oValue.VALUE;
		oField.HistoryCnt++;
	});
	aSettings.forEach((o) => {
		const iField = FIELDS.findIndex((oField) => same(oField, oChange) && oField.Name === o.NAME);
		if (o.DELETED) {
			FIELDS.splice(iField, 1);
		} else {
			Object.assign(FIELDS[iField], { Label: o.LABEL, Rollname: o.ROLLNAME.toUpperCase(), IsEditable: o.IS_EDITABLE === "X" });
			if (o.CATALOG) {
				FIELDS[iField].CatalogJson = o.CATALOG;
			}
		}
	});
	if (aOrder.length) {
		const aOwn = FIELDS.filter((o) => same(o, oChange)).sort((a, b) => a.Position - b.Position);
		aOrder.map((s) => aOwn.find((o) => o.Name === s)).filter(Boolean)
			.concat(aOwn.filter((o) => !aOrder.includes(o.Name)))
			.forEach((o, i) => {
				o.Position = i + 1;
			});
	}
	oOption.MenuMode = oChange.MenuMode || oOption.MenuMode;
	oOption.Description = oChange.Description;
	oOption.PrevValueCnt = oChange.PrevValueCnt;
	oOption.Version = String(parseInt(oOption.Version, 10) + 1);
	return Object.assign({}, oChange, { Version: oOption.Version, MenuMode: oOption.MenuMode, FieldsJson: "", SettingsJson: "", Info: "Saved! " + (oChange.Task || "") });
}

// ---------------------------------------------------------------------- OData

function getMetadata() {
	const aTypes = Object.keys(SETS).map((sSet) => {
		const [sType, sKeys, sProps] = SETS[sSet];
		const sRefs = sKeys.split(" ").map((s) => `<PropertyRef Name="${s}"/>`).join("");
		const sProperties = sProps.split(" ").map((s) => {
			const [sName, sEdm] = s.split(":");
			const mEdm = { b: "Edm.Boolean", i: "Edm.Int32" };
			return `<Property Name="${sName}" Type="${mEdm[sEdm] || "Edm.String"}" Nullable="${!sKeys.split(" ").includes(sName)}"/>`;
		}).join("");
		return `<EntityType Name="${sType}"><Key>${sRefs}</Key>${sProperties}</EntityType>`;
	}).join("");
	const aSets = Object.keys(SETS).map((s) => `<EntitySet Name="${s}" EntityType="ZAQO_UI5_SRV.${SETS[s][0]}"/>`).join("");
	return `<?xml version="1.0" encoding="utf-8"?><edmx:Edmx Version="1.0" xmlns:edmx="http://schemas.microsoft.com/ado/2007/06/edmx">`
		+ `<edmx:DataServices m:DataServiceVersion="2.0" xmlns:m="http://schemas.microsoft.com/ado/2007/08/dataservices/metadata">`
		+ `<Schema Namespace="ZAQO_UI5_SRV" xmlns="http://schemas.microsoft.com/ado/2008/09/edm">${aTypes}`
		+ `<EntityContainer Name="ZAQO_UI5_SRV_Entities" m:IsDefaultEntityContainer="true">${aSets}</EntityContainer>`
		+ `</Schema></edmx:DataServices></edmx:Edmx>`;
}

function parseFilter(sFilter) {
	const mResult = {};
	const oRegExp = /(\w+) eq '((?:[^']|'')*)'/g;
	let aMatch;
	while ((aMatch = oRegExp.exec(sFilter || "")) !== null) {
		mResult[aMatch[1]] = aMatch[2].replace(/''/g, "'");
	}
	return mResult;
}

function withMeta(sSet, o) {
	const sKeys = SETS[sSet][1].split(" ").map((s) => `${s}='${encodeURIComponent(o[s])}'`).join(",");
	return Object.assign({ __metadata: { uri: `${SERVICE}${sSet}(${sKeys})`, type: "ZAQO_UI5_SRV." + SETS[sSet][0] } }, o);
}

function sendJson(oResponse, iStatus, oData) {
	oResponse.writeHead(iStatus, { "Content-Type": "application/json;charset=utf-8", "x-csrf-token": TOKEN, DataServiceVersion: "2.0" });
	oResponse.end(JSON.stringify(oData));
}

function sendError(oResponse, oError) {
	const aMessages = oError.messages || [{ message: oError.message }];
	sendJson(oResponse, oError.status || 500, {
		error: {
			code: "ZAQO/000",
			message: { lang: "en", value: aMessages[0].message },
			innererror: {
				errordetails: aMessages.map((o) => ({ code: "", message: o.message, propertyref: "", severity: "error", target: o.target || "" }))
					.concat({ code: "/IWBEP/CX_MGW_BUSI_EXCEPTION", message: "Common text", severity: "error", target: "" })
			}
		}
	});
}

function handleOData(oRequest, oResponse, oUrl, sBody) {
	const sSet = oUrl.pathname.slice(SERVICE.length);
	if (sSet === "$metadata") {
		oResponse.writeHead(200, { "Content-Type": "application/xml", "x-csrf-token": TOKEN, DataServiceVersion: "2.0" });
		oResponse.end(getMetadata());
		return;
	}
	if (sSet === "") {
		sendJson(oResponse, 200, { d: { EntitySets: Object.keys(SETS) } });
		return;
	}
	try {
		if (oRequest.method === "POST") {
			if (oRequest.headers["x-csrf-token"] !== TOKEN) {
				oResponse.writeHead(403, { "x-csrf-token": "Required" });
				oResponse.end("CSRF token validation failed");
				return;
			}
			sendJson(oResponse, 201, { d: withMeta(sSet, (sSet === "OptionDeletions" ? deleteOption : save)(JSON.parse(sBody))) });
			return;
		}
		const iTop = parseInt(oUrl.searchParams.get("$top"), 10) || 500;
		const aRows = READ[sSet](parseFilter(oUrl.searchParams.get("$filter")), iTop);
		sendJson(oResponse, 200, { d: { results: aRows.map((o) => withMeta(sSet, o)) } });
	} catch (e) {
		sendError(oResponse, e);
	}
}

// ---------------------------------------------------------------------- server

http.createServer((oRequest, oResponse) => {
	const oUrl = new URL(oRequest.url, "http://localhost");
	const aChunks = [];
	oRequest.on("data", (o) => aChunks.push(o));
	oRequest.on("end", () => {
		if (oUrl.pathname.startsWith(SERVICE)) {
			handleOData(oRequest, oResponse, oUrl, Buffer.concat(aChunks).toString("utf8"));
			return;
		}
		const iResources = oUrl.pathname.indexOf("/resources/");
		if (iResources >= 0) {
			oResponse.writeHead(302, { Location: UI5 + oUrl.pathname.slice(iResources + 1) + oUrl.search });
			oResponse.end();
			return;
		}
		const sFile = path.join(WEBAPP, oUrl.pathname === "/" ? "index.html" : decodeURIComponent(oUrl.pathname));
		if (!sFile.startsWith(WEBAPP) || !fs.existsSync(sFile) || fs.statSync(sFile).isDirectory()) {
			oResponse.writeHead(404);
			oResponse.end("Not found");
			return;
		}
		oResponse.writeHead(200, { "Content-Type": MIME[path.extname(sFile)] || "application/octet-stream", "Cache-Control": "no-store" });
		fs.createReadStream(sFile).pipe(oResponse);
	});
}).listen(PORT, "127.0.0.1", () => console.log("http://localhost:" + PORT + "/index.html"));
