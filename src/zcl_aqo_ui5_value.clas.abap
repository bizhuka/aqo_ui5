"! Wire format of an option field: declaration + stored value <-> JSON for the UI
"! (every elementary value is a string in external format, boolean = true/false)
CLASS zcl_aqo_ui5_value DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    "! Description of a field or a column for the UI
    TYPES:
      BEGIN OF ts_meta,
        name     TYPE string,
        label    TYPE string,
        ui_type  TYPE string,
        rollname TYPE string,
        length   TYPE i,
        decimals TYPE i,
        signed   TYPE abap_bool,
        upper    TYPE abap_bool,
        is_key   TYPE abap_bool,
        unique   TYPE abap_bool,
        has_f4   TYPE abap_bool,
        f4_table TYPE string,
        fixed    TYPE REF TO data, " table of key + text
        columns  TYPE REF TO data, " table of ts_meta
      END OF ts_meta,
      tt_meta TYPE STANDARD TABLE OF ts_meta WITH EMPTY KEY,

      BEGIN OF ts_fixed,
        key  TYPE string,
        text TYPE string,
      END OF ts_fixed,
      tt_fixed TYPE STANDARD TABLE OF ts_fixed WITH EMPTY KEY.

    METHODS constructor
      IMPORTING is_field_desc TYPE zcl_eui_type=>ts_field_desc
      RAISING   zcx_aqo_ui5.

    "! New variable with the declared type
    METHODS create_data
      RETURNING VALUE(rr_data) TYPE REF TO data.

    "! Value stored in ZTAQO_OPTION -> ABAP data
    METHODS read_stored
      IMPORTING iv_json        TYPE string
      RETURNING VALUE(rr_data) TYPE REF TO data
      RAISING   zcx_aqo_ui5.

    "! ABAP data -> JSON for the UI.
    "! The texts of the values are remembered: an untouched value is always converted back 1:1
    METHODS to_wire
      IMPORTING ir_data        TYPE REF TO data
      RETURNING VALUE(rv_wire) TYPE string
      RAISING   zcx_aqo_ui5.

    "! JSON from the UI -> ABAP data
    METHODS from_wire
      IMPORTING iv_wire        TYPE string
      RETURNING VALUE(rr_data) TYPE REF TO data
      RAISING   zcx_aqo_ui5.

    METHODS get_meta
      RETURNING VALUE(rs_meta) TYPE ts_meta.

    METHODS get_meta_json
      RETURNING VALUE(rv_json) TYPE string.

    "! Find the TABLE-FIELD of a sub field
    "! @parameter iv_path | ALT_LAND_TEXT/EMAILS/EMAIL
    METHODS get_rollname
      IMPORTING iv_path            TYPE string
      RETURNING VALUE(rv_rollname) TYPE string
      RAISING   zcx_aqo_ui5.

  PROTECTED SECTION.
  PRIVATE SECTION.
    DATA mo_node       TYPE REF TO lcl_node.
    DATA ms_field_desc TYPE zcl_eui_type=>ts_field_desc.

    "! true, false -> "X", "" (both formats could be in 1 value)
    METHODS _normalize_booleans
      IMPORTING iv_json        TYPE string
      RETURNING VALUE(rv_json) TYPE xstring
      RAISING   cx_static_check.
ENDCLASS.



