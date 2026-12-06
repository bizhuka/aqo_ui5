# AQO UI5 - web editor for ABAP Quick Options

Optional add-on for [AQO](https://github.com/bizhuka/aqo): edit options in the browser, from the SAP Fiori launchpad,
from a link in an e-mail or with the report `ZAQO_UI5`. SAPUI5 1.120, OData V2 service `ZAQO_UI5_SRV`.
It works with the same options, history and checks as the SAP GUI editor (tcode `ZAQO`).

Documentation with screenshots: [EN](https://bizhuka.github.io/aqo/web-editor/), [RU](https://bizhuka.github.io/ru/aqo/web-editor/).
Changes: [CHANGELOG.md](CHANGELOG.md), status of the features compared with the GUI: [ROADMAP.md](ROADMAP.md).
The old BSP editor (`ZBSP_AQO`, 2020) is kept in the branch [v1-bsp](https://github.com/bizhuka/aqo_ui5/tree/v1-bsp).

| Folder | Content |
|---|---|
| `src` | abapGit: classes, reports, UI5 application `ZAQO_UI5` (BSP, build of `webapp`), ICF nodes, Gateway service |
| `webapp` | sources of the UI5 application `zaqo.ui5` |
| `test` | mock OData service, QUnit and browser tests |

## Install (abapGit)

1. [abapGit](https://docs.abapgit.org/guide-install.html), then these repositories in this order (online, or offline: ZIP from GitHub):
   1. [EUI](https://github.com/bizhuka/eui)
   2. [AQO](https://github.com/bizhuka/aqo) (the current version: it has `ZCL_AQO_HELPER=>IS_UI5_MODE`)
   3. [aqo_ui5](https://github.com/bizhuka/aqo_ui5) in its own package, for example `$AQO_UI5`
2. Run `ZAQO_UI5_SETUP`: first in test mode (default), then without it. It registers the service `ZAQO_UI5_SRV` (backend) and
   activates it in the Gateway of the same system (co-deployed). A 2nd run changes nothing. For a Gateway hub use `/IWFND/MAINT_SERVICE` there.
3. Report `/UI5/APP_INDEX_CALCULATE` for the application `ZAQO_UI5` (the launchpad reads the app index).
4. Check: `/sap/opu/odata/sap/ZAQO_UI5_SRV/$metadata`, then start the report `ZAQO_UI5` or `/sap/bc/ui5_ui5/sap/zaqo_ui5/index.html`.
   In `/IWFND/GW_CLIENT` use **HTTP**, not the local execution: there `SY-TCODE` is filled, so it is not the UI5 mode.

## Launchpad

The application declares the inbound semantic object `ZAqoOption`, action `manage`.

1. `/UI2/SEMOBJ`: create the semantic object `ZAqoOption` (customer semantic objects start with `Z` or `Y`).
2. `/UI2/FLPD_CUST` (or the launchpad content manager), a catalog, **Target mapping**: semantic object `ZAqoOption`, action `manage`,
   application type **SAPUI5 Fiori App**, URL `/sap/bc/ui5_ui5/sap/zaqo_ui5`, ID `zaqo.ui5`, all device types, additional parameters allowed.
3. **Tile**: static app launcher, title "ABAP Quick Options", navigation `ZAqoOption` / `manage`.
4. Group (or space and page), then a PFCG role with the catalog and the group (menu: SAP Fiori launchpad catalog / group).

URL: `/sap/bc/ui2/flp#ZAqoOption-manage`. The report `ZAQO_UI5` opens the same application without the launchpad.

## Authorizations

| Right | Objects |
|---|---|
| Start | `S_SERVICE` for `ZAQO_UI5_SRV` (backend and Gateway) |
| View | `S_TCODE` `ZAQO_VIEWER_OLD`, or any edit right |
| Edit | `S_TCODE` `ZAQO_EDITOR_OLD` or `ZAQO` |
| Compare with system | `S_RFC` for `ZFM_AQO_READ_OPTION` in the other system, logon data in the RFC destination |

Outside of the development client only fields with "editable in PROD" can be changed. General info, technical settings, field catalog,
deletion of a field or of an option: in the development client only. There an option of a transportable package needs a task (asked on save and delete).

## Locks

No stateful BSP is needed: the application is stateless like every Fiori app.
Opening an option shows a lock of another user (for example in SAP GUI). Save and delete lock the option, check the version
(another save in the meantime = HTTP 409 "reload"), change and unlock it in one request. Nothing is overwritten.
Locks show the name and the login of the user. A conflict shows the last change of a value (name, login, date):
AQO keeps the author of every value, not of a save of the settings.

## Order of the fields

Technical tab, development client: drag a field by its handle. The new order is saved with the next save
and is the order in the Values tab and in SAP GUI.

## New options

An option is created by the program that uses it (`ZCL_AQO_OPTION=>CREATE`), only in the development client: in SAP GUI,
in a background job, or in Eclipse ADT (`F9` of a class with `IF_OO_ADT_CLASSRUN`, ABAP Unit) without a dialog.
In other clients and in the web editor `CREATE` raises `ZCX_AQO_EXCEPTION` for an option that does not exist.
An option is read once per session; repeated calls of `CREATE` and `FIND_BADI` use a static cache (values per
declaration type) without database access. It is written only when it is new or its declaration has changed.

## ADT links

Links `adt://` (Info, usages, transports) open the code in Eclipse with ABAP Development Tools. The button `?` next to them explains:
**Window > Preferences > ABAP Development**, section **ADT Link Handling** (Windows), or in newer versions
**Window > Preferences > General > Link Handlers**: `adt` and `eclipse+command` handled by this Eclipse. Restart Eclipse.

## Field catalog of a table

Technical tab, column TABLE-FIELD of a table: table kind (standard, sorted, hashed), unique, key definition
(default, user-defined, empty), key fields, and per column description, TABLE-FIELD and F4 internal table (another sorted or hashed
table of the option); nested tables too. The current value must fit into the new key (duplicates = error, nothing is saved).
As in SAP GUI the program declaration wins: when the program runs, its table kind and key are taken again
(`ZCL_AQO_OPTION->_COMPARE_FIELD`); descriptions, TABLE-FIELD and F4 tables stay. Adding and removing columns is not offered.

## For authors of hooks (`BEFORE_OPTION_SAVE`)

- `IV_IN_EDITOR = X` on the web too.
- No dialogs: `MESSAGE` of the type `E`, `W` or `A` and any screen end the web request.
  Return the text in `CV_ERROR_TEXT` instead (a raised exception is ignored by the core).

## What is read-only on the web

Nested structures as a column, types that do not exist in the system, stored values longer than the current type.
Such fields are shown with the reason and are not changed by a save.

## Development

Node.js 20+ and Chrome (or Edge: `BROWSER_CHANNEL=msedge`).

```
npm install
npm run start-local    http://localhost:8087/index.html without SAP (mock service in Node.js, UI5 from the CDN)
npm start              http://localhost:8086/index.html with the data of an SAP system (see below). The browser asks for the SAP user
npm test               QUnit
npm run e2e            the whole scenario in Chrome (npm run e2e -- ru-RU for the Russian texts)
npm run e2e-features   help, share, tabs, technical settings, field catalog, order of the fields, usages, transports, compare with system, Excel
npm run build          dist (test of it: WEBAPP=dist npm run e2e)
```

`npm start` sends `/sap` to the system of the file `.env` (not in git). **It changes real data** on save and delete.

```
UI5_MIDDLEWARE_SIMPLE_PROXY_BASEURI=http://my-sap-host:8000/sap
UI5_MIDDLEWARE_SIMPLE_PROXY_HTTP_HEADERS={"sap-client":"100"}
```

A new version: `npm run build`, upload `dist` by the report `/UI5/UI5_REPOSITORY_LOAD` (application `ZAQO_UI5`), then
abapGit **Stage** of the package: the BSP files in `src` come from the system, the sources in `webapp` from the PC.
abapGit reads only `/src/` (`.abapgit.xml`), the other folders are ignored on import.
