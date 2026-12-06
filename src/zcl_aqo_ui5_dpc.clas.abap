"! OData data provider of ZAQO_UI5_SRV
CLASS zcl_aqo_ui5_dpc DEFINITION
  PUBLIC
  INHERITING FROM /iwbep/cl_mgw_push_abs_data
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    METHODS /iwbep/if_mgw_appl_srv_runtime~get_entityset REDEFINITION.
    METHODS /iwbep/if_mgw_appl_srv_runtime~get_entity    REDEFINITION.
    METHODS /iwbep/if_mgw_appl_srv_runtime~create_entity REDEFINITION.

  PROTECTED SECTION.
    METHODS check_subscription_authority REDEFINITION.

  PRIVATE SECTION.
    " Simple values of filters & keys
    TYPES:
      BEGIN OF ts_param,
        package_id   TYPE string,
        option_id    TYPE string,
        name         TYPE string,
        path         TYPE string,
        help_id      TYPE string,
        search_value TYPE string,
        filters_json TYPE string,
        destination  TYPE string,
      END OF ts_param.

    METHODS _get_param
      IMPORTING it_filter       TYPE /iwbep/t_mgw_select_option OPTIONAL
                it_key          TYPE /iwbep/t_mgw_name_value_pair OPTIONAL
      RETURNING VALUE(rs_param) TYPE ts_param.

    METHODS _read_set
      IMPORTING iv_set         TYPE string
                is_param       TYPE ts_param
                iv_top         TYPE i
      RETURNING VALUE(rr_data) TYPE REF TO data
      RAISING   zcx_aqo_ui5.
    METHODS _read_options
      IMPORTING is_param         TYPE ts_param
      RETURNING VALUE(rt_option) TYPE zcl_aqo_ui5_option=>tt_option
      RAISING   zcx_aqo_ui5.
    METHODS _read_value_helps
      IMPORTING is_param       TYPE ts_param
      RETURNING VALUE(rt_help) TYPE zcl_aqo_ui5_mpc=>tt_value_help
      RAISING   zcx_aqo_ui5.
    METHODS _read_value_help_rows
      IMPORTING is_param      TYPE ts_param
                iv_top        TYPE i
      RETURNING VALUE(rt_row) TYPE zcl_aqo_ui5_mpc=>tt_value_help_row
      RAISING   zcx_aqo_ui5.
    METHODS _save
      CHANGING cs_change TYPE zcl_aqo_ui5_mpc=>ts_option_change
      RAISING  zcx_aqo_ui5.
    METHODS _open
      IMPORTING is_param         TYPE ts_param
      RETURNING VALUE(ro_option) TYPE REF TO zcl_aqo_ui5_option
      RAISING   zcx_aqo_ui5.

    METHODS _raise
      IMPORTING io_error TYPE REF TO zcx_aqo_ui5
      RAISING   /iwbep/cx_mgw_busi_exception.
    METHODS _raise_unknown_set
      IMPORTING iv_set TYPE string
      RAISING   zcx_aqo_ui5.
ENDCLASS.



