*"* use this source file for your ABAP unit test classes

CLASS ltd_entry DEFINITION FINAL FOR TESTING.
  PUBLIC SECTION.
    INTERFACES /iwbep/if_mgw_entry_provider.
    DATA ms_change   TYPE zcl_aqo_ui5_mpc=>ts_option_change.
    DATA ms_deletion TYPE zcl_aqo_ui5_mpc=>ts_option_deletion.
ENDCLASS.

CLASS ltd_entry IMPLEMENTATION.
  METHOD /iwbep/if_mgw_entry_provider~read_entry_data.
    IF ms_deletion IS NOT INITIAL.
      es_data = ms_deletion.
    ELSE.
      es_data = ms_change.
    ENDIF.
  ENDMETHOD.
ENDCLASS.


" ZTAQO_OPTION is replaced by a test double
CLASS ltc_dpc DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    CLASS-DATA go_env TYPE REF TO if_osql_test_environment.

    DATA mo_cut TYPE REF TO /iwbep/if_mgw_appl_srv_runtime.

    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup RAISING cx_static_check.

    METHODS _read
      IMPORTING iv_set         TYPE string
                iv_extra       TYPE string OPTIONAL
                iv_value       TYPE string OPTIONAL
                iv_option_id   TYPE string DEFAULT `UNIT_TEST`
                iv_top         TYPE i DEFAULT 0
      RETURNING VALUE(rr_data) TYPE REF TO data
      RAISING   cx_static_check.
    METHODS _count
      IMPORTING ir_data         TYPE REF TO data
      RETURNING VALUE(rv_count) TYPE i.
    METHODS _version
      RETURNING VALUE(rv_version) TYPE string
      RAISING   cx_static_check.
    METHODS _save
      IMPORTING is_change        TYPE zcl_aqo_ui5_mpc=>ts_option_change
      RETURNING VALUE(rs_change) TYPE zcl_aqo_ui5_mpc=>ts_option_change
      RAISING   cx_static_check.

    METHODS read_sets   FOR TESTING RAISING cx_static_check.
    METHODS value_helps FOR TESTING RAISING cx_static_check.
    METHODS read_entity FOR TESTING RAISING cx_static_check.
    METHODS save        FOR TESTING RAISING cx_static_check.
    METHODS save_errors FOR TESTING RAISING cx_static_check.
    METHODS not_found   FOR TESTING RAISING cx_static_check.
    METHODS settings    FOR TESTING RAISING cx_static_check.
    METHODS deletion    FOR TESTING RAISING cx_static_check.
ENDCLASS.


