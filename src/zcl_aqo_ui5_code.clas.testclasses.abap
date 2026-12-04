*"* use this source file for your ABAP unit test classes

" Uses demo objects of AQO
CLASS ltc_code DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    METHODS link_to_method  FOR TESTING.
    METHODS link_to_program FOR TESTING.
    METHODS no_code         FOR TESTING.
    METHODS usages          FOR TESTING.
ENDCLASS.


CLASS ltc_code IMPLEMENTATION.
  METHOD link_to_method.
    cl_abap_unit_assert=>assert_char_cp(
      act = zcl_aqo_ui5_code=>get_adt_url( iv_program = 'ZCL_AQO_TESTER================CP'
                                           iv_include = 'ZCL_AQO_TESTER================CM001'
                                           iv_line    = 2 )
      exp = |adt://{ sy-sysid }/sap/bc/adt/oo/classes/zcl_aqo_tester/source/main##start=*| ).
  ENDMETHOD.


  METHOD link_to_program.
    cl_abap_unit_assert=>assert_char_cp(
      act = zcl_aqo_ui5_code=>get_adt_url( iv_include = 'ZAQO_TESTER'
                                           iv_line    = 7 )
      exp = |adt://{ sy-sysid }/sap/bc/adt/programs/programs/zaqo_tester/source/main##start=7*| ).
  ENDMETHOD.


  METHOD no_code.
    cl_abap_unit_assert=>assert_initial( zcl_aqo_ui5_code=>get_adt_url( iv_include = 'ZAQO_NOT_EXISTING' ) ).
    cl_abap_unit_assert=>assert_initial( zcl_aqo_ui5_code=>get_adt_url( iv_include = '' ) ).
  ENDMETHOD.


  METHOD usages.
    DATA(lt_usage) = zcl_aqo_ui5_code=>get_usages( VALUE #( package_id = '$AQO_DEMO'
                                                            option_id  = 'DEFAULT' ) ).
    cl_abap_unit_assert=>assert_not_initial( lt_usage ).
    cl_abap_unit_assert=>assert_false( xsdbool( line_exists( lt_usage[ program = `ZCL_AQO_OPTION` ] ) ) ).
    cl_abap_unit_assert=>assert_equals( act = lt_usage[ 1 ]-position exp = 1 ).
    cl_abap_unit_assert=>assert_char_cp( act = lt_usage[ program = `ZAQO_TESTER` ]-adt_url exp = `adt://*` ).
  ENDMETHOD.
ENDCLASS.
