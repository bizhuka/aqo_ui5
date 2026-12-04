*"* use this source file for your ABAP unit test classes

" ZTAQO_OPTION is replaced by a test double
CLASS ltc_f4 DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    TYPES:
      BEGIN OF ts_row,
        land1 TYPE t005t-land1,
        text  TYPE string,
      END OF ts_row,
      BEGIN OF ts_opt,
        bukrs     TYPE t001-bukrs,
        land1     TYPE t005t-land1,
        r_bukrs   TYPE RANGE OF t001-bukrs,
        t_row     TYPE STANDARD TABLE OF ts_row WITH DEFAULT KEY,
        impl      TYPE zsaqo_f4-badi_class_impl,
        some_text TYPE string,
      END OF ts_opt.

    CLASS-DATA go_env TYPE REF TO if_osql_test_environment.

    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup RAISING cx_static_check.

    METHODS _get
      IMPORTING iv_path      TYPE string
      RETURNING VALUE(ro_f4) TYPE REF TO zcl_aqo_ui5_f4
      RAISING   cx_static_check.

    METHODS company_code FOR TESTING RAISING cx_static_check.
    METHODS country      FOR TESTING RAISING cx_static_check.
    METHODS range        FOR TESTING RAISING cx_static_check.
    METHODS badi         FOR TESTING RAISING cx_static_check.
    METHODS no_help      FOR TESTING RAISING cx_static_check.
    METHODS unknown_path FOR TESTING RAISING cx_static_check.
ENDCLASS.