CLASS ltc_dpc IMPLEMENTATION.
  METHOD class_setup.
    go_env = cl_osql_test_environment=>create( VALUE #( ( 'ZTAQO_OPTION' )
                                                        ( 'T000' ) ) ).
  ENDMETHOD.


  METHOD class_teardown.
    go_env->destroy( ).
  ENDMETHOD.


  METHOD setup.
    go_env->clear_doubles( ).
    DATA lt_t000 TYPE STANDARD TABLE OF t000.
    lt_t000 = VALUE #( ( mandt = sy-mandt cccoractiv = '1' ) ).
    go_env->insert_test_data( lt_t000 ).

    DATA lv_sum   TYPE bf_rbetr VALUE '10.50'.
    DATA lv_land1 TYPE t005t-land1 VALUE 'DE'.
    DATA lt_field TYPE zcl_aqo_helper=>tt_field_value.

    DATA(ls_field) = VALUE zcl_aqo_helper=>ts_field_value(
      value = VALUE #( ( changed = '20200101' h_value = zcl_eui_conv=>to_json( lv_sum ) ) ) ).
    ls_field-field_desc = zcl_eui_type=>get_field_desc( iv_field_name = 'SUM'
                                                        iv_data       = lv_sum ).
    INSERT ls_field INTO TABLE lt_field.

    ls_field = VALUE #( value = VALUE #( ( changed = '20200101' h_value = zcl_eui_conv=>to_json( lv_land1 ) ) ) ).
    ls_field-field_desc = zcl_eui_type=>get_field_desc( iv_field_name = 'LAND1'
                                                        iv_data       = lv_land1 ).
    ls_field-rollname = 'T005T-LAND1'.
    INSERT ls_field INTO TABLE lt_field.

    DATA lt_db TYPE STANDARD TABLE OF ztaqo_option.
    APPEND VALUE #( package_id     = '$AQO_UI5'
                    option_id      = 'UNIT_TEST'
                    description    = 'Test'
                    prev_value_cnt = 5 ) TO lt_db ASSIGNING FIELD-SYMBOL(<ls_db>).
    CALL TRANSFORMATION id SOURCE field_opt = lt_field
                           RESULT XML <ls_db>-fields.
    go_env->insert_test_data( lt_db ).

    mo_cut = NEW zcl_aqo_ui5_dpc( ).
  ENDMETHOD.


  METHOD _read.
    DATA(lt_filter) = VALUE /iwbep/t_mgw_select_option(
      ( property = 'PackageId' select_options = VALUE #( ( sign = 'I' option = 'EQ' low = '$AQO_UI5' ) ) )
      ( property = 'OptionId'  select_options = VALUE #( ( sign = 'I' option = 'EQ' low = iv_option_id ) ) ) ).
    IF iv_extra CS 'HelpId'.
      APPEND VALUE #( property = 'Path'
                      select_options = VALUE #( ( sign = 'I' option = 'EQ' low = 'LAND1' ) ) ) TO lt_filter.
    ENDIF.
    IF iv_extra IS NOT INITIAL.
      APPEND VALUE #( property = iv_extra
                      select_options = VALUE #( ( sign = 'I' option = 'EQ' low = iv_value ) ) ) TO lt_filter.
    ENDIF.
    mo_cut->get_entityset( EXPORTING iv_entity_set_name       = iv_set
                                     it_filter_select_options = lt_filter
                                     is_paging                = VALUE #( top = iv_top )
                           IMPORTING er_entityset             = rr_data ).
  ENDMETHOD.


  METHOD _count.
    FIELD-SYMBOLS <lt_data> TYPE STANDARD TABLE.
    ASSIGN ir_data->* TO <lt_data>.
    rv_count = lines( <lt_data> ).
  ENDMETHOD.


  METHOD _version.
    rv_version = zcl_aqo_ui5_option=>open( iv_package_id = '$AQO_UI5'
                                           iv_option_id  = 'UNIT_TEST' )->get_header( )-version.
  ENDMETHOD.


  METHOD _save.
    DATA(lo_entry) = NEW ltd_entry( ).
    lo_entry->ms_change = is_change.
    mo_cut->create_entity( EXPORTING iv_entity_set_name = `OptionChanges`
                                     io_data_provider   = lo_entry
                           IMPORTING er_entity          = DATA(lr_entity) ).
    rs_change = lr_entity->*.
  ENDMETHOD.


  METHOD read_sets.
    cl_abap_unit_assert=>assert_equals( act = _count( _read( `Settings` ) ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = _count( _read( `Options` ) )  exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = _count( _read( iv_set = `Options` iv_option_id = `` ) ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = _count( _read( `Fields` ) )   exp = 2 ).
    cl_abap_unit_assert=>assert_equals( act = _count( _read( iv_set = `History` iv_extra = `Name` iv_value = `SUM` ) ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = _count( _read( `TransportTasks` ) ) exp = 0 ).
    cl_abap_unit_assert=>assert_equals( act = _count( _read( `Transports` ) ) exp = 0 ).
    _read( `Usages` ).
    _read( `Destinations` ).
  ENDMETHOD.


  METHOD value_helps.
    DATA lt_help TYPE zcl_aqo_ui5_mpc=>tt_value_help.
    DATA lt_row  TYPE zcl_aqo_ui5_mpc=>tt_value_help_row.

    DATA(lr_data) = _read( iv_set = `ValueHelps` iv_extra = `Path` iv_value = `LAND1` ).
    ASSIGN lr_data->* TO FIELD-SYMBOL(<lt_data>).
    lt_help = <lt_data>.
    cl_abap_unit_assert=>assert_not_initial( lt_help ).
    cl_abap_unit_assert=>assert_char_cp( act = lt_help[ 1 ]-columns_json exp = `[{"name":*` ).

    lr_data = _read( iv_set = `ValueHelpRows` iv_extra = `HelpId` iv_value = lt_help[ 1 ]-help_id iv_top = 3 ).
    ASSIGN lr_data->* TO <lt_data>.
    lt_row = <lt_data>.
    cl_abap_unit_assert=>assert_equals( act = lines( lt_row ) exp = 3 ).
    cl_abap_unit_assert=>assert_true( lt_row[ 1 ]-more ).
  ENDMETHOD.


  METHOD read_entity.
    mo_cut->get_entity( EXPORTING iv_entity_set_name = `Fields`
                                  it_key_tab         = VALUE #( ( name = 'PackageId' value = '$AQO_UI5' )
                                                                ( name = 'OptionId'  value = 'UNIT_TEST' )
                                                                ( name = 'Name'      value = 'SUM' ) )
                        IMPORTING er_entity          = DATA(lr_entity) ).
    DATA ls_field TYPE zcl_aqo_ui5_option=>ts_field.
    ls_field = lr_entity->*.
    cl_abap_unit_assert=>assert_equals( act = ls_field-value_json exp = `{"DATA":"10.50"}` ).
  ENDMETHOD.


  METHOD save.
    DATA(lv_version) = _version( ).
    DATA(ls_change) = _save( VALUE #(
      package_id     = `$AQO_UI5`
      option_id      = `UNIT_TEST`
      version        = lv_version
      description    = `Test`
      prev_value_cnt = 5
      fields_json    = `{"DATA":[{"NAME":"SUM","VALUE":"{\"DATA\":\"77.00\"}"}]}` ) ).
    cl_abap_unit_assert=>assert_differs( act = ls_change-version exp = lv_version ).
    cl_abap_unit_assert=>assert_equals( act = ls_change-version exp = _version( ) ).
    cl_abap_unit_assert=>assert_not_initial( ls_change-info ).
  ENDMETHOD.


  METHOD save_errors.
    TRY.
        _save( VALUE #( package_id     = `$AQO_UI5`
                        option_id      = `UNIT_TEST`
                        version        = _version( )
                        description    = `Test`
                        prev_value_cnt = 5
                        fields_json    = `{"DATA":[{"NAME":"SUM","VALUE":"{\"DATA\":\"x\"}"},{"NAME":"LAND1","VALUE":"{\"DATA\":\"LONG\"}"}]}` ) ).
        cl_abap_unit_assert=>fail( ).
      CATCH /iwbep/cx_mgw_busi_exception INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals( act = lo_error->http_status_code exp = '400' ).
        DATA(lt_message) = lo_error->get_msg_container( )->get_messages( ).
        cl_abap_unit_assert=>assert_equals(
          act = lines( lt_message )
          exp = 2
          msg = concat_lines_of( table = VALUE string_table( FOR ls_message IN lt_message ( CONV #( ls_message-message ) ) ) sep = `/` ) ).
        cl_abap_unit_assert=>assert_not_initial( lt_message[ 1 ]-message ).
    ENDTRY.

    TRY.
        _save( VALUE #( package_id  = `$AQO_UI5`
                        option_id   = `UNIT_TEST`
                        fields_json = `[` ) ).
        cl_abap_unit_assert=>fail( ).
      CATCH /iwbep/cx_mgw_busi_exception INTO lo_error.
        cl_abap_unit_assert=>assert_equals( act = lo_error->http_status_code exp = '400' ).
    ENDTRY.
  ENDMETHOD.


  METHOD not_found.
    TRY.
        _read( iv_set = `Fields` iv_option_id = `OTHER` ).
        cl_abap_unit_assert=>fail( ).
      CATCH /iwbep/cx_mgw_busi_exception INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals( act = lo_error->http_status_code exp = '404' ).
    ENDTRY.
    TRY.
        _read( `DB_USR02` ).
        cl_abap_unit_assert=>fail( ).
      CATCH /iwbep/cx_mgw_busi_exception INTO lo_error.
        cl_abap_unit_assert=>assert_equals( act = lo_error->http_status_code exp = '404' ).
    ENDTRY.
  ENDMETHOD.


  METHOD settings.
    _save( VALUE #(
      package_id     = `$AQO_UI5`
      option_id      = `UNIT_TEST`
      version        = _version( )
      description    = `Test`
      prev_value_cnt = 5
      menu_mode      = `1`
      settings_json  = `{"DATA":[{"NAME":"LAND1","LABEL":"New","ROLLNAME":"T005T-LAND1","IS_EDITABLE":"X","DELETED":""},{"NAME":"SUM","DELETED":"X"}]}` ) ).
    DATA(lo_option) = zcl_aqo_ui5_option=>open( iv_package_id = '$AQO_UI5'
                                                iv_option_id  = 'UNIT_TEST' ).
    DATA(lt_field) = lo_option->get_fields( ).
    cl_abap_unit_assert=>assert_equals( act = lines( lt_field ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = lt_field[ 1 ]-label exp = `New` ).
    cl_abap_unit_assert=>assert_true( lt_field[ 1 ]-is_editable ).
    cl_abap_unit_assert=>assert_equals( act = lo_option->get_header( )-menu_mode exp = `1` ).
  ENDMETHOD.


  METHOD deletion.
    DATA(lo_entry) = NEW ltd_entry( ).
    lo_entry->ms_deletion = VALUE #( package_id = `$AQO_UI5`
                                     option_id  = `UNIT_TEST`
                                     version    = _version( ) ).
    mo_cut->create_entity( EXPORTING iv_entity_set_name = `OptionDeletions`
                                     io_data_provider   = lo_entry
                           IMPORTING er_entity          = DATA(lr_entity) ).
    cl_abap_unit_assert=>assert_bound( lr_entity ).
    cl_abap_unit_assert=>assert_equals( act = _count( _read( iv_set = `Options` iv_option_id = `` ) ) exp = 0 ).
  ENDMETHOD.
ENDCLASS.
