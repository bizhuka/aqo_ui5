/** Previous values of a field: comparison of 2 versions + restore */
sap.ui.define([
	"sap/base/security/encodeXML",
	"sap/m/Button",
	"sap/m/CheckBox",
	"sap/m/Column",
	"sap/m/ColumnListItem",
	"sap/m/Dialog",
	"sap/m/FormattedText",
	"sap/m/ObjectIdentifier",
	"sap/m/ObjectStatus",
	"sap/m/OverflowToolbar",
	"sap/m/OverflowToolbarLayoutData",
	"sap/m/ResponsivePopover",
	"sap/m/Select",
	"sap/m/Table",
	"sap/m/Text",
	"sap/m/Title",
	"sap/m/ToggleButton",
	"sap/m/Toolbar",
	"sap/m/ToolbarSeparator",
	"sap/m/ToolbarSpacer",
	"sap/m/VBox",
	"sap/ui/Device",
	"sap/ui/base/ManagedObject",
	"sap/ui/core/Item",
	"zaqo/ui5/control/DiffView",
	"zaqo/ui5/model/Dates",
	"zaqo/ui5/model/Diff",
	"zaqo/ui5/model/ValueCodec"
], function (encodeXML, Button, CheckBox, Column, ColumnListItem, Dialog, FormattedText, ObjectIdentifier, ObjectStatus, OverflowToolbar,
	OverflowToolbarLayoutData, ResponsivePopover, Select, Table, Text, Title, ToggleButton, Toolbar, ToolbarSeparator, ToolbarSpacer, VBox,
	Device, ManagedObject, Item, DiffView, Dates, Diff, ValueCodec) {
	"use strict";

	const SETTINGS_KEY = "zaqo.ui5.diff";
	const SIMPLE_LENGTH = 80;
	const fnEscape = (s) => ManagedObject.escapeSettingsValue(s);

	function readSettings() {
		const mDefault = { onlyDiff: false, ignoreCase: false, ignoreSpaces: false, moves: true };
		try {
			return Object.assign(mDefault, JSON.parse(window.localStorage.getItem(SETTINGS_KEY)));
		} catch (e) {
			return mDefault;
		}
	}

	function writeSettings(mSettings) {
		try {
			window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(mSettings));
		} catch (e) {
			// Private mode of the browser
		}
	}

	/** Saved versions + the value on the screen, newest first */
	function getVersions(aHistory, oField, t) {
		const aVersions = aHistory.map((o) => {
			const oVersion = {
				position: o.Position,
				date: Dates.format(o.Changed),
				user: o.ChangedBy,
				isCurrent: o.IsCurrent === true,
				error: o.Error || "",
				value: null
			};
			if (!oVersion.error) {
				oVersion.value = ValueCodec.parse(o.ValueJson);
			}
			const sState = oVersion.error ? t("historyError") : (oVersion.isCurrent ? t("historyCurrent") : "");
			oVersion.text = ["#" + o.Position, oVersion.date, oVersion.user, sState].filter((s) => s).join(" · ");
			return oVersion;
		});
		if (oField.dirty) {
			aVersions.unshift({
				position: 0, date: "", user: "", isCurrent: false, isScreen: true, error: "",
				value: ValueCodec.clone(oField.value), text: t("historyScreen")
			});
		}
		return aVersions;
	}

	/** Simple values are readable in a list */
	function isSimple(aVersions, oMeta) {
		return !ValueCodec.isNested(oMeta) && aVersions.every((o) =>
			o.error || (String(o.value).length <= SIMPLE_LENGTH && !/[\r\n]/.test(String(o.value))));
	}

	/**
	 * @param {object} mParam { service, key, field, getText, owner }
	 * @returns {Promise<{value: any}|null>} value to restore
	 */
	function open(mParam) {
		const t = mParam.getText;
		return mParam.service.getHistory(mParam.key, mParam.field.name).then((aHistory) => openVersions(Object.assign({
			versions: getVersions(aHistory, mParam.field, t),
			title: t("historyTitle", [mParam.field.label])
		}, mParam)));
	}

	/**
	 * @param {object} mParam { versions, field, title, getText, owner }
	 * @param {boolean} [mParam.comparison] no list for simple values
	 * @param {string} [mParam.restoreText]
	 * @returns {Promise<{value: any}|null>} value to restore
	 */
	function openVersions(mParam) {
		return new Promise((resolve) => {
			const t = mParam.getText;
			const aVersions = mParam.versions;
			const bDiff = mParam.comparison || (aVersions.some((o) => !o.error) && !isSimple(aVersions, mParam.field.meta));
			let vResult = null;
			let oSelected = null;

			const oRestore = new Button({
				text: mParam.restoreText || t(bDiff ? "restoreLeft" : "restore"), type: "Emphasized", enabled: false, visible: mParam.field.canEdit,
				layoutData: new OverflowToolbarLayoutData({ priority: "NeverOverflow" }),
				press: () => {
					vResult = { value: ValueCodec.clone(oSelected.value) };
					oDialog.close();
				}
			});
			const oParts = (bDiff ? createDiff : createList)({
				versions: aVersions,
				field: mParam.field,
				getText: t,
				// Version to restore
				setSelected: (oVersion) => {
					oSelected = oVersion;
					oRestore.setEnabled(!!oVersion && !oVersion.error && !oVersion.isScreen
						&& JSON.stringify(oVersion.value) !== JSON.stringify(mParam.field.value));
				}
			});
			const oDialog = new Dialog({
				title: fnEscape(mParam.title),
				contentWidth: bDiff ? "96%" : "48rem",
				contentHeight: bDiff ? "90%" : "24rem",
				resizable: true,
				draggable: true,
				stretch: Device.system.phone,
				verticalScrolling: !bDiff,
				horizontalScrolling: !bDiff,
				content: oParts.content,
				footer: new OverflowToolbar({
					content: oParts.status.concat([
						new ToolbarSpacer(),
						oRestore,
						new Button({
							text: t("close"), press: () => oDialog.close(),
							layoutData: new OverflowToolbarLayoutData({ priority: "NeverOverflow" })
						})
					])
				}),
				initialFocus: oParts.focus,
				afterOpen: oParts.afterOpen,
				afterClose: () => {
					oParts.destroy();
					oDialog.destroy();
					resolve(vResult);
				}
			}).addStyleClass(bDiff ? "zaqoHistoryDiff" : "zaqoHistoryList");
			mParam.owner.addDependent(oDialog);
			oDialog.attachBrowserEvent("keydown", oParts.onKey);
			oParts.start();
			oDialog.open();
		});
	}

	// ------------------------------------------------------------------ list of simple values

	function createList(mParam) {
		const t = mParam.getText;
		const oMeta = mParam.field.meta;
		const fnText = (o) => {
			const sText = oMeta.uiType === "boolean" ? t(o.value ? "yes" : "no") : Diff.cellText(o.value, oMeta);
			return sText === "" ? t("valueEmpty") : sText;
		};
		const fnHtml = (aParts, sClass) => aParts.map((o) =>
			(o.diff ? '<span class="' + sClass + '">' + encodeXML(o.text) + "</span>" : encodeXML(o.text))).join("");

		const aItems = mParam.versions.map((o, i) => {
			const oOlder = mParam.versions.slice(i + 1).find((v) => !v.error);
			let sNew = encodeXML(o.error);
			let sOld = "";
			if (!o.error) {
				const sText = fnText(o);
				const sOlder = oOlder ? fnText(oOlder) : sText;
				const oChars = Diff.compareChars(sOlder, sText);
				sNew = fnHtml(oChars.new, "zaqoDiffIns");
				sOld = sText === sOlder ? "" : fnHtml(oChars.old, "zaqoDiffDel");
			}
			return new ColumnListItem({
				vAlign: "Middle",
				cells: [
					new ObjectIdentifier({
						title: fnEscape(o.isScreen ? o.text : "#" + o.position),
						text: o.isCurrent ? t("historyCurrent") : ""
					}),
					new VBox({
						items: [
							new Text({ text: fnEscape(o.date), visible: !!o.date }),
							new Text({ text: fnEscape(o.user), visible: !!o.user })
						]
					}),
					new FormattedText({ htmlText: fnEscape(sNew) }),
					new FormattedText({ htmlText: fnEscape(sOld) })
				]
			});
		});
		const oTable = new Table({
			mode: "SingleSelectLeft",
			columns: [
				new Column({ width: "9rem", header: new Text({ text: t("version") }) }),
				new Column({ width: "9rem", header: new Text({ text: t("changed") }), minScreenWidth: "Phone", demandPopin: true }),
				new Column({ header: new Text({ text: t("value") }) }),
				new Column({ header: new Text({ text: t("valueBefore") }), minScreenWidth: "Phone", demandPopin: true })
			],
			items: aItems,
			selectionChange: () => mParam.setSelected(mParam.versions[oTable.indexOfItem(oTable.getSelectedItem())])
		});
		return {
			content: [oTable],
			status: [new Text({ text: t("historyCount", [mParam.versions.length]) })],
			focus: oTable,
			afterOpen: () => {},
			onKey: () => {},
			start: () => {},
			destroy: () => {}
		};
	}

	// ------------------------------------------------------------------ comparison

	function createDiff(mParam) {
		const t = mParam.getText;
		const aVersions = mParam.versions;
		const mSettings = readSettings();
		// Opened nested values: { label, old, new, meta, position }
		const aStack = [];

		const fnSelect = (sTooltip) => new Select({
			width: "100%",
			tooltip: sTooltip,
			items: aVersions.map((o, i) => new Item({ key: String(i), text: fnEscape(o.text), enabled: !o.error })),
			change: () => fnVersions(),
			layoutData: new OverflowToolbarLayoutData({ shrinkable: true, minWidth: "8rem", priority: "NeverOverflow" })
		});
		const oOld = fnSelect(t("versionOld"));
		const oNew = fnSelect(t("versionNew"));
		const oSwap = new Button({
			icon: "sap-icon://journey-change", type: "Transparent", tooltip: t("diffSwap"),
			press: () => {
				const sKey = oOld.getSelectedKey();
				oOld.setSelectedKey(oNew.getSelectedKey());
				oNew.setSelectedKey(sKey);
				fnVersions();
			}
		});

		const fnNav = (sWhere, sIcon, sText) => new Button({
			icon: "sap-icon://" + sIcon, type: "Transparent", tooltip: sText, press: () => oView.go(sWhere),
			layoutData: new OverflowToolbarLayoutData({ priority: sWhere === "first" || sWhere === "last" ? "Low" : "NeverOverflow" })
		});
		const aNav = [
			fnNav("first", "collapse-group", t("diffFirst") + " (Ctrl+Alt+PgUp)"), fnNav("prev", "navigation-up-arrow", t("diffPrev") + " (Alt+PgUp)"),
			fnNav("next", "navigation-down-arrow", t("diffNext") + " (Alt+PgDn)"), fnNav("last", "expand-group", t("diffLast") + " (Ctrl+Alt+PgDn)")
		];
		const oPosition = new Text({ wrapping: false }).addStyleClass("zaqoDiffPosition");
		const oOnlyDiff = new ToggleButton({
			icon: "sap-icon://filter", text: t("diffOnly"), pressed: mSettings.onlyDiff,
			press: () => fnSetting("onlyDiff", oOnlyDiff.getPressed())
		});

		const fnCheck = (sName, sText) => new CheckBox({
			text: sText, selected: mSettings[sName], select: (oEvent) => fnSetting(sName, oEvent.getParameter("selected"))
		});
		const oPopover = new ResponsivePopover({
			title: t("diffSettings"),
			placement: "Bottom",
			contentWidth: "16rem",
			content: [new VBox({
				items: [
					fnCheck("ignoreSpaces", t("diffIgnoreSpaces")), fnCheck("ignoreCase", t("diffIgnoreCase")), fnCheck("moves", t("diffMoves"))
				]
			}).addStyleClass("sapUiTinyMargin")]
		});
		const oSettings = new Button({
			icon: "sap-icon://action-settings", type: "Transparent", tooltip: t("diffSettings"), press: () => oPopover.openBy(oSettings)
		});

		const oPath = new Title({ level: "H3", titleStyle: "H6", wrapping: false });
		const oPathBar = new Toolbar({
			visible: false,
			content: [
				new Button({
					icon: "sap-icon://nav-back", type: "Transparent", tooltip: t("back"),
					press: () => {
						const iPosition = aStack.pop().position;
						fnCompare();
						oView.setPosition(iPosition);
					}
				}),
				oPath
			]
		});

		const oView = new DiffView({
			drill: (oEvent) => fnDrill(oEvent.getParameter("row"), oEvent.getParameter("column")),
			position: (oEvent) => {
				const iTotal = oEvent.getParameter("total");
				oPosition.setText(t("diffPosition", [oEvent.getParameter("current"), iTotal]));
				aNav.forEach((o) => o.setEnabled(iTotal > 0));
			}
		});

		const mSign = { changed: "≠", added: "+", removed: "−", moved: "↕", equal: "=" };
		const mState = { changed: "Warning", added: "Success", removed: "Error", moved: "Information", equal: "None" };
		const mStatus = {};
		Object.keys(mState).forEach((s) => {
			mStatus[s] = new ObjectStatus({ state: mState[s] });
		});

		function fnSetting(sName, vValue) {
			mSettings[sName] = vValue;
			writeSettings(mSettings);
			fnCompare(true);
		}

		const fnVersion = (oSelect) => aVersions[parseInt(oSelect.getSelectedKey(), 10)];

		const fnTop = () => aStack[aStack.length - 1] || {
			old: fnVersion(oOld).value, new: fnVersion(oNew).value, meta: mParam.field.meta
		};

		function fnVersions() {
			aStack.length = 0;
			mParam.setSelected(fnVersion(oOld));
			fnCompare();
			oView.go("first");
		}

		function fnCompare(bKeep) {
			const oTop = fnTop();
			const mCompare = { ignoreCase: mSettings.ignoreCase, ignoreSpaces: mSettings.ignoreSpaces, moves: mSettings.moves };
			const oResult = Diff.compareValues(oTop.old, oTop.new, oTop.meta, mCompare);
			oView.setResult(oResult, {
				onlyDiff: mSettings.onlyDiff,
				keep: bKeep === true,
				compare: mCompare,
				oldTitle: fnVersion(oOld).text,
				newTitle: fnVersion(oNew).text,
				rowCount: (n) => t("rowCount", [n]),
				gapText: (n) => t("diffGap", [n])
			});
			Object.keys(mStatus).forEach((sName) => {
				const iCount = oResult.count[sName];
				mStatus[sName].setText(mSign[sName] + " " + t("diff_" + sName, [iCount]));
				mStatus[sName].setVisible(iCount > 0 || (sName === "equal" && oResult.total === 0));
			});
			if (!oResult.total) {
				mStatus.equal.setText(t("diffNone"));
			}
			oPathBar.setVisible(aStack.length > 0);
			oPath.setText([mParam.field.name].concat(aStack.map((o) => o.label)).join(" / "));
		}

		/** Opens a nested table, range or a long text of the row */
		function fnDrill(oRow, iColumn) {
			const oTop = fnTop();
			const oMeta = oTop.meta.columns[iColumn];
			const fnValue = (aRows, i) => {
				const vValue = i < 0 ? undefined : aRows[i][oMeta.name];
				return vValue === undefined ? ValueCodec.initialValue(oMeta) : vValue;
			};
			// Also for "Back"
			const iPosition = oView.getPosition();
			const aNumbers = [oRow.old, oRow.new].filter((i) => i >= 0).map((i) => "#" + (i + 1));
			aStack.push({
				label: (aNumbers[0] === aNumbers[1] ? aNumbers[0] : aNumbers.join(" → ")) + " / " + oMeta.label,
				old: fnValue(oTop.old, oRow.old),
				new: fnValue(oTop.new, oRow.new),
				meta: oMeta,
				position: iPosition
			});
			fnCompare();
			oView.go("first");
		}

		return {
			content: [
				new OverflowToolbar({
					content: [
						oOld, oSwap, oNew, new ToolbarSeparator(),
						aNav[0], aNav[1], oPosition, aNav[2], aNav[3], new ToolbarSeparator(), oOnlyDiff, oSettings
					]
				}).addStyleClass("zaqoDiffBar"),
				oPathBar,
				oView
			],
			status: Object.keys(mStatus).map((s) => mStatus[s]),
			focus: aNav[2],
			// The size of the view is known
			afterOpen: () => oView.go("first"),
			onKey: (oEvent) => {
				if (oEvent.altKey && (oEvent.key === "PageUp" || oEvent.key === "PageDown")) {
					const bDown = oEvent.key === "PageDown";
					oView.go(oEvent.ctrlKey ? (bDown ? "last" : "first") : (bDown ? "next" : "prev"));
					oEvent.preventDefault();
				}
			},
			start: () => {
				// The newest version with the previous one
				const aValid = aVersions.map((o, i) => i).filter((i) => !aVersions[i].error);
				oNew.setSelectedKey(String(aValid[0]));
				oOld.setSelectedKey(String(aValid.length > 1 ? aValid[1] : aValid[0]));
				fnVersions();
			},
			destroy: () => oPopover.destroy()
		};
	}

	return { open: open, openVersions: openVersions };
});
