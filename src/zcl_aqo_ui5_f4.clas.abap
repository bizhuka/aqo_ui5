"! Value helps without a dynpro.
"! The type is always taken from the declaration of the option (no table names from the client)
CLASS zcl_aqo_ui5_f4 DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    CONSTANTS:
      mc_max_rows TYPE i VALUE 500,
      "! Its search help exit reads global data of ZAQO_EDITOR3
      mc_badi_f4  TYPE string VALUE 'ZSAQO_F4-BADI_CLASS_IMPL'.

    TYPES:
      BEGIN OF ts_column,
        name   TYPE string,
        label  TYPE string,
        length TYPE i,
        filter TYPE abap_bool,
      END OF ts_column,
      tt_column TYPE STANDARD TABLE OF ts_column WITH EMPTY KEY,

      BEGIN OF ts_help,
        help_id       TYPE string,
        text          TYPE string,
        return_column TYPE string,
        t_column      TYPE tt_column,
      END OF ts_help,
      tt_help TYPE STANDARD TABLE OF ts_help WITH EMPTY KEY,

      BEGIN OF ts_filter,
        name  TYPE string,
        value TYPE string,
      END OF ts_filter,
      tt_filter TYPE STANDARD TABLE OF ts_filter WITH EMPTY KEY,

      BEGIN OF ts_row,
        value TYPE string,
        cells TYPE string, " JSON object
      END OF ts_row,
      tt_row TYPE STANDARD TABLE OF ts_row WITH EMPTY KEY,

      BEGIN OF ts_rows,
        more  TYPE abap_bool,
        t_row TYPE tt_row,
      END OF ts_rows.

    "! @parameter iv_path | ALT_LAND_TEXT/LAND1
    METHODS constructor
      IMPORTING io_option TYPE REF TO zcl_aqo_ui5_option
                iv_path   TYPE string
      RAISING   zcx_aqo_ui5.

    METHODS get_helps
      RETURNING VALUE(rt_help) TYPE tt_help.

    METHODS get_rows
      IMPORTING iv_help_id     TYPE string
                it_filter      TYPE tt_filter OPTIONAL
                iv_max_rows    TYPE i DEFAULT mc_max_rows
      RETURNING VALUE(rs_rows) TYPE ts_rows
      RAISING   zcx_aqo_ui5.

  PRIVATE SECTION.
    DATA mv_rollname  TYPE string.
    DATA mv_option_id TYPE string.
    DATA mt_shlp      TYPE STANDARD TABLE OF shlp_descr WITH EMPTY KEY.

    METHODS _init_shlp.
    METHODS _get_help
      IMPORTING is_shlp        TYPE shlp_descr
      RETURNING VALUE(rs_help) TYPE ts_help.
    METHODS _get_selopt
      IMPORTING is_shlp          TYPE shlp_descr
                it_filter        TYPE tt_filter
      RETURNING VALUE(rt_selopt) TYPE ddshselops.
    METHODS _get_text
      IMPORTING iv_text        TYPE csequence
                is_dfies       TYPE dfies
      RETURNING VALUE(rv_text) TYPE string.
    METHODS _get_cells
      IMPORTING it_cell        TYPE tt_filter
      RETURNING VALUE(rv_json) TYPE string.

    METHODS _get_badi_help
      RETURNING VALUE(rs_help) TYPE ts_help.
    METHODS _get_badi_rows
      RETURNING VALUE(rs_rows) TYPE ts_rows.
ENDCLASS.



