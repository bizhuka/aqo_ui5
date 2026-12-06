# Roadmap: web editor compared with the GUI

Status 0.5.1. Compared with the SAP GUI editor (tcode `ZAQO`) and the old BSP editor (branch `v1-bsp`).
**done**, **partly** (what is missing in the last column), **other way** (the web solves it differently), **open**, **not planned**.

## Options

| Feature | Web | Remark |
|---|---|---|
| Recently opened, structure search (folders by package), all options | done | tabs Recent / Tree / All, sort, group, filter |
| Search in descriptions and in values | done | |
| Scan of runtime code (free search) | open | |
| Create an option | other way | by the program that uses it (GUI, background or Eclipse ADT `F9`), development client only |
| Delete an option | done | confirmation + task, development client only |
| Link to an option, e-mail | done | Share |
| Viewer mode by URL | partly | by authorization only |
| User preferences | partly | remembered: last tab, sort / group / filter, comparison settings, last RFC destination |
| Size of an option | open | |

## Values

| Feature | Web | Remark |
|---|---|---|
| Texts, numbers, dates, times, check boxes, fixed values, long texts | done | the same checks as in the GUI |
| F4: DDIC, search help, TABLE-FIELD, another table of the option | done | |
| F4 with range operators (`>=`, `*SAP*`, `!`) | partly | "contains" only |
| Ranges | other way | text + dialog, no tokens |
| Tables: add, copy, delete rows, nested tables, sort and filter per column, Excel export | done | |
| Tables: paste rows from Excel | open | |
| Nested structures as a column | open | read-only |

## History and comparison

| Feature | Web | Remark |
|---|---|---|
| View logs, compare 2 versions (or 1 with the value on the screen), restore | done | rules of the GUI: rows matched by line, then by key |
| Restore a part (1 row, 1 difference) | open | the whole value only |
| Compare with another system, take the remote value | done | RFC destination of type 3 |
| Older versions of the other system | open | the current remote version only |
| Compare the whole option of 2 dates | open | field by field |
| Option as JSON, import, compare with a file | not planned | Excel export of a table instead |
| 3-way merge, patch files | not planned | tools for text files: AQO compares 2 versions and restores 1 value |

## Field settings (development client)

| Feature | Web | Remark |
|---|---|---|
| Description, editable in PROD, TABLE-FIELD | done | Technical tab |
| Field catalog of a table: kind, unique, key, per column description / TABLE-FIELD / F4 table, nested tables | done | the program declaration wins at the next run, as in the GUI |
| Delete a field | done | undo until save |
| Add a field, add / remove a column of a table | not planned | |
| Order of the fields (drag & drop) | done | Technical tab |
| DDIC drilldown, kind of a column | not planned | |

## Transport, usage, other

| Feature | Web | Remark |
|---|---|---|
| Requests and tasks of the option | done | Transport tab, ADT links |
| Put to a request | other way | the task is asked on save and delete |
| Copy to another client | not planned | |
| Last call (program, include, line), scan of ABAP code | done | ADT links (Eclipse) instead of SE80 |
| Locks | done | lock + version check + save in 1 request, no stateful BSP |
| Hooks `BEFORE_OPTION_SAVE` | done | `IV_IN_EDITOR = X`, no dialogs |
| Declaration check (deleted / inserted / changed fields of the program) | open | |
| Attachments (OAOR) | open | |
| BAdI options (own icon) | done | tree, lists, title |
| English, Russian, online help | done | |
