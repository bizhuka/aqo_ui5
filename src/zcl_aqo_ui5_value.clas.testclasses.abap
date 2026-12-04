*"* use this source file for your ABAP unit test classes

CLASS ltc_value DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    TYPES:
      BEGIN OF ts_email,
        email    TYPE sza5_d0700-smtp_addr,
        fullname TYPE ad_namtext,
      END OF ts_email,

      BEGIN OF ts_row,
        land1    TYPE t005t-land1,
        landx50  TYPE t005t-landx50,
        bdc_mode TYPE ettcd_mode,
        emails   TYPE HASHED TABLE OF ts_email WITH UNIQUE KEY email,
        bukrs    TYPE RANGE OF bukrs,
        memo     TYPE string,
        active   TYPE os_boolean,
      END OF ts_row,

      BEGIN OF ts_opt,
        meins         TYPE meins,
        edit_mask     TYPE text30,
        combo         TYPE laspez,
        pack_blocked  TYPE os_boolean,
        msg_count     TYPE syst-tabix,
        due_date      TYPE syst-datum,
        due_time      TYPE syst-uzeit,
        allowed_bukrs TYPE RANGE OF bukrs,
        some_numbers  TYPE RANGE OF syst-tabix,
        t_row         TYPE SORTED TABLE OF ts_row WITH UNIQUE KEY land1,
        some_text     TYPE string,
        sum           TYPE bf_rbetr,
        sum2          TYPE dmbtr,
        big           TYPE p LENGTH 16 DECIMALS 2,
        raw           TYPE xstring,
      END OF ts_opt.

    METHODS _round_trip
      IMPORTING iv_name  TYPE string
                iv_value TYPE any
      RAISING   cx_static_check.
    METHODS _get
      IMPORTING iv_name         TYPE string
                iv_value        TYPE any
      RETURNING VALUE(ro_value) TYPE REF TO zcl_aqo_ui5_value
      RAISING   cx_static_check.
    METHODS _expect_error
      IMPORTING iv_name  TYPE string
                iv_value TYPE any
                iv_wire  TYPE string
                iv_path  TYPE string
      RAISING   cx_static_check.

    METHODS round_trip        FOR TESTING RAISING cx_static_check.
    METHODS wire_format       FOR TESTING RAISING cx_static_check.
    METHODS parse             FOR TESTING RAISING cx_static_check.
    METHODS errors            FOR TESTING RAISING cx_static_check.
    METHODS errors_in_tables  FOR TESTING RAISING cx_static_check.
    METHODS untouched_is_kept FOR TESTING RAISING cx_static_check.
    METHODS not_supported     FOR TESTING RAISING cx_static_check.
    METHODS bad_stored_value  FOR TESTING RAISING cx_static_check.
    METHODS meta              FOR TESTING RAISING cx_static_check.
    METHODS rollname          FOR TESTING RAISING cx_static_check.
    METHODS equal_keys        FOR TESTING RAISING cx_static_check.
    METHODS mixed_booleans    FOR TESTING RAISING cx_static_check.
ENDCLASS.


