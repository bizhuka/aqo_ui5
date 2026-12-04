*&---------------------------------------------------------------------*
*& Registers & activates the OData service of the AQO web editor.
*& Run it once after installation (the 2nd run changes nothing)
*&---------------------------------------------------------------------*
REPORT zaqo_ui5_setup.

PARAMETERS:
  p_pack  TYPE devclass DEFAULT '$AQO_UI5' OBLIGATORY,
  " Only for transportable packages
  p_trkor TYPE trkorr,
  p_test  AS CHECKBOX DEFAULT 'X'.


CLASS lcl_main DEFINITION FINAL.
  PUBLIC SECTION.
    METHODS run.

  PRIVATE SECTION.
    METHODS _register
      RAISING cx_static_check.
    METHODS _activate
      RAISING cx_static_check.
ENDCLASS.


CLASS lcl_main IMPLEMENTATION.
  METHOD run.
    TRY.
        _register( ).
        _activate( ).
      CATCH cx_static_check INTO DATA(lo_error).
        ROLLBACK WORK.
        WHILE lo_error IS BOUND.
          WRITE / lo_error->get_text( ) COLOR COL_NEGATIVE.
          IF lo_error->previous IS NOT INSTANCE OF cx_static_check.
            EXIT.
          ENDIF.
          lo_error ?= lo_error->previous.
        ENDWHILE.
    ENDTRY.
  ENDMETHOD.


  METHOD _register.
    DATA lo_register TYPE REF TO /iwbep/if_register_mdl_service.
    lo_register = NEW /iwbep/cl_register_mdl_service( ).
    lo_register->check_service(
      EXPORTING iv_data_provider_class  = 'ZCL_AQO_UI5_DPC'
                iv_model_provider_class = 'ZCL_AQO_UI5_MPC'
      IMPORTING et_services             = DATA(lt_service) ).
    IF lt_service IS NOT INITIAL.
      WRITE / |Backend service { zcl_aqo_ui5_mpc=>mc_service }: already registered|.
      RETURN.
    ENDIF.

    IF p_test = abap_true.
      WRITE / |Backend service { zcl_aqo_ui5_mpc=>mc_service }: will be registered in { p_pack }|.
      RETURN.
    ENDIF.

    DATA(lv_package) = p_pack.
    DATA(lv_trkorr)  = p_trkor.
    lo_register->register_service(
      EXPORTING iv_service_technical_name = zcl_aqo_ui5_mpc=>mc_service
                iv_service_version        = zcl_aqo_ui5_mpc=>mc_version
                iv_service_external_name  = CONV #( zcl_aqo_ui5_mpc=>mc_service )
                iv_model_technical_name   = zcl_aqo_ui5_mpc=>mc_model
                iv_model_version          = CONV #( zcl_aqo_ui5_mpc=>mc_version )
                iv_model_provider_class   = 'ZCL_AQO_UI5_MPC'
                iv_data_provider_class    = 'ZCL_AQO_UI5_DPC'
                iv_proj_description       = 'ABAP Quick Options'
                iv_model_description      = 'ABAP Quick Options'
                iv_service_description    = 'ABAP Quick Options'
      CHANGING  cv_transport              = lv_trkorr
                cv_package                = lv_package ).
    COMMIT WORK AND WAIT.
    WRITE / |Backend service { zcl_aqo_ui5_mpc=>mc_service }: registered| COLOR COL_POSITIVE.
  ENDMETHOD.


  METHOD _activate.
    DATA(lo_activation) = /iwfnd/cl_mgw_activation_api=>get_instance( ).
    DATA lv_active TYPE abap_bool.
    TRY.
        lo_activation->is_active(
          EXPORTING iv_service_name    = CONV #( zcl_aqo_ui5_mpc=>mc_service )
                    iv_service_version = CONV #( zcl_aqo_ui5_mpc=>mc_version )
          IMPORTING ev_active          = lv_active ).
      CATCH /iwfnd/cx_med_remote.
        CLEAR lv_active.
    ENDTRY.
    IF lv_active = abap_true.
      WRITE / |Gateway service { zcl_aqo_ui5_mpc=>mc_service }: already active|.
      RETURN.
    ENDIF.

    IF p_test = abap_true.
      WRITE / |Gateway service { zcl_aqo_ui5_mpc=>mc_service }: will be activated in { p_pack }|.
      RETURN.
    ENDIF.

    " Gateway is in the same system
    lo_activation->activate_service(
      EXPORTING iv_service_name    = CONV #( zcl_aqo_ui5_mpc=>mc_service )
                iv_service_version = CONV #( zcl_aqo_ui5_mpc=>mc_version )
                iv_system_alias    = space
                iv_process_mode    = /iwfnd/if_mgw_core_types=>gcs_process_mode-co_deployed_only
                iv_package         = p_pack
                iv_transport       = p_trkor
      IMPORTING ev_tech_service_name = DATA(lv_name) ).
    COMMIT WORK AND WAIT.
    WRITE / |Gateway service { lv_name }: activated| COLOR COL_POSITIVE.
  ENDMETHOD.
ENDCLASS.


START-OF-SELECTION.
  NEW lcl_main( )->run( ).
