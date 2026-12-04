/** Field catalog of a table: table kind, key, columns (as "Field catalog" in SAP GUI) */
sap.ui.define([
	"sap/m/Breadcrumbs",
	"sap/m/Button",
	"sap/m/CheckBox",
	"sap/m/Column",
	"sap/m/ColumnListItem",
	"sap/m/Dialog",
	"sap/m/Input",
	"sap/m/Label",
	"sap/m/Link",
	"sap/m/MessageStrip",
	"sap/m/MultiComboBox",
	"sap/m/Select",
	"sap/m/Table",
	"sap/m/Text",
	"sap/m/VBox",
	"sap/ui/Device",
	"sap/ui/core/Item",
	"sap/ui/layout/form/SimpleForm",
	"sap/ui/model/json/JSONModel",
	"zaqo/ui5/model/Catalog",
	"zaqo/ui5/model/FieldTypes"
], function (Breadcrumbs, Button, CheckBox, Column, ColumnListItem, Dialog, Input, Label, Link, MessageStrip, MultiComboBox, Select, Table,
	Text, VBox, Device, Item, SimpleForm, JSONModel, Catalog, FieldTypes) {
	"use strict";

	/**
	 * @param {object} mParam { field, fields, editable, getText, owner }
	 * @returns {Promise<object[]|null>} the new catalog, null = cancel
	 */
	function open(mParam) {
		const t = mParam.getText;
		const aCatalog = Catalog.normalize(JSON.parse(JSON.stringify(mParam.field.tech.catalog)));
		const sOriginal = JSON.stringify(aCatalog);
		const bEditable = mParam.editable === true;
		const oModel = new JSONModel({
			editable: bEditable,
			path: "",
			table: null,
			kind: "S",
			defKind: "D",
			keys: [],
			keyItems: [],
			f4: [{ key: "", text: "" }].concat(Catalog.getF4Tables(mParam.fields, mParam.field.name).map((s) => ({ key: s, text: s }))),
			keyError: ""
		});
		let oTable = null;

		function show(sPath) {
			oTable = aCatalog.find((o) => o.PATH === sPath);
			oModel.setProperty("/path", sPath);
			oModel.setProperty("/table", oTable);
			oModel.setProperty("/keyItems", oTable.COLUMNS.filter(Catalog.canBeKey).map((o) => ({ key: o.NAME, text: o.NAME + " " + o.LABEL })));
			refresh();
			// New rows: the controls depend on the type of the column
			oColumns.unbindItems();
			oColumns.destroyItems();
			oColumns.bindItems({ path: "d>/table/COLUMNS", templateShareable: false, factory: createColumn });

			const aParts = sPath.split("/");
			oCrumbs.destroyLinks();
			aParts.slice(0, -1).forEach((s, i) => {
				const sTarget = aParts.slice(0, i + 1).join("/");
				oCrumbs.addLink(new Link({ text: s, press: () => show(sTarget) }));
			});
			oCrumbs.setCurrentLocationText(aParts[aParts.length - 1]);
		}

		/** Table properties -> controls */
		function refresh() {
			oModel.setProperty("/kind", oTable.TABLE_KIND);
			oModel.setProperty("/defKind", oTable.KEY_DEFKIND);
			oModel.setProperty("/keys", oTable.KEY.slice());
			oModel.setProperty("/unique", oTable.UNIQUE === true);
			oModel.setProperty("/keyError", Catalog.getKeyError(oTable) ? t("keyFieldsMissing") : "");
			oOk.setEnabled(bEditable && aCatalog.every((o) => !Catalog.getKeyError(o)));
		}

		function getColumnText(oColumn) {
			const sPath = oModel.getProperty("/path") + "/" + oColumn.NAME;
			const oNested = aCatalog.find((o) => o.PATH === sPath);
			return FieldTypes.getText({
				meta: { uiType: oColumn.UI_TYPE, length: oColumn.LENGTH, decimals: oColumn.DECIMALS, columns: oNested ? oNested.COLUMNS : [] }
			}, t);
		}

		const oCrumbs = new Breadcrumbs({ separatorStyle: "GreaterThan" }).addStyleClass("sapUiSmallMarginBeginEnd sapUiSmallMarginTop");
		const fnEnabled = "{= ${d>/editable} }";

		const oKind = new Select({
			selectedKey: "{d>/kind}", enabled: fnEnabled, width: "14rem",
			items: ["S", "O", "H"].map((s) => new Item({ key: s, text: t("tableKind_" + s) })),
			change: (oEvent) => {
				Catalog.setKind(oTable, oEvent.getParameter("selectedItem").getKey());
				refresh();
			}
		});
		const oUnique = new CheckBox({
			selected: "{d>/unique}", text: t("unique"), enabled: "{= ${d>/editable} && ${d>/kind} === 'O' }",
			select: (oEvent) => {
				oTable.UNIQUE = oEvent.getParameter("selected");
				refresh();
			}
		});
		const oDefKind = new Select({
			selectedKey: "{d>/defKind}", enabled: fnEnabled, width: "14rem",
			items: ["D", "U", "E"].map((s) => new Item({
				key: s, text: t("keyDefKind_" + s), enabled: s !== "E" ? true : "{= ${d>/kind} === 'S' }"
			})),
			change: (oEvent) => {
				Catalog.setDefKind(oTable, oEvent.getParameter("selectedItem").getKey());
				refresh();
			}
		});
		const oKeys = new MultiComboBox({
			selectedKeys: "{d>/keys}", enabled: "{= ${d>/editable} && ${d>/defKind} === 'U' }", width: "100%",
			valueState: "{= ${d>/keyError} ? 'Error' : 'None' }", valueStateText: "{d>/keyError}",
			items: { path: "d>/keyItems", template: new Item({ key: "{d>key}", text: "{d>text}" }), templateShareable: false },
			// The order of the key = the order of the selection
			selectionChange: (oEvent) => {
				const sKey = oEvent.getParameter("changedItem").getKey();
				oTable.KEY = oTable.KEY.filter((s) => s !== sKey);
				if (oEvent.getParameter("selected")) {
					oTable.KEY.push(sKey);
				}
				refresh();
			}
		});

		const oProps = new SimpleForm({
			editable: true, layout: "ResponsiveGridLayout", labelSpanL: 3, labelSpanM: 4, labelSpanS: 12, columnsL: 1, columnsM: 1,
			singleContainerFullSize: true,
			content: [
				new Label({ text: t("tableKind"), labelFor: oKind }), oKind, oUnique,
				new Label({ text: t("keyDefKind"), labelFor: oDefKind }), oDefKind,
				new Label({ text: t("keyFields"), labelFor: oKeys }), oKeys
			]
		});

		const oColumns = new Table({
			sticky: ["ColumnHeaders"],
			columns: [
				new Column({ width: "30%", header: new Text({ text: t("techName") }) }),
				new Column({ header: new Text({ text: t("description") }) }),
				new Column({ header: new Text({ text: t("techRollname") }), minScreenWidth: "Tablet", demandPopin: true, popinDisplay: "Inline" }),
				new Column({ width: "12rem", header: new Text({ text: t("f4Table") }), minScreenWidth: "Tablet", demandPopin: true, popinDisplay: "Inline" })
			]
		});

		function createColumn(sId, oContext) {
			const oColumn = oContext.getObject();
			const bTable = oColumn.UI_TYPE === "table";
			return new ColumnListItem({
				vAlign: "Middle",
				cells: [
					new VBox({
						items: [
							new Text({ text: "{d>NAME}" }),
							new Text({ text: getColumnText(oColumn) }).addStyleClass("zaqoItemDetail")
						]
					}),
					new Input({ value: "{d>LABEL}", editable: fnEnabled, tooltip: t("description") }),
					bTable ? new Button({
						icon: "sap-icon://table-view", text: t("catalog"), type: "Transparent",
						tooltip: t("catalog"),
						press: () => show(oModel.getProperty("/path") + "/" + oColumn.NAME)
					}).addStyleClass("zaqoCatalogOpen") : new Input({
						value: "{d>ROLLNAME}", editable: fnEnabled, tooltip: t("techRollnameHint")
					}),
					new Select({
						selectedKey: "{d>F4_TABLE}", enabled: fnEnabled, width: "100%", visible: !bTable && oColumn.UI_TYPE !== "range",
						forceSelection: false,
						items: { path: "d>/f4", template: new Item({ key: "{d>key}", text: "{d>text}" }), templateShareable: false }
					})
				]
			});
		}

		const oOk = new Button({
			text: t("ok"), type: "Emphasized", visible: bEditable,
			press: () => {
				oDialog.close();
				fnResolve(JSON.stringify(aCatalog) === sOriginal ? null : aCatalog);
			}
		});
		let fnResolve = null;

		const oDialog = new Dialog({
			title: t("catalogTitle", [mParam.field.label + " (" + mParam.field.name + ")"]),
			contentWidth: "60rem",
			contentHeight: "40rem",
			resizable: true,
			draggable: true,
			stretch: Device.system.phone,
			content: [
				new MessageStrip({ text: t("catalogHint"), showIcon: true, type: "Information" }).addStyleClass("sapUiSmallMarginBeginEnd sapUiSmallMarginTop"),
				oCrumbs,
				oProps,
				oColumns
			],
			buttons: [oOk, new Button({ text: t(bEditable ? "cancel" : "close"), press: () => oDialog.close() })],
			afterClose: () => {
				oDialog.destroy();
				fnResolve(null);
			}
		}).addStyleClass("zaqoCatalog");
		oDialog.setModel(oModel, "d");
		mParam.owner.addDependent(oDialog);

		return new Promise((resolve) => {
			// The first call wins
			fnResolve = (v) => {
				fnResolve = () => undefined;
				resolve(v);
			};
			show(aCatalog[0].PATH);
			oDialog.open();
		});
	}

	return { open: open };
});