CLASS ltc_f4 IMPLEMENTATION.
  METHOD class_setup.
    go_env = cl_osql_test_environment=>create( VALUE #( ( 'ZTAQO_OPTION' ) ) ).
  ENDMETHOD.


  METHOD class_teardown.
    go_env->destroy( ).
  ENDMETHOD.


  METHOD setup.
    DATA ls_opt   TYPE ts_opt.
    DATA lt_field TYPE zcl_aqo_helper=>tt_field_value.

    DATA(lo_struc) = CAST cl_abap_structdescr( cl_abap_typedescr=>describe_by_data( ls_opt ) ).
    LOOP AT lo_struc->components ASSIGNING FIELD-SYMBOL(<ls_comp>).
      ASSIGN COMPONENT <ls_comp>-name OF STRUCTURE ls_opt TO FIELD-SYMBOL(<lv_value>).
      DATA(ls_field) = VALUE zcl_aqo_helper=>ts_field_value(
        value = VALUE #( ( h_value = zcl_eui_conv=>to_json( <lv_value> ) ) ) ).
      ls_field-field_desc = zcl_eui_type=>get_field_desc( iv_field_name = <ls_comp>-name
                                                          iv_data       = <lv_value> ).
      " EUI looks for any suitable field
      ls_field-rollname = SWITCH #( <ls_comp>-name
                                    WHEN 'BUKRS' OR 'R_BUKRS' THEN 'T001-BUKRS'
                                    WHEN 'LAND1' THEN 'T005T-LAND1'
                                    WHEN 'IMPL'  THEN 'ZSAQO_F4-BADI_CLASS_IMPL'
                                    ELSE ls_field-rollname ).
      INSERT ls_field INTO TABLE lt_field.
    ENDLOOP.

    DATA lt_db TYPE STANDARD TABLE OF ztaqo_option.
    APPEND VALUE #( package_id = '$AQO_UI5'
                    option_id  = 'IF_HTTP_EXTENSION' ) TO lt_db ASSIGNING FIELD-SYMBOL(<ls_db>).
    CALL TRANSFORMATION id SOURCE field_opt = lt_field
                           RESULT XML <ls_db>-fields.
    go_env->clear_doubles( ).
    go_env->insert_test_data( lt_db ).
  ENDMETHOD.


  METHOD _get.
    ro_f4 = NEW #( io_option = zcl_aqo_ui5_option=>open( iv_package_id = '$AQO_UI5'
                                                         iv_option_id  = 'IF_HTTP_EXTENSION' )
                   iv_path   = iv_path ).
  ENDMETHOD.


  METHOD company_code.
    DATA(lo_f4) = _get( `BUKRS` ).
    DATA(lt_help) = lo_f4->get_helps( ).
    cl_abap_unit_assert=>assert_not_initial( lt_help ).
    cl_abap_unit_assert=>assert_equals( act = lt_help[ 1 ]-return_column exp = `BUKRS` ).
    cl_abap_unit_assert=>assert_true( xsdbool( lines( lt_help[ 1 ]-t_column ) > 1 ) ).

    SELECT MAX( bukrs ) FROM t001 INTO @DATA(lv_bukrs).
    DATA(ls_rows) = lo_f4->get_rows( iv_help_id = lt_help[ 1 ]-help_id
                                     it_filter  = VALUE #( ( name = `BUKRS` value = lv_bukrs ) ) ).
    cl_abap_unit_assert=>assert_equals( act = lines( ls_rows-t_row ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = ls_rows-t_row[ 1 ]-value exp = CONV string( lv_bukrs ) ).

    " Row limit
    ls_rows = lo_f4->get_rows( iv_help_id  = lt_help[ 1 ]-help_id
                               iv_max_rows = 1 ).
    cl_abap_unit_assert=>assert_equals( act = lines( ls_rows-t_row ) exp = 1 ).

    TRY.
        lo_f4->get_rows( `CH-DEBIA` ).
        cl_abap_unit_assert=>fail( ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals( act = lo_error->mv_status exp = 404 ).
    ENDTRY.
  ENDMETHOD.


  METHOD country.
    DATA(lo_f4) = _get( `LAND1` ).
    DATA(lt_help) = lo_f4->get_helps( ).
    cl_abap_unit_assert=>assert_not_initial( lt_help ).

    " Pattern + lower case
    DATA(ls_rows) = lo_f4->get_rows( iv_help_id = lt_help[ 1 ]-help_id
                                     it_filter  = VALUE #( ( name = lt_help[ 1 ]-return_column value = `de*` ) ) ).
    cl_abap_unit_assert=>assert_true( xsdbool( line_exists( ls_rows-t_row[ value = `DE` ] ) ) ).
    cl_abap_unit_assert=>assert_false( xsdbool( line_exists( ls_rows-t_row[ value = `KZ` ] ) ) ).
    cl_abap_unit_assert=>assert_char_cp( act = ls_rows-t_row[ value = `DE` ]-cells exp = `*"#DE"*` ).
  ENDMETHOD.


  METHOD range.
    cl_abap_unit_assert=>assert_not_initial( _get( `R_BUKRS` )->get_helps( ) ).
  ENDMETHOD.


  METHOD badi.
    DATA(lo_f4) = _get( `IMPL` ).
    DATA(lt_help) = lo_f4->get_helps( ).
    cl_abap_unit_assert=>assert_equals( act = lt_help[ 1 ]-help_id exp = zcl_aqo_ui5_f4=>mc_badi_f4 ).
    DATA(ls_rows) = lo_f4->get_rows( zcl_aqo_ui5_f4=>mc_badi_f4 ).
    cl_abap_unit_assert=>assert_not_initial( ls_rows-t_row ).
  ENDMETHOD.


  METHOD no_help.
    cl_abap_unit_assert=>assert_initial( _get( `SOME_TEXT` )->get_helps( ) ).
    cl_abap_unit_assert=>assert_initial( _get( `T_ROW/TEXT` )->get_helps( ) ).
  ENDMETHOD.


  METHOD unknown_path.
    LOOP AT VALUE string_table( ( `USR02/BNAME` ) ( `T_ROW` ) ( `T_ROW/BNAME` ) ( `` ) ) INTO DATA(lv_path).
      TRY.
          _get( lv_path ).
          cl_abap_unit_assert=>fail( lv_path ).
        CATCH zcx_aqo_ui5 INTO DATA(lo_error).
          cl_abap_unit_assert=>assert_equals( act = lo_error->mv_status exp = 404 ).
      ENDTRY.
    ENDLOOP.
  ENDMETHOD.
ENDCLASS.
