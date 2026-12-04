*"* use this source file for your ABAP unit test classes

" No RFC calls in the tests: RFCDES is replaced by a test double, the remote option is a local XML
CLASS ltc_remote DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    CLASS-DATA go_env TYPE REF TO if_osql_test_environment.

    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup.

    METHODS _field
      IMPORTING iv_name         TYPE csequence
                iv_value        TYPE any
                iv_changed      TYPE d DEFAULT '20200101'
      RETURNING VALUE(rs_field) TYPE zcl_aqo_helper=>ts_field_value
      RAISING   cx_static_check.
    METHODS _compare
      IMPORTING it_local        TYPE zcl_aqo_helper=>tt_field_value
                it_remote       TYPE zcl_aqo_helper=>tt_field_value
      RETURNING VALUE(rt_field) TYPE zcl_aqo_ui5_remote=>tt_field
      RAISING   cx_static_check.

    METHODS destinations     FOR TESTING.
    METHODS wrong_connection FOR TESTING.
    METHODS compare          FOR TESTING RAISING cx_static_check.
    METHODS other_type       FOR TESTING RAISING cx_static_check.
    METHODS wrong_value      FOR TESTING RAISING cx_static_check.
ENDCLASS.


CLASS ltc_remote IMPLEMENTATION.
  METHOD class_setup.
    go_env = cl_osql_test_environment=>create( VALUE #( ( 'RFCDES' ) ( 'RFCDOC' ) ) ).
  ENDMETHOD.


  METHOD class_teardown.
    go_env->destroy( ).
  ENDMETHOD.


  METHOD setup.
    go_env->clear_doubles( ).
    DATA lt_dest TYPE STANDARD TABLE OF rfcdes.
    lt_dest = VALUE #( ( rfcdest = 'B_ABAP' rfctype = '3' )
                       ( rfcdest = 'A_ABAP' rfctype = '3' )
                       ( rfcdest = 'HTTP'   rfctype = 'G' ) ).
    go_env->insert_test_data( lt_dest ).
    DATA lt_text TYPE STANDARD TABLE OF rfcdoc.
    lt_text = VALUE #( ( rfcdest = 'A_ABAP' rfclang = sy-langu rfcdoc1 = 'Text' ) ).
    go_env->insert_test_data( lt_text ).
  ENDMETHOD.


  METHOD _field.
    rs_field = VALUE #( value = VALUE #( ( changed = iv_changed
                                           login   = 'USER'
                                           h_value = zcl_eui_conv=>to_json( iv_value ) ) ) ).
    rs_field-field_desc = zcl_eui_type=>get_field_desc( iv_field_name = iv_name
                                                        iv_data       = iv_value ).
  ENDMETHOD.


  METHOD _compare.
    DATA(ls_option) = VALUE zcl_aqo_ui5_remote=>ts_option( system = `XXX/100` ).
    CALL TRANSFORMATION id SOURCE field_opt = it_remote
                           RESULT XML ls_option-fields.
    rt_field = zcl_aqo_ui5_remote=>compare( is_option      = ls_option
                                            iv_destination = 'A_ABAP'
                                            is_db_key      = VALUE #( package_id = '$AQO_UI5' option_id = 'UNIT_TEST' )
                                            it_local       = it_local ).
  ENDMETHOD.


  METHOD destinations.
    cl_abap_unit_assert=>assert_equals(
      act = zcl_aqo_ui5_remote=>get_destinations( )
      exp = VALUE zcl_aqo_ui5_remote=>tt_destination( ( destination = `A_ABAP` text = `Text` )
                                                      ( destination = `B_ABAP` ) ) ).
  ENDMETHOD.


  METHOD wrong_connection.
    LOOP AT VALUE string_table( ( `HTTP` ) ( `OTHER` ) ( `NONE` ) ( `BACK` ) ( `` ) ) INTO DATA(lv_dest).
      TRY.
          zcl_aqo_ui5_remote=>read( iv_destination = lv_dest
                                    is_db_key      = VALUE #( package_id = '$AQO_UI5' option_id = 'UNIT_TEST' ) ).
          cl_abap_unit_assert=>fail( lv_dest ).
        CATCH zcx_aqo_ui5 INTO DATA(lo_error).
          cl_abap_unit_assert=>assert_equals( act = lo_error->mv_status exp = 404 ).
      ENDTRY.
    ENDLOOP.
  ENDMETHOD.


  METHOD compare.
    DATA lv_old TYPE text30 VALUE 'Old'.
    DATA lv_new TYPE text30 VALUE 'New'.
    DATA(lt_field) = _compare( it_local  = VALUE #( ( _field( iv_name = 'BOTH'  iv_value = lv_new ) )
                                                    ( _field( iv_name = 'LOCAL' iv_value = lv_new ) ) )
                               it_remote = VALUE #( ( _field( iv_name = 'BOTH'   iv_value = lv_old iv_changed = '20210203' ) )
                                                    ( _field( iv_name = 'REMOTE' iv_value = lv_old ) ) ) ).
    cl_abap_unit_assert=>assert_equals(
      act = concat_lines_of( table = VALUE string_table( FOR ls_field IN lt_field
                                       ( |{ ls_field-name }/{ ls_field-in_local }/{ ls_field-in_remote }/{ ls_field-value_json }| ) )
                             sep   = ` ` )
      exp = `BOTH/X/X/{"DATA":"Old"} LOCAL/X//{"DATA":""} REMOTE//X/{"DATA":"Old"}` ).
    cl_abap_unit_assert=>assert_true( lt_field[ 1 ]-same_type ).
    cl_abap_unit_assert=>assert_equals( act = lt_field[ 1 ]-changed exp = `2021-02-03` ).
    cl_abap_unit_assert=>assert_equals( act = lt_field[ 1 ]-system  exp = `XXX/100` ).
    cl_abap_unit_assert=>assert_not_initial( lt_field[ 3 ]-meta_json ).
  ENDMETHOD.


  METHOD other_type.
    DATA lv_local  TYPE text30 VALUE 'Text'.
    DATA lv_remote TYPE text10 VALUE 'Text'.
    DATA(lt_field) = _compare( it_local  = VALUE #( ( _field( iv_name = 'FIELD' iv_value = lv_local ) ) )
                               it_remote = VALUE #( ( _field( iv_name = 'FIELD' iv_value = lv_remote ) ) ) ).
    cl_abap_unit_assert=>assert_equals( act = lt_field[ 1 ]-value_json exp = `{"DATA":"Text"}` ).
    cl_abap_unit_assert=>assert_false( lt_field[ 1 ]-same_type ).
  ENDMETHOD.


  METHOD wrong_value.
    DATA lv_local  TYPE i VALUE 1.
    DATA lv_remote TYPE text10 VALUE 'Text'.
    DATA(lt_field) = _compare( it_local  = VALUE #( ( _field( iv_name = 'FIELD' iv_value = lv_local ) ) )
                               it_remote = VALUE #( ( _field( iv_name = 'FIELD' iv_value = lv_remote ) ) ) ).
    cl_abap_unit_assert=>assert_not_initial( lt_field[ 1 ]-error ).
  ENDMETHOD.
ENDCLASS.