CLASS zcl_aqo_ui5_value IMPLEMENTATION.

  METHOD constructor.
    ms_field_desc = is_field_desc.
    mo_node = NEW #( is_desc = is_field_desc ).
  ENDMETHOD.


  METHOD create_data.
    CREATE DATA rr_data TYPE HANDLE mo_node->mo_type.
  ENDMETHOD.


  METHOD read_stored.
    FIELD-SYMBOLS <lv_std> TYPE any.

    " A duplicate key in a sorted / hashed table = dump ITAB_DUPLICATE_KEY in CALL TRANSFORMATION.
    " -> read all levels as standard tables
    DATA lr_std TYPE REF TO data.
    DATA(lo_std) = mo_node->get_std_type( ).
    CREATE DATA lr_std TYPE HANDLE lo_std.
    ASSIGN lr_std->* TO <lv_std>.

    TRY.
        " The same as mode 1 of ZCL_EUI_CONV=>FROM_JSON (mode 2 = obsolete kernel JavaScript)
        DATA(lv_json) = _normalize_booleans( iv_json ).
        IF iv_json IS NOT INITIAL.
          CALL TRANSFORMATION id SOURCE XML lv_json
                                 RESULT data = <lv_std>.
        ENDIF.
        DATA(lv_ok) = abap_true.
      CATCH cx_root INTO DATA(lo_error) ##CATCH_ALL.
        CLEAR lv_ok.
    ENDTRY.

    IF lv_ok = abap_true.
      rr_data = create_data( ).
      lv_ok = mo_node->copy_std( ir_std  = lr_std
                                 ir_data = rr_data ).
    ENDIF.

    IF lv_ok <> abap_true.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text  = |{ 'Cannot read the value'(crv) } { ms_field_desc-name }|
          previous = lo_error.
    ENDIF.
  ENDMETHOD.


  METHOD _normalize_booleans.
    rv_json = cl_abap_codepage=>convert_to( iv_json ).
    CHECK iv_json CS 'true' OR iv_json CS 'false'.

    DATA(lo_reader) = CAST if_sxml_reader( cl_sxml_string_reader=>create( rv_json ) ).
    DATA(lo_string_writer) = cl_sxml_string_writer=>create( type = if_sxml=>co_xt_json ).
    DATA(lo_writer) = CAST if_sxml_writer( lo_string_writer ).
    DATA lv_is_bool TYPE abap_bool.
    DO.
      DATA(lo_node) = lo_reader->read_next_node( ).
      IF lo_node IS NOT BOUND.
        EXIT.
      ENDIF.

      CASE lo_node->type.
        WHEN if_sxml_node=>co_nt_element_open.
          DATA(lo_open) = CAST if_sxml_open_element( lo_node ).
          lv_is_bool = xsdbool( lo_open->qname-name = 'bool' ).
          IF lv_is_bool = abap_true.
            DATA(lo_str) = lo_writer->new_open_element( 'str' ).
            LOOP AT lo_open->get_attributes( ) INTO DATA(lo_attribute).
              lo_str->set_attribute( name  = lo_attribute->qname-name
                                     value = lo_attribute->get_value( ) ).
            ENDLOOP.
            lo_node = lo_str.
          ENDIF.

        WHEN if_sxml_node=>co_nt_value.
          IF lv_is_bool = abap_true.
            DATA(lo_value) = lo_writer->new_value( ).
            lo_value->set_value( COND #( WHEN CAST if_sxml_value_node( lo_node )->get_value( ) = `true` THEN `X` ) ).
            lo_node = lo_value.
          ENDIF.

        WHEN if_sxml_node=>co_nt_element_close.
          lv_is_bool = abap_false.
      ENDCASE.
      lo_writer->write_node( lo_node ).
    ENDDO.
    rv_json = lo_string_writer->get_output( ).
  ENDMETHOD.


  METHOD to_wire.
    DATA lr_twin TYPE REF TO data.
    FIELD-SYMBOLS <lv_twin> TYPE any.

    DATA(lo_twin) = mo_node->get_twin_type( ).
    CREATE DATA lr_twin TYPE HANDLE lo_twin.
    ASSIGN lr_twin->* TO <lv_twin>.

    mo_node->to_twin( ir_data = ir_data
                      ir_twin = lr_twin ).

    DATA(lo_writer) = cl_sxml_string_writer=>create( type = if_sxml=>co_xt_json ).
    TRY.
        CALL TRANSFORMATION id SOURCE data = <lv_twin>
                               RESULT XML lo_writer.
      CATCH cx_transformation_error INTO DATA(lo_error).
        RAISE EXCEPTION TYPE zcx_aqo_ui5 EXPORTING previous = lo_error.
    ENDTRY.
    rv_wire = cl_abap_codepage=>convert_from( lo_writer->get_output( ) ).
  ENDMETHOD.


  METHOD from_wire.
    DATA lr_twin TYPE REF TO data.
    FIELD-SYMBOLS <lv_twin> TYPE any.

    DATA(lo_twin) = mo_node->get_twin_type( ).
    CREATE DATA lr_twin TYPE HANDLE lo_twin.
    ASSIGN lr_twin->* TO <lv_twin>.

    TRY.
        CALL TRANSFORMATION id SOURCE XML iv_wire
                               RESULT data = <lv_twin>.
      CATCH cx_root INTO DATA(lo_error) ##CATCH_ALL.
        RAISE EXCEPTION TYPE zcx_aqo_ui5
          EXPORTING
            it_message = VALUE #( ( path = ms_field_desc-name
                                    text = lo_error->get_text( ) ) )
            previous   = lo_error.
    ENDTRY.

    rr_data = create_data( ).
    DATA lt_message TYPE zcx_aqo_ui5=>tt_message.
    mo_node->from_twin( EXPORTING ir_twin    = lr_twin
                                  ir_data    = rr_data
                                  iv_path    = CONV #( ms_field_desc-name )
                        CHANGING  ct_message = lt_message ).
    IF lt_message IS NOT INITIAL.
      RAISE EXCEPTION TYPE zcx_aqo_ui5 EXPORTING it_message = lt_message.
    ENDIF.
  ENDMETHOD.


  METHOD get_meta.
    rs_meta = mo_node->get_meta( ).
  ENDMETHOD.


  METHOD get_meta_json.
    rv_json = /ui2/cl_json=>serialize( data        = get_meta( )
                                       pretty_name = /ui2/cl_json=>pretty_mode-camel_case
                                       compress    = abap_true ).
  ENDMETHOD.


  METHOD get_rollname.
    DATA(lo_node) = mo_node.

    SPLIT iv_path AT '/' INTO TABLE DATA(lt_name).
    IF lt_name IS INITIAL OR lt_name[ 1 ] <> ms_field_desc-name.
      CLEAR lo_node.
    ELSE.
      LOOP AT lt_name INTO DATA(lv_name) FROM 2.
        lo_node = lo_node->find_child( lv_name ).
        IF lo_node IS NOT BOUND.
          EXIT.
        ENDIF.
      ENDLOOP.
    ENDIF.

    IF lo_node IS NOT BOUND OR lo_node->mv_kind = lcl_node=>mc_kind-table.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text   = |{ 'Unknown field'(unf) } { iv_path }|
          iv_status = zcx_aqo_ui5=>mc_status-not_found.
    ENDIF.
    rv_rollname = lo_node->ms_desc-rollname.
  ENDMETHOD.
ENDCLASS.