CLASS zcl_aqo_ui5_f4 IMPLEMENTATION.

  METHOD constructor.
    SPLIT iv_path AT '/' INTO DATA(lv_name) DATA(lv_dummy) ##NEEDED.
    mv_rollname  = io_option->get_value( lv_name )->get_rollname( iv_path ).
    mv_option_id = io_option->get_header( )-option_id.

    IF mv_rollname <> mc_badi_f4.
      _init_shlp( ).
    ENDIF.
  ENDMETHOD.


  METHOD _init_shlp.
    CHECK mv_rollname CP '*-*'.
    SPLIT mv_rollname AT '-' INTO DATA(lv_table) DATA(lv_field).

    DATA ls_shlp TYPE shlp_descr.
    CALL FUNCTION 'F4IF_DETERMINE_SEARCHHELP'
      EXPORTING
        tabname   = CONV dfies-tabname( lv_table )
        fieldname = CONV dfies-fieldname( lv_field )
      IMPORTING
        shlp      = ls_shlp
      EXCEPTIONS
        OTHERS    = 1.
    CHECK sy-subrc = 0.

    DATA lt_shlp TYPE shlp_desct.
    CALL FUNCTION 'DD_SHLP_EXPAND_HELPMETHOD'
      EXPORTING
        shlp_top = ls_shlp
      IMPORTING
        shlp_tab = lt_shlp.

    LOOP AT lt_shlp ASSIGNING FIELD-SYMBOL(<ls_shlp>).
      CHECK line_exists( <ls_shlp>-interface[ f4field = abap_true ] ).
      APPEND <ls_shlp> TO mt_shlp.
    ENDLOOP.
  ENDMETHOD.


  METHOD get_helps.
    IF mv_rollname = mc_badi_f4.
      rt_help = VALUE #( ( _get_badi_help( ) ) ).
      RETURN.
    ENDIF.

    LOOP AT mt_shlp ASSIGNING FIELD-SYMBOL(<ls_shlp>).
      APPEND _get_help( <ls_shlp> ) TO rt_help.
    ENDLOOP.
  ENDMETHOD.


  METHOD _get_help.
    rs_help = VALUE #( help_id       = |{ is_shlp-shlptype }-{ is_shlp-shlpname }|
                       text          = is_shlp-intdescr-ddtext
                       return_column = is_shlp-interface[ f4field = abap_true ]-shlpfield ).
    IF rs_help-text IS INITIAL.
      rs_help-text = is_shlp-shlpname.
    ENDIF.

    LOOP AT is_shlp-fieldprop ASSIGNING FIELD-SYMBOL(<ls_prop>)
         WHERE shlplispos IS NOT INITIAL OR fieldname = rs_help-return_column.
      READ TABLE is_shlp-fielddescr ASSIGNING FIELD-SYMBOL(<ls_descr>) WITH KEY fieldname = <ls_prop>-fieldname.
      CHECK sy-subrc = 0.

      " Position in the name until the sort
      DATA lt_column TYPE SORTED TABLE OF ts_column WITH NON-UNIQUE KEY length.
      INSERT VALUE #( name   = <ls_descr>-fieldname
                      label  = COND #( WHEN <ls_descr>-scrtext_m IS NOT INITIAL THEN <ls_descr>-scrtext_m
                                       WHEN <ls_descr>-fieldtext IS NOT INITIAL THEN <ls_descr>-fieldtext
                                       ELSE <ls_descr>-fieldname )
                      length = <ls_prop>-shlplispos
                      filter = xsdbool( <ls_descr>-inttype = cl_abap_typedescr=>typekind_char
                                     OR <ls_descr>-inttype = cl_abap_typedescr=>typekind_num ) ) INTO TABLE lt_column.
    ENDLOOP.

    LOOP AT lt_column ASSIGNING FIELD-SYMBOL(<ls_column>).
      APPEND <ls_column> TO rs_help-t_column ASSIGNING FIELD-SYMBOL(<ls_result>).
      <ls_result>-length = is_shlp-fielddescr[ fieldname = <ls_column>-name ]-outputlen.
    ENDLOOP.
  ENDMETHOD.


  METHOD get_rows.
    IF mv_rollname = mc_badi_f4.
      rs_rows = _get_badi_rows( ).
      RETURN.
    ENDIF.

    LOOP AT mt_shlp INTO DATA(ls_shlp).
      DATA(ls_help) = _get_help( ls_shlp ).
      IF ls_help-help_id = iv_help_id.
        EXIT.
      ENDIF.
      CLEAR ls_help.
    ENDLOOP.
    IF ls_help IS INITIAL.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text   = |{ 'Unknown value help'(uvh) } { iv_help_id }|
          iv_status = zcx_aqo_ui5=>mc_status-not_found.
    ENDIF.

    ls_shlp-selopt = VALUE #( BASE ls_shlp-selopt
                              ( LINES OF _get_selopt( is_shlp   = ls_shlp
                                                      it_filter = it_filter ) ) ).
    " Return all columns
    LOOP AT ls_shlp-fieldprop ASSIGNING FIELD-SYMBOL(<ls_prop>).
      <ls_prop>-shlpoutput = abap_true.
    ENDLOOP.

    DATA lt_return TYPE STANDARD TABLE OF ddshretval.
    CALL FUNCTION 'F4IF_SELECT_VALUES'
      EXPORTING
        shlp             = ls_shlp
        maxrows          = iv_max_rows
        call_shlp_exit   = abap_true
      IMPORTING
        maxrows_exceeded = rs_rows-more
      TABLES
        return_tab       = lt_return.

    DATA ls_row  TYPE ts_row.
    DATA lt_cell TYPE tt_filter.
    LOOP AT lt_return ASSIGNING FIELD-SYMBOL(<ls_return>)
         GROUP BY <ls_return>-recordpos ASSIGNING FIELD-SYMBOL(<lv_group>).
      CLEAR: ls_row, lt_cell.
      LOOP AT GROUP <lv_group> ASSIGNING FIELD-SYMBOL(<ls_cell>).
        CHECK line_exists( ls_help-t_column[ name = <ls_cell>-fieldname ] ).
        DATA(lv_text) = _get_text( iv_text  = <ls_cell>-fieldval
                                   is_dfies = VALUE #( ls_shlp-fielddescr[ fieldname = <ls_cell>-fieldname ] OPTIONAL ) ).
        APPEND VALUE #( name  = <ls_cell>-fieldname
                        value = lv_text ) TO lt_cell.
        IF <ls_cell>-fieldname = ls_help-return_column.
          ls_row-value = lv_text.
        ENDIF.
      ENDLOOP.
      ls_row-cells = _get_cells( lt_cell ).
      APPEND ls_row TO rs_rows-t_row.
    ENDLOOP.
  ENDMETHOD.


  METHOD _get_selopt.
    LOOP AT it_filter ASSIGNING FIELD-SYMBOL(<ls_filter>) WHERE value IS NOT INITIAL.
      READ TABLE is_shlp-fielddescr ASSIGNING FIELD-SYMBOL(<ls_descr>) WITH KEY fieldname = <ls_filter>-name.
      CHECK sy-subrc = 0.

      DATA(lv_value) = <ls_filter>-value.
      IF <ls_descr>-lowercase = abap_false.
        lv_value = to_upper( lv_value ).
      ENDIF.
      IF strlen( lv_value ) > 2 AND lv_value CP '#**#*'.
        lv_value = substring( val = lv_value
                              off = 1
                              len = strlen( lv_value ) - 2 ).
      ENDIF.
      DATA(ls_selopt) = VALUE ddshselopt( shlpname  = is_shlp-shlpname
                                          shlpfield = <ls_filter>-name
                                          sign      = 'I'
                                          option    = 'CP' ).
      IF lv_value CA '*+'.
        ls_selopt-low = lv_value.
        APPEND ls_selopt TO rt_selopt.
        CONTINUE.
      ENDIF.

      " LOW is cut to the length of the field -> *VALUE* must fit in it
      DATA(lv_free) = CONV i( <ls_descr>-leng ) - strlen( lv_value ).
      IF lv_free >= 2 OR <ls_descr>-leng IS INITIAL.
        ls_selopt-low = |*{ lv_value }*|.
        APPEND ls_selopt TO rt_selopt.
      ELSEIF lv_free = 1.
        ls_selopt-low = |*{ lv_value }|.
        APPEND ls_selopt TO rt_selopt.
        ls_selopt-low = |{ lv_value }*|.
        APPEND ls_selopt TO rt_selopt.
      ELSE.
        ls_selopt-option = 'EQ'.
        ls_selopt-low    = lv_value.
        APPEND ls_selopt TO rt_selopt.
      ENDIF.
    ENDLOOP.
  ENDMETHOD.


  METHOD _get_text.
    rv_text = iv_text.

    " Format of the user -> wire format
    CASE is_dfies-inttype.
      WHEN cl_abap_typedescr=>typekind_date.
        DATA lv_date TYPE d.
        TRY.
            cl_abap_datfm=>conv_date_ext_to_int( EXPORTING im_datext = iv_text
                                                 IMPORTING ex_datint = lv_date ).
            rv_text = COND #( WHEN lv_date IS NOT INITIAL THEN |{ lv_date DATE = ISO }| ).
          CATCH cx_abap_datfm.
            rv_text = iv_text.
        ENDTRY.

      WHEN cl_abap_typedescr=>typekind_char OR cl_abap_typedescr=>typekind_string.
        rv_text = iv_text.

      WHEN OTHERS.
        rv_text = condense( rv_text ).
    ENDCASE.
  ENDMETHOD.


  METHOD _get_cells.
    rv_json = concat_lines_of(
      table = VALUE string_table( FOR ls_cell IN it_cell
                                  ( |"{ ls_cell-name }":"{ escape( val    = ls_cell-value
                                                                   format = cl_abap_format=>e_json_string ) }"| ) )
      sep   = `,` ).
    rv_json = |\{{ rv_json }\}|.
  ENDMETHOD.


  METHOD _get_badi_help.
    rs_help = VALUE #( help_id       = mc_badi_f4
                       text          = 'Implementations'(imp)
                       return_column = `CLSNAME`
                       t_column      = VALUE #( ( name = `CLSNAME`  label = 'Class'(cls)       length = 30 )
                                                ( name = `DESCRIPT` label = 'Description'(dsc) length = 60 ) ) ).
  ENDMETHOD.


  METHOD _get_badi_rows.
    " Option ID = name of the interface (see ZFM_AQO_BADI_CLASS_IMPL)
    SELECT m~clsname, t~descript
      FROM seometarel AS m
      LEFT OUTER JOIN seoclasstx AS t ON t~clsname = m~clsname
                                     AND t~langu   = @sy-langu
      WHERE m~refclsname = @mv_option_id
      ORDER BY m~clsname
      INTO TABLE @DATA(lt_class).

    LOOP AT lt_class ASSIGNING FIELD-SYMBOL(<ls_class>).
      APPEND VALUE #( value = <ls_class>-clsname
                      cells = _get_cells( VALUE #( ( name = `CLSNAME`  value = <ls_class>-clsname )
                                                   ( name = `DESCRIPT` value = <ls_class>-descript ) ) ) ) TO rs_rows-t_row.
    ENDLOOP.
  ENDMETHOD.
ENDCLASS.
