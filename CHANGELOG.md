# Changelog

## 0.5.1 (2026-12-05)

- **Order of the fields**: drag & drop by the handle of a field in the Technical tab (development client).
  The Values tab and SAP GUI show the new order.
- **BAdI options** (`ZCL_AQO_OPTION=>FIND_BADI`) have their own icon in the tree, in the lists and in the title of the option.
- Locks and conflicts with the name of the user: "The option is locked by Name (LOGIN)".
  A save after a change of another user (HTTP 409) shows the last change of a value: name, login and date.
- Core: options are created only by a program run in the development client (SAP GUI, background job or Eclipse ADT
  `F9` / ABAP Unit). The web editor never creates an option. `ZCL_AQO_OPTION=>CREATE` and `FIND_BADI` read an option once
  per session, repeated calls use a static cache: no database reads or writes. An option is written only when it is new
  or its declaration has changed.

## 0.5.0 (2026-12-04)

- Tabs of an option: Values, Technical, Transport, Info (Info is the last one).
- No type icons before the fields; the kind is a text ("Text 30"). A table has a button in the column TABLE-FIELD.
- **Field catalog of a table** (Technical tab): table kind (standard, sorted, hashed), unique, key definition (default, user-defined, empty),
  key fields in the order of the selection, per column description, TABLE-FIELD and F4 internal table, nested tables.
  The server checks the key and that the current value has no duplicates in the new key. New OData property `Field/CatalogJson`.
- Button `?` next to the ADT links (Info, usages, transports): how to enable `adt://` links in Eclipse.
- Install by abapGit: the repository contains all objects of the package, also the BSP application, ICF nodes and the Gateway service.
- Launchpad inbound: semantic object `ZAqoOption`, action `manage`.

## 0.4.0 (2026-12-03)

- Tabs Values, Technical, Info, Transport.
- Technical (development client only): description, TABLE-FIELD, editable in PROD; delete a field (undo until save) or the whole option.
- Info: description, number of previous values, menu mode, created, the last call of the option (program, include, line) with an ADT link.
- **Scan ABAP code**: usages of the option from the where-used index, with ADT links.
- Transport: requests and tasks that contain the option.
- **Compare with system**: the same option in another system by an RFC destination (SM59, type 3), take the remote values.
- Excel export of a table, **Share** (copy link, e-mail), help EN / RU.
- `npm start` with the data of an SAP system (proxy), `npm run start-local` with the mock service.

## 0.3.0 (2026-12-03)

- **History comparison** of a field: 2 versions side by side, changed words and characters, table rows matched by key,
  moved rows, navigation bar, only differences, ignore spaces / case, restore an old value.
- List of options: tabs Tree (folders by package), Recent (order of opening), All (sort, group, filter in 1 dialog).

## 0.2.0 (2026-12-02)

- 3 columns layout: list, option, table; full screen for nested tables.
- Long texts: bigger text area. Tab Tree like "Structure search" of the GUI.
- Report `ZAQO_UI5`: correct URL of the application.

## 0.1.0 (2026-12-02)

- First version: list and search of options (also in values), edit of all kinds of values (texts, numbers, dates, times,
  check boxes, fixed values, search helps, ranges, long texts, tables with nested tables), the checks of the core,
  history of a field, save with a task, English and Russian.
- OData V2 service `ZAQO_UI5_SRV`, setup report `ZAQO_UI5_SETUP`, unit tests of all classes.