CLASS ltc_value IMPLEMENTATION.
  METHOD _get.
    ro_value = NEW #( zcl_eui_type=>get_field_desc( iv_field_name = iv_name
                                                    iv_data       = iv_value ) ).
  ENDMETHOD.


  METHOD _round_trip.
    DATA(lo_value) = _get( iv_name = iv_name iv_value = iv_value ).
    " Storage format
    DATA(lr_stored) = lo_value->read_stored( zcl_eui_conv=>to_json( iv_value ) ).
    ASSIGN lr_stored->* TO FIELD-SYMBOL(<lv_stored>).
    cl_abap_unit_assert=>assert_equals( act = <lv_stored> exp = iv_value msg = |{ iv_name } stored| ).

    " Wire format, by another instance (no known values)
    DATA(lv_wire) = lo_value->to_wire( lr_stored ).
    DATA(lr_back) = _get( iv_name = iv_name iv_value = iv_value )->from_wire( lv_wire ).
    ASSIGN lr_back->* TO FIELD-SYMBOL(<lv_back>).
    cl_abap_unit_assert=>assert_equals( act = <lv_back> exp = iv_value msg = |{ iv_name } { lv_wire }| ).
  ENDMETHOD.


  METHOD round_trip.
    DATA(ls_opt) = VALUE ts_opt(
      meins         = 'KG'
      edit_mask     = '*MA"SK\'
      combo         = 'S'
      pack_blocked  = abap_true
      msg_count     = -2147483647
      due_date      = '20261231'
      due_time      = '235959'
      allowed_bukrs = VALUE #( ( sign = 'E' option = 'NB' low = '1000' high = '5000' )
                               ( sign = 'I' option = 'NP' low = '1*' )
                               ( sign = 'E' option = 'CP' low = '2+' ) )
      some_numbers  = VALUE #( ( sign = 'I' option = 'BT' low = 1 high = 10 )
                               ( sign = 'I' option = 'GE' low = 61 ) )
      t_row         = VALUE #( ( land1 = 'DE' landx50 = 'Germany' bdc_mode = 'A' active = abap_true
                                 memo = |Line 1\r\nLine "2"\n\t<&>|
                                 emails = VALUE #( ( email = '1@gmail.com' fullname = 'One' )
                                                   ( email = '2@gmail.com' fullname = 'Two' ) )
                                 bukrs = VALUE #( ( sign = 'I' option = 'EQ' low = '0001' ) ) )
                               ( land1 = 'KZ' ) )
      some_text     = |Very " long \\ text|
      sum           = '-123.45'
      sum2          = '99.90'
      big           = '12345678901234567890123456789.99' ).

    DATA(lo_struc) = CAST cl_abap_structdescr( cl_abap_typedescr=>describe_by_data( ls_opt ) ).
    LOOP AT lo_struc->components ASSIGNING FIELD-SYMBOL(<ls_comp>) WHERE name <> 'RAW'.
      ASSIGN COMPONENT <ls_comp>-name OF STRUCTURE ls_opt TO FIELD-SYMBOL(<lv_value>).
      _round_trip( iv_name  = CONV #( <ls_comp>-name )
                   iv_value = <lv_value> ).
      CLEAR <lv_value>.
      _round_trip( iv_name  = CONV #( <ls_comp>-name )
                   iv_value = <lv_value> ).
    ENDLOOP.
  ENDMETHOD.


  METHOD wire_format.
    DATA ls_opt TYPE ts_opt.

    ls_opt-due_date = '20261231'.
    cl_abap_unit_assert=>assert_equals(
      act = _get( iv_name = 'D' iv_value = ls_opt-due_date )->to_wire( REF #( ls_opt-due_date ) )
      exp = `{"DATA":"2026-12-31"}` ).

    ls_opt-pack_blocked = abap_true.
    cl_abap_unit_assert=>assert_equals(
      act = _get( iv_name = 'B' iv_value = ls_opt-pack_blocked )->to_wire( REF #( ls_opt-pack_blocked ) )
      exp = `{"DATA":true}` ).

    " Not a JSON number
    ls_opt-big = '-12345678901234567890123456789.90'.
    cl_abap_unit_assert=>assert_equals(
      act = _get( iv_name = 'P' iv_value = ls_opt-big )->to_wire( REF #( ls_opt-big ) )
      exp = `{"DATA":"-12345678901234567890123456789.90"}` ).

    DATA lv_matnr TYPE mara-matnr.
    lv_matnr = |{ '123' ALPHA = IN WIDTH = 18 }|.
    DATA(lo_matnr) = _get( iv_name = 'M' iv_value = lv_matnr ).
    cl_abap_unit_assert=>assert_equals( act = lo_matnr->to_wire( REF #( lv_matnr ) )
                                        exp = `{"DATA":"123"}` ).
  ENDMETHOD.


  METHOD parse.
    DATA lv_kunnr TYPE kna1-kunnr.
    DATA(lr_kunnr) = _get( iv_name = 'K' iv_value = lv_kunnr )->from_wire( `{"DATA":"77"}` ).
    ASSIGN lr_kunnr->* TO FIELD-SYMBOL(<lv_value>).
    cl_abap_unit_assert=>assert_equals( act = <lv_value> exp = CONV kna1-kunnr( '0000000077' ) ).

    " Upper case
    DATA lv_land TYPE t005-land1.
    DATA(lr_land) = _get( iv_name = 'L' iv_value = lv_land )->from_wire( `{"DATA":"de"}` ).
    ASSIGN lr_land->* TO <lv_value>.
    cl_abap_unit_assert=>assert_equals( act = <lv_value> exp = CONV t005-land1( 'DE' ) ).

    DATA lv_sum TYPE bf_rbetr.
    DATA(lr_sum) = _get( iv_name = 'S' iv_value = lv_sum )->from_wire( `{"DATA":" +1.500 "}` ).
    ASSIGN lr_sum->* TO <lv_value>.
    cl_abap_unit_assert=>assert_equals( act = <lv_value> exp = CONV bf_rbetr( '1.5' ) ).

    " Range with E
    DATA lt_bukrs TYPE RANGE OF bukrs.
    DATA(lr_bukrs) = _get( iv_name = 'R' iv_value = lt_bukrs )->from_wire(
      `{"DATA":[{"SIGN":"E","OPTION":"BT","LOW":"1","HIGH":"2"},{"SIGN":"I","OPTION":"CP","LOW":"a*","HIGH":""}]}` ).
    ASSIGN lr_bukrs->* TO <lv_value>.
    lt_bukrs = VALUE #( ( sign = 'E' option = 'BT' low = '1' high = '2' )
                        ( sign = 'I' option = 'CP' low = 'A*' ) ).
    cl_abap_unit_assert=>assert_equals( act = <lv_value> exp = lt_bukrs ).
  ENDMETHOD.


  METHOD _expect_error.
    DATA(lo_value) = _get( iv_name = iv_name iv_value = iv_value ).
    TRY.
        lo_value->from_wire( iv_wire ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals( act = lo_error->mt_message[ 1 ]-path exp = iv_path msg = iv_wire ).
        RETURN.
    ENDTRY.
    cl_abap_unit_assert=>fail( |No error: { iv_wire }| ).
  ENDMETHOD.


  METHOD errors.
    DATA ls_opt TYPE ts_opt.
    _expect_error( iv_name = 'D' iv_value = ls_opt-due_date  iv_path = 'D' iv_wire = `{"DATA":"2026-02-30"}` ).
    _expect_error( iv_name = 'D' iv_value = ls_opt-due_date  iv_path = 'D' iv_wire = `{"DATA":"31.12.2026"}` ).
    _expect_error( iv_name = 'T' iv_value = ls_opt-due_time  iv_path = 'T' iv_wire = `{"DATA":"24:00:00"}` ).
    _expect_error( iv_name = 'I' iv_value = ls_opt-msg_count iv_path = 'I' iv_wire = `{"DATA":"2147483648"}` ).
    _expect_error( iv_name = 'I' iv_value = ls_opt-msg_count iv_path = 'I' iv_wire = `{"DATA":"1.5"}` ).
    _expect_error( iv_name = 'I' iv_value = ls_opt-msg_count iv_path = 'I' iv_wire = `{"DATA":"1x"}` ).
    _expect_error( iv_name = 'S' iv_value = ls_opt-sum       iv_path = 'S' iv_wire = `{"DATA":"1.999"}` ).
    _expect_error( iv_name = 'S' iv_value = ls_opt-sum       iv_path = 'S' iv_wire = `{"DATA":"1e5"}` ).
    " Without sign
    _expect_error( iv_name = 'S' iv_value = ls_opt-sum2      iv_path = 'S' iv_wire = `{"DATA":"-1"}` ).
    _expect_error( iv_name = 'M' iv_value = ls_opt-edit_mask iv_path = 'M'
                   iv_wire = `{"DATA":"1234567890123456789012345678901"}` ).
    " Fixed values
    _expect_error( iv_name = 'C' iv_value = ls_opt-combo     iv_path = 'C' iv_wire = `{"DATA":"?"}` ).
    " Conversion exit
    _expect_error( iv_name = 'U' iv_value = ls_opt-meins     iv_path = 'U' iv_wire = `{"DATA":"???"}` ).
    " JSON
    _expect_error( iv_name = 'U' iv_value = ls_opt-meins     iv_path = 'U' iv_wire = `{"DATA":` ).
  ENDMETHOD.


  METHOD errors_in_tables.
    DATA ls_opt TYPE ts_opt.
    _expect_error( iv_name = 'R' iv_value = ls_opt-allowed_bukrs iv_path = 'R[1]/SIGN'
                   iv_wire = `{"DATA":[{"SIGN":"","OPTION":"EQ","LOW":"1","HIGH":""}]}` ).
    _expect_error( iv_name = 'R' iv_value = ls_opt-allowed_bukrs iv_path = 'R[1]/OPTION'
                   iv_wire = `{"DATA":[{"SIGN":"I","OPTION":"XX","LOW":"1","HIGH":""}]}` ).
    _expect_error( iv_name = 'R' iv_value = ls_opt-allowed_bukrs iv_path = 'R[2]/HIGH'
                   iv_wire = `{"DATA":[{"SIGN":"I","OPTION":"EQ","LOW":"1","HIGH":""},` &&
                             `{"SIGN":"I","OPTION":"BT","LOW":"2","HIGH":"1"}]}` ).
    _expect_error( iv_name = 'T' iv_value = ls_opt-t_row iv_path = 'T[2]'
                   iv_wire = `{"DATA":[{"LAND1":"DE"},{"LAND1":"DE"}]}` ).
    _expect_error( iv_name = 'T' iv_value = ls_opt-t_row iv_path = 'T[1]/EMAILS[2]'
                   iv_wire = `{"DATA":[{"LAND1":"DE","EMAILS":[{"EMAIL":"a"},{"EMAIL":"a"}]}]}` ).
    _expect_error( iv_name = 'T' iv_value = ls_opt-t_row iv_path = 'T[1]/LAND1'
                   iv_wire = `{"DATA":[{"LAND1":"TOO_LONG"}]}` ).
  ENDMETHOD.


  METHOD untouched_is_kept.
    " Lower case in an upper case field + not allowed fixed value
    DATA(ls_opt) = VALUE ts_opt( t_row = VALUE #( ( land1 = 'de' bdc_mode = '?' ) ) ).
    DATA(lo_value) = _get( iv_name = 'T' iv_value = ls_opt-t_row ).
    DATA(lv_wire) = lo_value->to_wire( REF #( ls_opt-t_row ) ).

    DATA(lr_back) = lo_value->from_wire( lv_wire ).
    ASSIGN lr_back->* TO FIELD-SYMBOL(<lt_row>).
    cl_abap_unit_assert=>assert_equals( act = <lt_row> exp = ls_opt-t_row ).
  ENDMETHOD.


  METHOD not_supported.
    TRY.
        _get( iv_name = 'RAW' iv_value = VALUE xstring( ) ).
        cl_abap_unit_assert=>fail( ).
      CATCH zcx_aqo_ui5 ##NO_HANDLER.
    ENDTRY.
  ENDMETHOD.


  METHOD bad_stored_value.
    DATA ls_opt TYPE ts_opt.
    " Duplicate keys
    TRY.
        _get( iv_name = 'T' iv_value = ls_opt-t_row )->read_stored(
          `{"DATA":[{"LAND1":"DE"},{"LAND1":"DE"}]}` ).
        cl_abap_unit_assert=>fail( ).
      CATCH zcx_aqo_ui5 ##NO_HANDLER.
    ENDTRY.

    " Wrong order in a sorted table is repaired
    DATA(lr_data) = _get( iv_name = 'T' iv_value = ls_opt-t_row )->read_stored(
      `{"DATA":[{"LAND1":"KZ"},{"LAND1":"DE"}]}` ).
    ASSIGN lr_data->* TO FIELD-SYMBOL(<lt_row>).
    ls_opt-t_row = VALUE #( ( land1 = 'DE' ) ( land1 = 'KZ' ) ).
    cl_abap_unit_assert=>assert_equals( act = <lt_row> exp = ls_opt-t_row ).
  ENDMETHOD.


  METHOD meta.
    DATA ls_opt TYPE ts_opt.
    DATA(ls_meta) = _get( iv_name = 'T' iv_value = ls_opt-t_row )->get_meta( ).
    cl_abap_unit_assert=>assert_equals( act = ls_meta-ui_type exp = 'table' ).
    cl_abap_unit_assert=>assert_true( act = ls_meta-unique msg = 'unique' ).

    FIELD-SYMBOLS <lt_column> TYPE zcl_aqo_ui5_value=>tt_meta.
    ASSIGN ls_meta-columns->* TO <lt_column>.
    cl_abap_unit_assert=>assert_equals(
      act = concat_lines_of( table = VALUE string_table( FOR ls_col IN <lt_column> ( |{ ls_col-name }:{ ls_col-ui_type }| ) )
                             sep   = ` ` )
      exp = `LAND1:char LANDX50:char BDC_MODE:char EMAILS:table BUKRS:range MEMO:string ACTIVE:boolean` ).
    cl_abap_unit_assert=>assert_true( act = <lt_column>[ name = 'LAND1' ]-is_key msg = 'key' ).

    " The table field found by eui can be without F4 -> fixed declaration
    cl_abap_unit_assert=>assert_true( NEW zcl_aqo_ui5_value( VALUE #(
      name = 'L' rollname = 'T005T-LAND1' ui_type = 'char' sys_type = 'C' length = 3 ) )->get_meta( )-has_f4 ).
    cl_abap_unit_assert=>assert_bound( <lt_column>[ name = 'BDC_MODE' ]-fixed ).

    cl_abap_unit_assert=>assert_char_cp(
      act = _get( iv_name = 'T' iv_value = ls_opt-t_row )->get_meta_json( )
      exp = '{"name":"T"*"uiType":"table"*"columns":[{"name":"LAND1"*' ).
  ENDMETHOD.


  METHOD rollname.
    DATA ls_opt TYPE ts_opt.
    DATA(lo_value) = _get( iv_name = 'T' iv_value = ls_opt-t_row ).
    cl_abap_unit_assert=>assert_char_cp( act = lo_value->get_rollname( 'T/EMAILS/EMAIL' ) exp = '*-*' ).
    cl_abap_unit_assert=>assert_char_cp( act = lo_value->get_rollname( 'T/BUKRS' )        exp = '*-*' ).
    cl_abap_unit_assert=>assert_char_cp( act = lo_value->get_rollname( 'T/BUKRS/LOW' )    exp = '*-*' ).
    TRY.
        lo_value->get_rollname( 'T/USR02' ).
        cl_abap_unit_assert=>fail( ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals( act = lo_error->mv_status exp = 404 ).
    ENDTRY.
  ENDMETHOD.


  METHOD equal_keys.
    " Order of rows with the same key is important
    DATA lt_row TYPE SORTED TABLE OF ts_row WITH NON-UNIQUE KEY land1.
    lt_row = VALUE #( ( land1 = 'DE' landx50 = '3' )
                      ( land1 = 'DE' landx50 = '1' )
                      ( land1 = 'DE' landx50 = '2' )
                      ( land1 = 'KZ' landx50 = '1' ) ).
    _round_trip( iv_name  = `T_ROW`
                 iv_value = lt_row ).
  ENDMETHOD.


  METHOD mixed_booleans.
    " Old options could have both formats in 1 value
    TYPES:
      BEGIN OF ts_bool,
        active1 TYPE os_boolean,
        active2 TYPE xsdboolean,
        active3 TYPE abap_bool,
        memo    TYPE string,
      END OF ts_bool.
    DATA lt_bool TYPE STANDARD TABLE OF ts_bool WITH DEFAULT KEY.

    DATA(lr_data) = _get( iv_name = `T` iv_value = lt_bool )->read_stored(
      `{"DATA":[{"ACTIVE1":true,"ACTIVE2":"X","ACTIVE3":true,"MEMO":"true"},{"ACTIVE1":"X","ACTIVE2":true,"ACTIVE3":"","MEMO":"{false}"}]}` ).
    FIELD-SYMBOLS <lt_bool> TYPE STANDARD TABLE.
    ASSIGN lr_data->* TO <lt_bool>.
    lt_bool = VALUE #( ( active1 = 'X' active2 = 'X' active3 = 'X' memo = `true` )
                       ( active1 = 'X' active2 = 'X' memo = `{false}` ) ).
    DATA lt_act LIKE lt_bool.
    LOOP AT <lt_bool> ASSIGNING FIELD-SYMBOL(<ls_bool>).
      APPEND INITIAL LINE TO lt_act ASSIGNING FIELD-SYMBOL(<ls_act>).
      MOVE-CORRESPONDING <ls_bool> TO <ls_act>.
    ENDLOOP.
    cl_abap_unit_assert=>assert_equals( act = lt_act exp = lt_bool ).
  ENDMETHOD.
ENDCLASS.
