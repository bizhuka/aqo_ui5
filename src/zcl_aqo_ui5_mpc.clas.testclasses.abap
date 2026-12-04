*"* use this source file for your ABAP unit test classes

CLASS ltc_mpc DEFINITION DEFERRED.
CLASS zcl_aqo_ui5_mpc DEFINITION LOCAL FRIENDS ltc_mpc.

CLASS ltc_mpc DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    METHODS model         FOR TESTING RAISING cx_static_check.
    METHODS property_name FOR TESTING.
ENDCLASS.


CLASS ltc_mpc IMPLEMENTATION.
  METHOD model.
    DATA(lo_model) = NEW /iwbep/cl_mgw_odata_model(
      iv_service_version        = zcl_aqo_ui5_mpc=>mc_version
      iv_service_technical_name = zcl_aqo_ui5_mpc=>mc_service
      iv_model_version          = CONV #( zcl_aqo_ui5_mpc=>mc_version )
      iv_model_technical_name   = zcl_aqo_ui5_mpc=>mc_model ).
    lo_model->set_vocan_model( NEW /iwbep/cl_mgw_vocan_model( ) ).

    DATA(lo_cut) = NEW zcl_aqo_ui5_mpc( ).
    lo_cut->model = lo_model.
    lo_cut->define( ).
    lo_model->check( ).

    DATA(lo_type) = lo_cut->model->get_entity_type( 'Option' ).
    cl_abap_unit_assert=>assert_bound( lo_type->get_property( 'PrevValueCnt' ) ).
    cl_abap_unit_assert=>assert_bound( lo_cut->model->get_entity_type( 'OptionChange' )->get_property( 'SettingsJson' ) ).
    cl_abap_unit_assert=>assert_bound( lo_cut->model->get_entity_type( 'RemoteField' )->get_property( 'SameType' ) ).
    cl_abap_unit_assert=>assert_bound( lo_cut->model->get_entity_type( 'Field' )->get_property( 'CatalogJson' ) ).
  ENDMETHOD.


  METHOD property_name.
    cl_abap_unit_assert=>assert_equals( act = zcl_aqo_ui5_mpc=>get_property_name( 'PREV_VALUE_CNT' ) exp = `PrevValueCnt` ).
    cl_abap_unit_assert=>assert_equals( act = zcl_aqo_ui5_mpc=>get_property_name( 'ID' )             exp = `Id` ).
  ENDMETHOD.
ENDCLASS.
