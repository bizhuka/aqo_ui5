*"* use this source file for any type of declarations (class
*"* definitions, interfaces or type declarations) you need for
*"* components in the private section

"! 1 element of the declaration: elementary field, range or table (with sub nodes)
CLASS lcl_node DEFINITION FINAL.
  PUBLIC SECTION.
    TYPES tt_node TYPE STANDARD TABLE OF REF TO lcl_node WITH EMPTY KEY.

    CONSTANTS:
      BEGIN OF mc_kind,
        elem  TYPE char5 VALUE 'ELEM',
        range TYPE char5 VALUE 'RANGE',
        table TYPE char5 VALUE 'TABLE',
      END OF mc_kind.

    DATA ms_desc  TYPE zcl_eui_type=>ts_field_desc READ-ONLY.
    DATA mv_kind  TYPE char5                       READ-ONLY.
    DATA mo_type  TYPE REF TO cl_abap_datadescr    READ-ONLY.
    DATA mt_child TYPE tt_node                     READ-ONLY.

    METHODS constructor
      IMPORTING is_desc TYPE zcl_eui_type=>ts_field_desc
                io_type TYPE REF TO cl_abap_datadescr OPTIONAL
      RAISING   zcx_aqo_ui5.

    METHODS find_child
      IMPORTING iv_name        TYPE csequence
      RETURNING VALUE(ro_node) TYPE REF TO lcl_node.

    "! The same structure, but only with strings
    METHODS get_twin_type
      RETURNING VALUE(ro_type) TYPE REF TO cl_abap_datadescr.

    "! The same types, but all tables are standard tables
    METHODS get_std_type
      RETURNING VALUE(ro_type) TYPE REF TO cl_abap_datadescr.

    "! @parameter rv_ok | abap_false = duplicate keys
    METHODS copy_std
      IMPORTING ir_std       TYPE REF TO data
                ir_data      TYPE REF TO data
      RETURNING VALUE(rv_ok) TYPE abap_bool.

    METHODS to_twin
      IMPORTING ir_data TYPE REF TO data
                ir_twin TYPE REF TO data.

    METHODS from_twin
      IMPORTING ir_twin    TYPE REF TO data
                ir_data    TYPE REF TO data
                iv_path    TYPE string
      CHANGING  ct_message TYPE zcx_aqo_ui5=>tt_message.

    "! Insert at the end (see comment in the implementation)
    CLASS-METHODS insert_rows
      IMPORTING it_row    TYPE STANDARD TABLE
      EXPORTING ev_failed TYPE i
      CHANGING  ct_data   TYPE ANY TABLE.

    METHODS get_meta
      RETURNING VALUE(rs_meta) TYPE zcl_aqo_ui5_value=>ts_meta.

  PRIVATE SECTION.
    TYPES:
      BEGIN OF ts_known,
        text      TYPE string,
        value     TYPE REF TO data,
        ambiguous TYPE abap_bool,
      END OF ts_known.

    DATA mo_elem      TYPE REF TO cl_abap_elemdescr.
    DATA mo_twin_type TYPE REF TO cl_abap_datadescr.
    DATA ms_dfies     TYPE dfies.
    DATA mt_fixed     TYPE ddfixvalues.
    "! External text -> original value
    DATA mt_known     TYPE HASHED TABLE OF ts_known WITH UNIQUE KEY text.

    METHODS _init_elem
      RAISING zcx_aqo_ui5.
    METHODS _init_table
      RAISING zcx_aqo_ui5.
    METHODS _get_ui_type
      RETURNING VALUE(rv_ui_type) TYPE zcl_eui_type=>ts_field_desc-ui_type.
    METHODS _raise_not_supported
      RAISING zcx_aqo_ui5.

    METHODS _to_text
      IMPORTING iv_value       TYPE any
      RETURNING VALUE(rv_text) TYPE string.
    METHODS _convexit_output
      IMPORTING iv_value       TYPE any
      RETURNING VALUE(rv_text) TYPE string.
    METHODS _remember
      IMPORTING iv_value TYPE any
                iv_text  TYPE string.
    METHODS _parse
      IMPORTING iv_text    TYPE string
                iv_pattern TYPE abap_bool DEFAULT abap_false
                iv_path    TYPE string
      EXPORTING ev_value   TYPE any
      CHANGING  ct_message TYPE zcx_aqo_ui5=>tt_message.
    METHODS _parse_text
      IMPORTING iv_text    TYPE string
                iv_pattern TYPE abap_bool
      EXPORTING ev_value   TYPE any
                ev_error   TYPE string.
    METHODS _convexit_input
      IMPORTING iv_text  TYPE string
      EXPORTING ev_value TYPE any
                ev_error TYPE string
                ev_done  TYPE abap_bool.
    METHODS _parse_date
      IMPORTING iv_text  TYPE string
      EXPORTING ev_value TYPE any
                ev_error TYPE string.
    METHODS _parse_time
      IMPORTING iv_text  TYPE string
      EXPORTING ev_value TYPE any
                ev_error TYPE string.
    METHODS _parse_number
      IMPORTING iv_text  TYPE string
      EXPORTING ev_value TYPE any
                ev_error TYPE string.
    METHODS _is_float
      RETURNING VALUE(rv_ok) TYPE abap_bool.
    METHODS _check_fixed
      IMPORTING iv_value        TYPE any
      RETURNING VALUE(rv_error) TYPE string.
    METHODS _range_from_twin
      IMPORTING is_twin    TYPE any
                iv_path    TYPE string
      EXPORTING es_row     TYPE any
      CHANGING  ct_message TYPE zcx_aqo_ui5=>tt_message.
    METHODS _has_f4
      RETURNING VALUE(rv_ok) TYPE abap_bool.
ENDCLASS.