CLASS zcl_aqo_ui5_dpc IMPLEMENTATION.

  METHOD /iwbep/if_mgw_appl_srv_runtime~get_entityset.
    FIELD-SYMBOLS <lt_data> TYPE STANDARD TABLE.
    TRY.
        DATA(lr_data) = _read_set( iv_set   = iv_entity_set_name
                                   is_param = _get_param( it_filter = it_filter_select_options
                                                          it_key    = it_key_tab )
                                   iv_top   = is_paging-top ).
        ASSIGN lr_data->* TO <lt_data>.
        copy_data_to_ref( EXPORTING is_data = <lt_data>
                          CHANGING  cr_data = er_entityset ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        _raise( lo_error ).
    ENDTRY.
  ENDMETHOD.


  METHOD /iwbep/if_mgw_appl_srv_runtime~get_entity.
    TRY.
        DATA(ls_param) = _get_param( it_key = it_key_tab ).
        CASE iv_entity_set_name.
          WHEN zcl_aqo_ui5_mpc=>mc_set-settings.
            copy_data_to_ref( EXPORTING is_data = zcl_aqo_ui5_option=>get_settings( )
                              CHANGING  cr_data = er_entity ).

          WHEN zcl_aqo_ui5_mpc=>mc_set-options.
            copy_data_to_ref( EXPORTING is_data = _open( ls_param )->get_header( )
                              CHANGING  cr_data = er_entity ).

          WHEN zcl_aqo_ui5_mpc=>mc_set-fields.
            DATA(lt_field) = _open( ls_param )->get_fields( ).
            DATA(ls_field) = VALUE #( lt_field[ name = ls_param-name ] OPTIONAL ).
            IF ls_field IS INITIAL.
              RAISE EXCEPTION TYPE zcx_aqo_ui5
                EXPORTING
                  iv_text   = |{ 'Unknown field'(unf) } { ls_param-name }|
                  iv_status = zcx_aqo_ui5=>mc_status-not_found.
            ENDIF.
            copy_data_to_ref( EXPORTING is_data = ls_field
                              CHANGING  cr_data = er_entity ).

          WHEN OTHERS.
            _raise_unknown_set( iv_entity_set_name ).
        ENDCASE.
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        _raise( lo_error ).
    ENDTRY.
  ENDMETHOD.


  METHOD /iwbep/if_mgw_appl_srv_runtime~create_entity.
    DATA ls_change   TYPE zcl_aqo_ui5_mpc=>ts_option_change.
    DATA ls_deletion TYPE zcl_aqo_ui5_mpc=>ts_option_deletion.
    TRY.
        CASE iv_entity_set_name.
          WHEN zcl_aqo_ui5_mpc=>mc_set-option_changes.
            io_data_provider->read_entry_data( IMPORTING es_data = ls_change ).
            _save( CHANGING cs_change = ls_change ).
            copy_data_to_ref( EXPORTING is_data = ls_change
                              CHANGING  cr_data = er_entity ).

          WHEN zcl_aqo_ui5_mpc=>mc_set-option_deletions.
            io_data_provider->read_entry_data( IMPORTING es_data = ls_deletion ).
            DATA(lo_option) = zcl_aqo_ui5_option=>open( iv_package_id = ls_deletion-package_id
                                                        iv_option_id  = ls_deletion-option_id ).
            ls_deletion-info = lo_option->delete_option( iv_version = ls_deletion-version
                                                         iv_task    = ls_deletion-task ).
            copy_data_to_ref( EXPORTING is_data = ls_deletion
                              CHANGING  cr_data = er_entity ).

          WHEN OTHERS.
            _raise_unknown_set( iv_entity_set_name ).
        ENDCASE.
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        _raise( lo_error ).
    ENDTRY.
  ENDMETHOD.


  METHOD check_subscription_authority.
    RAISE EXCEPTION TYPE /iwbep/cx_mgw_not_impl_exc
      EXPORTING
        textid = /iwbep/cx_mgw_not_impl_exc=>method_not_implemented
        method = 'CHECK_SUBSCRIPTION_AUTHORITY'.
  ENDMETHOD.


  METHOD _get_param.
    DATA(lo_struc) = CAST cl_abap_structdescr( cl_abap_typedescr=>describe_by_data( rs_param ) ).
    LOOP AT lo_struc->components ASSIGNING FIELD-SYMBOL(<ls_comp>).
      ASSIGN COMPONENT <ls_comp>-name OF STRUCTURE rs_param TO FIELD-SYMBOL(<lv_value>).
      DATA(lv_name) = zcl_aqo_ui5_mpc=>get_property_name( <ls_comp>-name ).

      READ TABLE it_key ASSIGNING FIELD-SYMBOL(<ls_key>) WITH KEY name = lv_name.
      IF sy-subrc = 0.
        <lv_value> = <ls_key>-value.
        CONTINUE.
      ENDIF.

      READ TABLE it_filter ASSIGNING FIELD-SYMBOL(<ls_filter>) WITH KEY property = lv_name.
      IF sy-subrc = 0.
        <lv_value> = VALUE #( <ls_filter>-select_options[ sign = 'I' option = 'EQ' ]-low OPTIONAL ).
      ENDIF.
    ENDLOOP.
  ENDMETHOD.


  METHOD _open.
    ro_option = zcl_aqo_ui5_option=>open( iv_package_id = is_param-package_id
                                          iv_option_id  = is_param-option_id ).
  ENDMETHOD.


  METHOD _read_set.
    CASE iv_set.
      WHEN zcl_aqo_ui5_mpc=>mc_set-settings.
        TYPES tt_settings TYPE STANDARD TABLE OF zcl_aqo_ui5_option=>ts_settings WITH EMPTY KEY.
        rr_data = NEW tt_settings( ( zcl_aqo_ui5_option=>get_settings( ) ) ).

      WHEN zcl_aqo_ui5_mpc=>mc_set-options.
        rr_data = NEW zcl_aqo_ui5_option=>tt_option( _read_options( is_param ) ).

      WHEN zcl_aqo_ui5_mpc=>mc_set-fields.
        rr_data = NEW zcl_aqo_ui5_option=>tt_field( _open( is_param )->get_fields( ) ).

      WHEN zcl_aqo_ui5_mpc=>mc_set-history.
        rr_data = NEW zcl_aqo_ui5_option=>tt_history( _open( is_param )->get_history( is_param-name ) ).

      WHEN zcl_aqo_ui5_mpc=>mc_set-transport_tasks.
        rr_data = NEW zcl_aqo_ui5_option=>tt_task( _open( is_param )->get_tasks( ) ).

      WHEN zcl_aqo_ui5_mpc=>mc_set-transports.
        rr_data = NEW zcl_aqo_ui5_option=>tt_transport( _open( is_param )->get_transports( ) ).

      WHEN zcl_aqo_ui5_mpc=>mc_set-usages.
        rr_data = NEW zcl_aqo_ui5_code=>tt_usage( _open( is_param )->get_usages( ) ).

      WHEN zcl_aqo_ui5_mpc=>mc_set-destinations.
        " The same rights as for an option
        zcl_aqo_ui5_option=>get_settings( ).
        rr_data = NEW zcl_aqo_ui5_remote=>tt_destination( zcl_aqo_ui5_remote=>get_destinations( ) ).

      WHEN zcl_aqo_ui5_mpc=>mc_set-remote_fields.
        rr_data = NEW zcl_aqo_ui5_remote=>tt_field( _open( is_param )->get_remote_fields( is_param-destination ) ).

      WHEN zcl_aqo_ui5_mpc=>mc_set-value_helps.
        rr_data = NEW zcl_aqo_ui5_mpc=>tt_value_help( _read_value_helps( is_param ) ).

      WHEN zcl_aqo_ui5_mpc=>mc_set-value_help_rows.
        rr_data = NEW zcl_aqo_ui5_mpc=>tt_value_help_row( _read_value_help_rows( is_param = is_param
                                                                                 iv_top   = iv_top ) ).
      WHEN OTHERS.
        _raise_unknown_set( iv_set ).
    ENDCASE.
  ENDMETHOD.


  METHOD _read_options.
    " 1 option by filter, because namespaces with / are not possible in the path of URL
    IF is_param-package_id IS NOT INITIAL AND is_param-option_id IS NOT INITIAL.
      rt_option = VALUE #( ( _open( is_param )->get_header( ) ) ).
    ELSE.
      rt_option = zcl_aqo_ui5_option=>get_list( is_param-search_value ).
    ENDIF.
  ENDMETHOD.


  METHOD _read_value_helps.
    DATA(lo_f4) = NEW zcl_aqo_ui5_f4( io_option = _open( is_param )
                                      iv_path   = is_param-path ).
    LOOP AT lo_f4->get_helps( ) ASSIGNING FIELD-SYMBOL(<ls_help>).
      APPEND VALUE #( package_id    = is_param-package_id
                      option_id     = is_param-option_id
                      path          = is_param-path
                      help_id       = <ls_help>-help_id
                      text          = <ls_help>-text
                      return_column = <ls_help>-return_column
                      columns_json  = /ui2/cl_json=>serialize( data        = <ls_help>-t_column
                                                               pretty_name = /ui2/cl_json=>pretty_mode-camel_case ) ) TO rt_help.
    ENDLOOP.
  ENDMETHOD.


  METHOD _read_value_help_rows.
    DATA lt_filter TYPE zcl_aqo_ui5_f4=>tt_filter.
    IF is_param-filters_json IS NOT INITIAL.
      TRY.
          CALL TRANSFORMATION id SOURCE XML is_param-filters_json
                                 RESULT data = lt_filter.
        CATCH cx_root INTO DATA(lo_error) ##CATCH_ALL.
          RAISE EXCEPTION TYPE zcx_aqo_ui5 EXPORTING previous = lo_error.
      ENDTRY.
    ENDIF.

    DATA(lo_f4) = NEW zcl_aqo_ui5_f4( io_option = _open( is_param )
                                      iv_path   = is_param-path ).
    DATA(ls_rows) = lo_f4->get_rows( iv_help_id  = is_param-help_id
                                     it_filter   = lt_filter
                                     iv_max_rows = COND #( WHEN iv_top BETWEEN 1 AND zcl_aqo_ui5_f4=>mc_max_rows
                                                           THEN iv_top
                                                           ELSE zcl_aqo_ui5_f4=>mc_max_rows ) ).
    LOOP AT ls_rows-t_row ASSIGNING FIELD-SYMBOL(<ls_row>).
      APPEND VALUE #( package_id = is_param-package_id
                      option_id  = is_param-option_id
                      path       = is_param-path
                      help_id    = is_param-help_id
                      position   = sy-tabix
                      value      = <ls_row>-value
                      cells_json = <ls_row>-cells
                      more       = ls_rows-more ) TO rt_row.
    ENDLOOP.
  ENDMETHOD.


  METHOD _save.
    DATA(ls_change) = CORRESPONDING zcl_aqo_ui5_option=>ts_change( cs_change ).
    TRY.
        IF cs_change-fields_json IS NOT INITIAL.
          CALL TRANSFORMATION id SOURCE XML cs_change-fields_json
                                 RESULT data = ls_change-t_value.
        ENDIF.
        IF cs_change-settings_json IS NOT INITIAL.
          " {"DATA":[settings],"ORDER":[names]}
          CALL TRANSFORMATION id SOURCE XML cs_change-settings_json
                                 RESULT data  = ls_change-t_setting
                                        order = ls_change-field_order.
        ENDIF.
      CATCH cx_root INTO DATA(lo_error) ##CATCH_ALL.
        RAISE EXCEPTION TYPE zcx_aqo_ui5 EXPORTING previous = lo_error.
    ENDTRY.

    DATA(lo_option) = zcl_aqo_ui5_option=>open( iv_package_id = cs_change-package_id
                                                iv_option_id  = cs_change-option_id ).
    cs_change-info = lo_option->save_changes( ls_change ).

    " From the database
    DATA(ls_header) = zcl_aqo_ui5_option=>open( iv_package_id = cs_change-package_id
                                                iv_option_id  = cs_change-option_id )->get_header( ).
    cs_change-version        = ls_header-version.
    cs_change-description    = ls_header-description.
    cs_change-prev_value_cnt = ls_header-prev_value_cnt.
    cs_change-menu_mode      = ls_header-menu_mode.
    CLEAR: cs_change-fields_json,
           cs_change-settings_json.
  ENDMETHOD.


  METHOD _raise.
    DATA lo_container TYPE REF TO /iwbep/if_message_container.
    IF mo_context IS BOUND.
      lo_container = /iwbep/if_mgw_conv_srv_runtime~get_message_container( ).
    ELSE. " Unit test
      lo_container = /iwbep/cl_mgw_msg_container=>get_mgw_msg_container( ).
      lo_container->reset( ).
    ENDIF.
    LOOP AT io_error->mt_message ASSIGNING FIELD-SYMBOL(<ls_message>).
      lo_container->add_message_text_only( iv_msg_type           = 'E'
                                           iv_msg_text           = CONV #( <ls_message>-text )
                                           iv_is_leading_message = xsdbool( sy-tabix = 1 )
                                           iv_message_target     = <ls_message>-path ).
    ENDLOOP.

    RAISE EXCEPTION TYPE /iwbep/cx_mgw_busi_exception
      EXPORTING
        textid            = /iwbep/cx_mgw_busi_exception=>business_error
        message_container = lo_container
        http_status_code  = CONV #( io_error->mv_status )
        previous          = io_error.
  ENDMETHOD.


  METHOD _raise_unknown_set.
    RAISE EXCEPTION TYPE zcx_aqo_ui5
      EXPORTING
        iv_text   = |{ 'Operation is not supported'(ons) } { iv_set }|
        iv_status = zcx_aqo_ui5=>mc_status-not_found.
  ENDMETHOD.
ENDCLASS.
