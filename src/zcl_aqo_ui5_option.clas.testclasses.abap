*"* use this source file for your ABAP unit test classes

" No real option is read or changed: ZTAQO_OPTION is replaced by a test double
CLASS ltc_option DEFINITION DEFERRED.
CLASS zcl_aqo_ui5_option DEFINITION LOCAL FRIENDS ltc_option.

CLASS ltc_option DEFINITION FINAL FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    TYPES:
      BEGIN OF ts_row,
        land1 TYPE t005t-land1,
        bukrs TYPE RANGE OF bukrs,
      END OF ts_row,
      BEGIN OF ts_opt,
        zzz_first TYPE text30,
        sum       TYPE bf_rbetr,
        t_row     TYPE SORTED TABLE OF ts_row WITH UNIQUE KEY land1,
        raw       TYPE xstring,
        aaa_last  TYPE os_boolean,
      END OF ts_opt.

    CONSTANTS:
      BEGIN OF mc_key,
        package_id TYPE ztaqo_option-package_id VALUE '$AQO_UI5',
        option_id  TYPE ztaqo_option-option_id  VALUE 'UNIT_TEST',
      END OF mc_key.

    CLASS-DATA go_env TYPE REF TO if_osql_test_environment.

    DATA ms_opt TYPE ts_opt.

    CLASS-METHODS class_setup.
    CLASS-METHODS class_teardown.
    METHODS setup    RAISING cx_static_check.
    METHODS teardown.

    METHODS _insert
      IMPORTING is_opt        TYPE ts_opt
                iv_package_id TYPE ztaqo_option-package_id DEFAULT mc_key-package_id
                iv_program    TYPE syrepid OPTIONAL
      RAISING   cx_static_check.
    METHODS _set_dev
      IMPORTING iv_dev TYPE abap_bool.
    METHODS _open
      IMPORTING iv_package_id    TYPE ztaqo_option-package_id DEFAULT mc_key-package_id
      RETURNING VALUE(ro_option) TYPE REF TO zcl_aqo_ui5_option
      RAISING   cx_static_check.
    METHODS _field
      IMPORTING io_option       TYPE REF TO zcl_aqo_ui5_option OPTIONAL
                iv_name         TYPE string DEFAULT `SUM`
      RETURNING VALUE(rs_field) TYPE zcl_aqo_ui5_option=>ts_field
      RAISING   cx_static_check.
    METHODS _change
      IMPORTING io_option        TYPE REF TO zcl_aqo_ui5_option
                iv_name          TYPE string OPTIONAL
                iv_value         TYPE string OPTIONAL
      RETURNING VALUE(rs_change) TYPE zcl_aqo_ui5_option=>ts_change.
    METHODS _expect_status
      IMPORTING io_option TYPE REF TO zcl_aqo_ui5_option
                is_change TYPE zcl_aqo_ui5_option=>ts_change
                iv_status TYPE i.
    METHODS _db
      RETURNING VALUE(rs_db) TYPE ztaqo_option.

    METHODS ui5_mode           FOR TESTING RAISING cx_static_check.
    METHODS list               FOR TESTING RAISING cx_static_check.
    METHODS fields             FOR TESTING RAISING cx_static_check.
    METHODS not_found          FOR TESTING RAISING cx_static_check.
    METHODS save_value         FOR TESTING RAISING cx_static_check.
    METHODS unchanged          FOR TESTING RAISING cx_static_check.
    METHODS save_header        FOR TESTING RAISING cx_static_check.
    METHODS wrong_version      FOR TESTING RAISING cx_static_check.
    METHODS not_editable       FOR TESTING RAISING cx_static_check.
    METHODS prod_editable      FOR TESTING RAISING cx_static_check.
    METHODS value_errors       FOR TESTING RAISING cx_static_check.
    METHODS hook_error         FOR TESTING RAISING cx_static_check.
    METHODS task_is_mandatory  FOR TESTING RAISING cx_static_check.
    METHODS foreign_task       FOR TESTING RAISING cx_static_check.
    METHODS history            FOR TESTING RAISING cx_static_check.
    METHODS save_settings      FOR TESTING RAISING cx_static_check.
    METHODS setting_errors     FOR TESTING RAISING cx_static_check.
    METHODS settings_in_prod   FOR TESTING RAISING cx_static_check.
    METHODS delete_field       FOR TESTING RAISING cx_static_check.
    METHODS delete_option      FOR TESTING RAISING cx_static_check.
    METHODS delete_refused     FOR TESTING RAISING cx_static_check.
    METHODS transports         FOR TESTING RAISING cx_static_check.
    METHODS last_call          FOR TESTING RAISING cx_static_check.
    METHODS catalog_read       FOR TESTING RAISING cx_static_check.
    METHODS catalog_save       FOR TESTING RAISING cx_static_check.
    METHODS catalog_errors     FOR TESTING RAISING cx_static_check.
    METHODS catalog_duplicates FOR TESTING RAISING cx_static_check.
    METHODS field_order        FOR TESTING RAISING cx_static_check.
    METHODS conflict_user      FOR TESTING RAISING cx_static_check.
    METHODS user_text          FOR TESTING RAISING cx_static_check.
    METHODS badi_option        FOR TESTING RAISING cx_static_check.
    METHODS no_create_on_web   FOR TESTING RAISING cx_static_check.

    METHODS _catalog
      IMPORTING io_option         TYPE REF TO zcl_aqo_ui5_option OPTIONAL
      RETURNING VALUE(rt_catalog) TYPE zcl_aqo_ui5_option=>tt_catalog
      RAISING   cx_static_check.
    METHODS _save_catalog
      IMPORTING it_catalog TYPE zcl_aqo_ui5_option=>tt_catalog
      RAISING   cx_static_check.
    METHODS _catalog_error
      IMPORTING it_catalog     TYPE zcl_aqo_ui5_option=>tt_catalog
      RETURNING VALUE(rv_text) TYPE string
      RAISING   cx_static_check.
ENDCLASS.


CLASS ltc_option IMPLEMENTATION.
  METHOD class_setup.
    go_env = cl_osql_test_environment=>create( VALUE #( ( 'ZTAQO_OPTION' )
                                                        ( 'T000' )
                                                        ( 'E070' )
                                                        ( 'E071K' ) ) ).
  ENDMETHOD.


  METHOD class_teardown.
    go_env->destroy( ).
  ENDMETHOD.


  METHOD setup.
    ms_opt = VALUE #( zzz_first = 'Text'
                      sum       = '10.50'
                      t_row     = VALUE #( ( land1 = 'DE' ) ( land1 = 'KZ' ) ) ).
    _set_dev( abap_true ).
  ENDMETHOD.


  METHOD teardown.
    go_env->clear_doubles( ).
  ENDMETHOD.


  METHOD _set_dev.
    go_env->clear_doubles( ).
    DATA lt_t000 TYPE STANDARD TABLE OF t000.
    lt_t000 = VALUE #( ( mandt      = sy-mandt
                         cccoractiv = COND #( WHEN iv_dev = abap_true THEN '1' ELSE '2' ) ) ).
    go_env->insert_test_data( lt_t000 ).
  ENDMETHOD.


  METHOD _insert.
    DATA lt_field TYPE zcl_aqo_helper=>tt_field_value.

    DATA(lo_struc) = CAST cl_abap_structdescr( cl_abap_typedescr=>describe_by_data( is_opt ) ).
    LOOP AT lo_struc->components ASSIGNING FIELD-SYMBOL(<ls_comp>).
      ASSIGN COMPONENT <ls_comp>-name OF STRUCTURE is_opt TO FIELD-SYMBOL(<lv_value>).

      DATA(ls_field) = VALUE zcl_aqo_helper=>ts_field_value(
        is_editable = xsdbool( <ls_comp>-name = 'SUM' )
        value       = VALUE #( ( changed = '20200101'
                                 login   = 'OLD_USER'
                                 h_value = zcl_eui_conv=>to_json( <lv_value> ) ) ) ).
      ls_field-field_desc = zcl_eui_type=>get_field_desc( iv_field_name = <ls_comp>-name
                                                          iv_data       = <lv_value> ).
      INSERT ls_field INTO TABLE lt_field.
    ENDLOOP.

    DATA lt_db TYPE STANDARD TABLE OF ztaqo_option.
    APPEND VALUE #( package_id     = iv_package_id
                    option_id      = mc_key-option_id
                    description    = 'Test'
                    prev_value_cnt = 5 ) TO lt_db ASSIGNING FIELD-SYMBOL(<ls_db>).
    <ls_db>-last_call-mainprogram = iv_program.
    <ls_db>-last_call-include     = iv_program.
    <ls_db>-last_call-line        = 7.
    CALL TRANSFORMATION id SOURCE field_opt = lt_field
                           RESULT XML <ls_db>-fields.
    go_env->insert_test_data( lt_db ).
  ENDMETHOD.


  METHOD _open.
    ro_option = zcl_aqo_ui5_option=>open( iv_package_id = iv_package_id
                                          iv_option_id  = mc_key-option_id ).
  ENDMETHOD.


  METHOD _field.
    DATA(lo_option) = COND #( WHEN io_option IS BOUND THEN io_option ELSE _open( ) ).
    DATA(lt_field) = lo_option->get_fields( ).
    rs_field = lt_field[ name = iv_name ].
  ENDMETHOD.


  METHOD _change.
    DATA(ls_header) = io_option->get_header( ).
    rs_change = VALUE #( version        = ls_header-version
                         description    = ls_header-description
                         prev_value_cnt = ls_header-prev_value_cnt ).
    IF iv_name IS NOT INITIAL.
      rs_change-t_value = VALUE #( ( name = iv_name value = iv_value ) ).
    ENDIF.
  ENDMETHOD.


  METHOD _expect_status.
    DATA(ls_before) = _db( ).
    TRY.
        io_option->save_changes( is_change ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals( act = lo_error->mv_status
                                            exp = iv_status
                                            msg = lo_error->get_text( ) ).
        cl_abap_unit_assert=>assert_equals( act = _db( ) exp = ls_before msg = 'Must be the same' ).
        RETURN.
    ENDTRY.
    cl_abap_unit_assert=>fail( 'No error' ).
  ENDMETHOD.


  METHOD _db.
    SELECT SINGLE * FROM ztaqo_option
      WHERE package_id = @mc_key-package_id
        AND option_id  = @mc_key-option_id
      INTO @rs_db BYPASSING BUFFER.
  ENDMETHOD.


  METHOD ui5_mode.
    cl_abap_unit_assert=>assert_initial( act = sy-tcode msg = 'Transaction code' ).
    cl_abap_unit_assert=>assert_true( zcl_aqo_helper=>is_ui5_mode( ) ).
    cl_abap_unit_assert=>assert_true( zcl_aqo_helper=>is_in_editor( iv_is_sapui5 = abap_true ) ).
  ENDMETHOD.


  METHOD list.
    _insert( ms_opt ).
    DATA(lt_list) = zcl_aqo_ui5_option=>get_list( ).
    cl_abap_unit_assert=>assert_equals( act = lines( lt_list ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = lt_list[ 1 ]-description exp = `Test` ).

    cl_abap_unit_assert=>assert_equals( act = lines( zcl_aqo_ui5_option=>get_list( `tExt` ) ) exp = 1 ).
    cl_abap_unit_assert=>assert_initial( zcl_aqo_ui5_option=>get_list( `Not existing <text>` ) ).
  ENDMETHOD.


  METHOD fields.
    _insert( ms_opt ).
    DATA(lt_field) = _open( )->get_fields( ).

    " Order as in the database
    cl_abap_unit_assert=>assert_equals(
      act = concat_lines_of( table = VALUE string_table( FOR ls_field IN lt_field ( ls_field-name ) ) sep = ` ` )
      exp = `ZZZ_FIRST SUM T_ROW RAW AAA_LAST` ).
    cl_abap_unit_assert=>assert_equals( act = lt_field[ name = `SUM` ]-value_json exp = `{"DATA":"10.50"}` ).
    cl_abap_unit_assert=>assert_true( lt_field[ name = `SUM` ]-can_edit ).
    " Not supported on the web
    cl_abap_unit_assert=>assert_not_initial( lt_field[ name = `RAW` ]-error ).
    cl_abap_unit_assert=>assert_false( lt_field[ name = `RAW` ]-can_edit ).
  ENDMETHOD.


  METHOD not_found.
    TRY.
        _open( ).
        cl_abap_unit_assert=>fail( ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals( act = lo_error->mv_status exp = 404 ).
    ENDTRY.
  ENDMETHOD.


  METHOD save_value.
    _insert( ms_opt ).
    DATA(ls_before) = _db( ).
    DATA(lo_option) = _open( ).
    lo_option->save_changes( _change( io_option = lo_option
                                      iv_name   = `SUM`
                                      iv_value  = `{"DATA":"77.00"}` ) ).

    DATA(ls_after) = _db( ).
    cl_abap_unit_assert=>assert_differs( act = ls_after-fields exp = ls_before-fields ).
    " LAST_CALL is the same
    cl_abap_unit_assert=>assert_equals( act = ls_after-last_call exp = ls_before-last_call ).

    DATA(lt_field) = _open( )->get_fields( ).
    cl_abap_unit_assert=>assert_equals(
      act = concat_lines_of( table = VALUE string_table( FOR ls_field IN lt_field ( |{ ls_field-name }{ ls_field-history_cnt }| ) )
                             sep   = ` ` )
      exp = `ZZZ_FIRST1 SUM2 T_ROW1 RAW1 AAA_LAST1` ).
    DATA(ls_sum) = lt_field[ name = `SUM` ].
    cl_abap_unit_assert=>assert_equals( act = ls_sum-value_json exp = `{"DATA":"77.00"}` ).
    cl_abap_unit_assert=>assert_equals( act = ls_sum-changed_by exp = sy-uname ).

    " Is unlocked
    cl_abap_unit_assert=>assert_initial( _open( )->get_header( )-locked_by ).
  ENDMETHOD.


  METHOD unchanged.
    _insert( ms_opt ).
    DATA(ls_before) = _db( ).
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( lo_option ).
    LOOP AT lo_option->get_fields( ) INTO DATA(ls_field) WHERE can_edit = abap_true.
      APPEND VALUE #( name = ls_field-name value = ls_field-value_json ) TO ls_change-t_value.
    ENDLOOP.
    " Another text of the same number
    ls_change-t_value[ name = `SUM` ]-value = `{"DATA":"+10.5"}`.

    cl_abap_unit_assert=>assert_equals( act = lo_option->save_changes( ls_change ) exp = `No changes` ).
    cl_abap_unit_assert=>assert_equals( act = _db( ) exp = ls_before ).
  ENDMETHOD.


  METHOD save_header.
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( lo_option ).
    ls_change-description    = `New text`.
    ls_change-prev_value_cnt = 3.
    lo_option->save_changes( ls_change ).

    DATA(ls_db) = _db( ).
    cl_abap_unit_assert=>assert_equals( act = ls_db-description    exp = 'New text' ).
    cl_abap_unit_assert=>assert_equals( act = ls_db-prev_value_cnt exp = 3 ).

    lo_option = _open( ).
    ls_change = _change( lo_option ).
    ls_change-prev_value_cnt = 8.
    _expect_status( io_option = lo_option is_change = ls_change iv_status = 400 ).

    " Not in PROD
    _set_dev( abap_false ).
    _insert( ms_opt ).
    lo_option = _open( ).
    ls_change = _change( lo_option ).
    ls_change-description = `New text`.
    _expect_status( io_option = lo_option is_change = ls_change iv_status = 403 ).
  ENDMETHOD.


  METHOD field_order.
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( lo_option ).
    " Not all names: the rest stays at the end. Unknown names are ignored
    ls_change-field_order = VALUE #( ( `AAA_LAST` ) ( `zzz_first` ) ( `UNKNOWN` ) ( `SUM` ) ).
    lo_option->save_changes( ls_change ).

    cl_abap_unit_assert=>assert_equals(
      act = concat_lines_of( table = VALUE string_table( FOR ls_field IN _open( )->get_fields( ) ( ls_field-name ) ) sep = ` ` )
      exp = `AAA_LAST ZZZ_FIRST SUM T_ROW RAW` ).

    " The same order again = no change
    lo_option = _open( ).
    ls_change = _change( lo_option ).
    ls_change-field_order = VALUE #( ( `AAA_LAST` ) ( `ZZZ_FIRST` ) ( `SUM` ) ( `T_ROW` ) ( `RAW` ) ).
    cl_abap_unit_assert=>assert_equals( act = lo_option->save_changes( ls_change )
                                        exp = 'No changes'(noc) ).

    " DEV only
    _set_dev( abap_false ).
    _insert( ms_opt ).
    lo_option = _open( ).
    ls_change = _change( lo_option ).
    ls_change-field_order = VALUE #( ( `SUM` ) ).
    _expect_status( io_option = lo_option is_change = ls_change iv_status = 403 ).
  ENDMETHOD.


  METHOD conflict_user.
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( io_option = lo_option
                               iv_name   = `SUM`
                               iv_value  = `{"DATA":"77.00"}` ).
    ls_change-version = `OLD`.
    TRY.
        lo_option->save_changes( ls_change ).
        cl_abap_unit_assert=>fail( 'No conflict' ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals( act = lo_error->mv_status exp = 409 ).
        " Login of the last change of a value (_INSERT: OLD_USER, 01.01.2020)
        cl_abap_unit_assert=>assert_char_cp( act = lo_error->get_text( ) exp = '*OLD_USER*' ).
    ENDTRY.
  ENDMETHOD.


  METHOD user_text.
    SELECT SINGLE name_textc FROM user_addr WHERE bname = @sy-uname INTO @DATA(lv_name).
    cl_abap_unit_assert=>assert_equals( act = zcl_aqo_ui5_option=>_get_user_text( sy-uname )
                                        exp = COND string( WHEN lv_name IS INITIAL THEN sy-uname
                                                           ELSE |{ lv_name } ({ sy-uname })| ) ).
    cl_abap_unit_assert=>assert_equals( act = zcl_aqo_ui5_option=>_get_user_text( 'NO_SUCH_USER_1' )
                                        exp = `NO_SUCH_USER_1` ).
    cl_abap_unit_assert=>assert_initial( zcl_aqo_ui5_option=>_get_user_text( `` ) ).
  ENDMETHOD.


  METHOD badi_option.
    _insert( ms_opt ).
    cl_abap_unit_assert=>assert_false( _open( )->get_header( )-is_badi ).

    " Option of ZCL_AQO_OPTION=>FIND_BADI
    TYPES: BEGIN OF ts_badi_line,
             badi_class_active TYPE os_boolean,
             badi_class_impl   TYPE seoclsname,
           END OF ts_badi_line,
           BEGIN OF ts_badi,
             badi_table_vals TYPE STANDARD TABLE OF ts_badi_line WITH EMPTY KEY,
           END OF ts_badi.
    go_env->clear_doubles( ).
    _set_dev( abap_true ).
    DATA lt_field TYPE zcl_aqo_helper=>tt_field_value.
    DATA(ls_badi) = VALUE ts_badi( ).
    DATA(ls_field) = VALUE zcl_aqo_helper=>ts_field_value( value = VALUE #( ( changed = sy-datum login = sy-uname h_value = `[]` ) ) ).
    ls_field-field_desc = zcl_eui_type=>get_field_desc( iv_field_name = 'BADI_TABLE_VALS'
                                                        iv_data       = ls_badi-badi_table_vals ).
    INSERT ls_field INTO TABLE lt_field.
    DATA lt_db TYPE STANDARD TABLE OF ztaqo_option.
    APPEND VALUE #( package_id = mc_key-package_id option_id = mc_key-option_id prev_value_cnt = 5 ) TO lt_db ASSIGNING FIELD-SYMBOL(<ls_db>).
    CALL TRANSFORMATION id SOURCE field_opt = lt_field RESULT XML <ls_db>-fields.
    go_env->insert_test_data( lt_db ).

    cl_abap_unit_assert=>assert_true( _open( )->get_header( )-is_badi ).
  ENDMETHOD.


  METHOD no_create_on_web.
    " Runs in the UI5 mode (see UI5_MODE): a new option is not created
    DATA(ls_new) = ms_opt.
    TRY.
        zcl_aqo_option=>create( iv_package_id = mc_key-package_id
                                iv_option_id  = 'UNIT_TEST_NEW'
                                ir_data       = REF #( ls_new ) ).
        cl_abap_unit_assert=>fail( 'Created' ).
      CATCH zcx_aqo_exception INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_char_cp( act = lo_error->get_text( ) exp = '*UNIT_TEST_NEW*' ).
    ENDTRY.

    SELECT COUNT(*) FROM ztaqo_option WHERE option_id = 'UNIT_TEST_NEW'.
    cl_abap_unit_assert=>assert_equals( act = sy-dbcnt exp = 0 ).
  ENDMETHOD.


  METHOD wrong_version.
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( io_option = lo_option
                               iv_name   = `SUM`
                               iv_value  = `{"DATA":"77.00"}` ).
    ls_change-version = `OLD`.
    _expect_status( io_option = lo_option is_change = ls_change iv_status = 409 ).
  ENDMETHOD.


  METHOD not_editable.
    _set_dev( abap_false ).
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    cl_abap_unit_assert=>assert_false( _field( io_option = lo_option iv_name = `ZZZ_FIRST` )-can_edit ).
    _expect_status( io_option = lo_option
                    is_change = _change( io_option = lo_option
                                         iv_name   = `ZZZ_FIRST`
                                         iv_value  = `{"DATA":"Hack"}` )
                    iv_status = 403 ).
  ENDMETHOD.


  METHOD prod_editable.
    _set_dev( abap_false ).
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    lo_option->save_changes( _change( io_option = lo_option
                                      iv_name   = `SUM`
                                      iv_value  = `{"DATA":"5"}` ) ).
    cl_abap_unit_assert=>assert_equals( act = _field( )-value_json
                                        exp = `{"DATA":"5.00"}` ).
  ENDMETHOD.


  METHOD value_errors.
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( lo_option ).
    ls_change-t_value = VALUE #( ( name = `SUM`   value = `{"DATA":"x"}` )
                                 ( name = `T_ROW` value = `{"DATA":[{"LAND1":"DE"},{"LAND1":"DE"}]}` ) ).
    TRY.
        lo_option->save_changes( ls_change ).
        cl_abap_unit_assert=>fail( ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals(
          act = concat_lines_of( table = VALUE string_table( FOR ls_msg IN lo_error->mt_message ( ls_msg-path ) ) sep = ` ` )
          exp = `SUM T_ROW[2]` ).
    ENDTRY.

    _expect_status( io_option = lo_option
                    is_change = _change( io_option = lo_option
                                         iv_name   = `RAW`
                                         iv_value  = `{"DATA":"00"}` )
                    iv_status = 400 ).
  ENDMETHOD.


  METHOD hook_error.
    " FORM before_option_save in the demo program: SUM < 0 is not allowed (only if IV_IN_EDITOR = X)
    _insert( is_opt     = ms_opt
             iv_program = 'ZAQO_TESTER' ).
    DATA(lo_option) = _open( ).
    _expect_status( io_option = lo_option
                    is_change = _change( io_option = lo_option
                                         iv_name   = `SUM`
                                         iv_value  = `{"DATA":"-1"}` )
                    iv_status = 400 ).
  ENDMETHOD.


  METHOD task_is_mandatory.
    _insert( is_opt        = ms_opt
             iv_package_id = 'ZAQO_UI5_UNIT_TEST' ).
    DATA(lo_option) = _open( 'ZAQO_UI5_UNIT_TEST' ).
    cl_abap_unit_assert=>assert_true( lo_option->get_header( )-needs_task ).
    _expect_status( io_option = lo_option
                    is_change = _change( io_option = lo_option
                                         iv_name   = `SUM`
                                         iv_value  = `{"DATA":"1"}` )
                    iv_status = 400 ).
  ENDMETHOD.


  METHOD foreign_task.
    _insert( is_opt        = ms_opt
             iv_package_id = 'ZAQO_UI5_UNIT_TEST' ).
    DATA(lo_option) = _open( 'ZAQO_UI5_UNIT_TEST' ).
    DATA(ls_change) = _change( io_option = lo_option
                               iv_name   = `SUM`
                               iv_value  = `{"DATA":"1"}` ).
    ls_change-task = `XXXK900001`.
    _expect_status( io_option = lo_option is_change = ls_change iv_status = 400 ).
  ENDMETHOD.


  METHOD history.
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    lo_option->save_changes( _change( io_option = lo_option
                                      iv_name   = `SUM`
                                      iv_value  = `{"DATA":"77"}` ) ).
    DATA(lt_history) = _open( )->get_history( `SUM` ).
    cl_abap_unit_assert=>assert_equals( act = lines( lt_history ) exp = 2 ).
    cl_abap_unit_assert=>assert_equals( act = lt_history[ 1 ]-value_json exp = `{"DATA":"77.00"}` ).
    cl_abap_unit_assert=>assert_true( lt_history[ 1 ]-is_current ).
    cl_abap_unit_assert=>assert_equals( act = lt_history[ 2 ]-value_json exp = `{"DATA":"10.50"}` ).
    cl_abap_unit_assert=>assert_equals( act = lt_history[ 2 ]-changed    exp = `2020-01-01` ).
  ENDMETHOD.


  METHOD save_settings.
    " Another table with the same data element
    SELECT tabname, fieldname
      FROM dd03l
      WHERE rollname = 'BF_RBETR'
        AND as4local = 'A'
        AND depth    = 0
      ORDER BY tabname, fieldname
      INTO TABLE @DATA(lt_dd03l)
      UP TO 1 ROWS.
    DATA(lv_rollname) = |{ lt_dd03l[ 1 ]-tabname }-{ lt_dd03l[ 1 ]-fieldname }|.

    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( lo_option ).
    ls_change-menu_mode = `2`.
    ls_change-t_setting = VALUE #( ( name        = `ZZZ_FIRST`
                                     label       = `New label`
                                     rollname    = _field( iv_name = `ZZZ_FIRST` )-rollname
                                     is_editable = abap_true )
                                   ( name        = `SUM`
                                     label       = `Sum`
                                     rollname    = | { to_lower( lv_rollname ) } | ) ).
    lo_option->save_changes( ls_change ).

    cl_abap_unit_assert=>assert_equals( act = _db( )-menu_mode exp = '2' ).
    DATA(lt_field) = _open( )->get_fields( ).
    cl_abap_unit_assert=>assert_equals( act = lt_field[ name = `ZZZ_FIRST` ]-label exp = `New label` ).
    cl_abap_unit_assert=>assert_true( lt_field[ name = `ZZZ_FIRST` ]-is_editable ).
    cl_abap_unit_assert=>assert_equals( act = lt_field[ name = `SUM` ]-rollname exp = lv_rollname ).
    cl_abap_unit_assert=>assert_false( lt_field[ name = `SUM` ]-is_editable ).
    " Value and its history are the same
    cl_abap_unit_assert=>assert_equals( act = lt_field[ name = `SUM` ]-value_json  exp = `{"DATA":"10.50"}` ).
    cl_abap_unit_assert=>assert_equals( act = lt_field[ name = `SUM` ]-history_cnt exp = 1 ).
  ENDMETHOD.


  METHOD setting_errors.
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( lo_option ).
    ls_change-t_setting = VALUE #( ( name = `ZZZ_FIRST` label = ` ` )
                                   ( name = `SUM`       label = `Sum` rollname = `T001-BUKRS` )
                                   ( name = `AAA_LAST`  label = `Sum` rollname = `NOT-EXISTING` )
                                   ( name = `T_ROW`     label = `Sum` rollname = `T001-BUKRS` )
                                   ( name = `UNKNOWN`   label = `Sum` ) ).
    TRY.
        lo_option->save_changes( ls_change ).
        cl_abap_unit_assert=>fail( ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals(
          act = concat_lines_of( table = VALUE string_table( FOR ls_msg IN lo_error->mt_message ( ls_msg-path ) ) sep = ` ` )
          exp = `ZZZ_FIRST SUM AAA_LAST T_ROW UNKNOWN` ).
    ENDTRY.

    CLEAR ls_change-t_setting.
    ls_change-menu_mode = `7`.
    _expect_status( io_option = lo_option is_change = ls_change iv_status = 400 ).
  ENDMETHOD.


  METHOD settings_in_prod.
    _set_dev( abap_false ).
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( lo_option ).
    ls_change-t_setting = VALUE #( ( name = `SUM` label = `New label` is_editable = abap_true ) ).
    _expect_status( io_option = lo_option is_change = ls_change iv_status = 403 ).

    ls_change-t_setting = VALUE #( ( name = `SUM` deleted = abap_true ) ).
    _expect_status( io_option = lo_option is_change = ls_change iv_status = 403 ).
  ENDMETHOD.


  METHOD delete_field.
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( io_option = lo_option
                               iv_name   = `SUM`
                               iv_value  = `{"DATA":"1"}` ).
    ls_change-t_setting = VALUE #( ( name = `ZZZ_FIRST` deleted = abap_true )
                                   ( name = `RAW`       deleted = abap_true ) ).
    lo_option->save_changes( ls_change ).
    DATA(lt_field) = _open( )->get_fields( ).
    cl_abap_unit_assert=>assert_equals(
      act = concat_lines_of( table = VALUE string_table( FOR ls_field IN lt_field ( ls_field-name ) ) sep = ` ` )
      exp = `SUM T_ROW AAA_LAST` ).
  ENDMETHOD.


  METHOD delete_option.
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    lo_option->delete_option( iv_version = lo_option->get_header( )-version
                              iv_task    = `` ).
    cl_abap_unit_assert=>assert_initial( _db( ) ).
  ENDMETHOD.


  METHOD delete_refused.
    " Changed by another user
    _insert( ms_opt ).
    DATA(lo_option) = _open( ).
    TRY.
        lo_option->delete_option( iv_version = `OLD` iv_task = `` ).
        cl_abap_unit_assert=>fail( ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals( act = lo_error->mv_status exp = 409 ).
    ENDTRY.
    cl_abap_unit_assert=>assert_not_initial( _db( ) ).

    " Not in PROD
    _set_dev( abap_false ).
    _insert( ms_opt ).
    lo_option = _open( ).
    TRY.
        lo_option->delete_option( iv_version = lo_option->get_header( )-version iv_task = `` ).
        cl_abap_unit_assert=>fail( ).
      CATCH zcx_aqo_ui5 INTO lo_error.
        cl_abap_unit_assert=>assert_equals( act = lo_error->mv_status exp = 403 ).
    ENDTRY.
    cl_abap_unit_assert=>assert_not_initial( _db( ) ).

    " Without a task
    _set_dev( abap_true ).
    _insert( is_opt        = ms_opt
             iv_package_id = 'ZAQO_UI5_UNIT_TEST' ).
    lo_option = _open( 'ZAQO_UI5_UNIT_TEST' ).
    TRY.
        lo_option->delete_option( iv_version = lo_option->get_header( )-version iv_task = `` ).
        cl_abap_unit_assert=>fail( ).
      CATCH zcx_aqo_ui5 INTO lo_error.
        cl_abap_unit_assert=>assert_equals( act = lo_error->mv_status exp = 400 ).
    ENDTRY.
    _open( 'ZAQO_UI5_UNIT_TEST' ).
  ENDMETHOD.


  METHOD transports.
    _insert( ms_opt ).
    zcl_aqo_helper=>get_request_info(
      EXPORTING iv_table_name = 'ZTAQO_OPTION'
                iv_key1       = mc_key-package_id
                iv_key2       = mc_key-option_id
      IMPORTING es_e071k      = DATA(ls_e071k) ).
    DATA lt_e070  TYPE STANDARD TABLE OF e070.
    DATA lt_e071k TYPE STANDARD TABLE OF e071k.
    lt_e070 = VALUE #( ( trkorr = 'XXXK900001' trstatus = 'R' as4date = '20260102' as4user = 'USER1' )
                       ( trkorr = 'XXXK900002' strkorr = 'XXXK900001' trstatus = 'R' as4date = '20260101' as4time = '101112' as4user = 'USER2' )
                       " Imported: without tasks
                       ( trkorr = 'XXXK900003' trstatus = 'R' as4date = '20250101' as4user = 'USER3' )
                       ( trkorr = 'XXXK900009' trstatus = 'D' as4date = '20260303' ) ).
    LOOP AT lt_e070 ASSIGNING FIELD-SYMBOL(<ls_e070>) WHERE trkorr <> 'XXXK900009'.
      ls_e071k-trkorr = <ls_e070>-trkorr.
      APPEND ls_e071k TO lt_e071k.
    ENDLOOP.
    go_env->insert_test_data( lt_e070 ).
    go_env->insert_test_data( lt_e071k ).

    DATA(lt_transport) = _open( )->get_transports( ).
    cl_abap_unit_assert=>assert_equals(
      act = concat_lines_of( table = VALUE string_table( FOR ls_tr IN lt_transport
                                       ( |{ ls_tr-request }/{ ls_tr-task }/{ ls_tr-owner }/{ ls_tr-changed }/{ ls_tr-time }| ) )
                             sep   = ` ` )
      exp = `XXXK900001/XXXK900002/USER2/2026-01-01/10:11:12 XXXK900003//USER3/2025-01-01/00:00:00` ).
    cl_abap_unit_assert=>assert_char_cp( act = lt_transport[ 1 ]-adt_url exp = `adt://*XXXK900001` ).
  ENDMETHOD.


  METHOD last_call.
    _insert( is_opt     = ms_opt
             iv_program = 'ZAQO_TESTER' ).
    DATA(ls_header) = _open( )->get_header( ).
    cl_abap_unit_assert=>assert_equals( act = ls_header-call_program exp = `ZAQO_TESTER` ).
    cl_abap_unit_assert=>assert_equals( act = ls_header-call_line    exp = 7 ).
    cl_abap_unit_assert=>assert_char_cp( act = ls_header-call_url exp = `adt://*/zaqo_tester/*` ).
  ENDMETHOD.
  METHOD _catalog.
    DATA(ls_field) = _field( io_option = io_option
                             iv_name   = `T_ROW` ).
    /ui2/cl_json=>deserialize( EXPORTING json = ls_field-catalog_json
                               CHANGING  data = rt_catalog ).
  ENDMETHOD.


  METHOD _save_catalog.
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( lo_option ).
    DATA(ls_field) = _field( io_option = lo_option
                             iv_name   = `T_ROW` ).
    ls_change-t_setting = VALUE #( ( name        = `T_ROW`
                                     label       = ls_field-label
                                     rollname    = ls_field-rollname
                                     is_editable = ls_field-is_editable
                                     catalog     = /ui2/cl_json=>serialize( data = it_catalog ) ) ).
    lo_option->save_changes( ls_change ).
  ENDMETHOD.


  METHOD _catalog_error.
    TRY.
        _save_catalog( it_catalog ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        cl_abap_unit_assert=>assert_equals( act = lo_error->mt_message[ 1 ]-path exp = `T_ROW` ).
        rv_text = lo_error->get_text( ).
        RETURN.
    ENDTRY.
    cl_abap_unit_assert=>fail( 'No error' ).
  ENDMETHOD.


  METHOD catalog_read.
    _insert( ms_opt ).
    DATA(lt_catalog) = _catalog( ).
    cl_abap_unit_assert=>assert_equals( act = lines( lt_catalog ) exp = 1 ).
    DATA(ls_catalog) = lt_catalog[ 1 ].
    cl_abap_unit_assert=>assert_equals( act = ls_catalog-path        exp = `T_ROW` ).
    cl_abap_unit_assert=>assert_equals( act = ls_catalog-table_kind  exp = `O` ).
    cl_abap_unit_assert=>assert_true( ls_catalog-unique ).
    cl_abap_unit_assert=>assert_equals( act = ls_catalog-key_defkind exp = `U` ).
    cl_abap_unit_assert=>assert_equals( act = ls_catalog-key         exp = VALUE string_table( ( `LAND1` ) ) ).
    cl_abap_unit_assert=>assert_equals( act = ls_catalog-columns[ 1 ]-name     exp = `LAND1` ).
    cl_abap_unit_assert=>assert_char_cp( act = ls_catalog-columns[ 1 ]-rollname exp = '*-*' ).
    cl_abap_unit_assert=>assert_equals( act = ls_catalog-columns[ 2 ]-ui_type  exp = zcl_eui_type=>mc_ui_type-range ).
    " Not a table
    cl_abap_unit_assert=>assert_initial( _field( )-catalog_json ).
  ENDMETHOD.


  METHOD catalog_save.
    _insert( ms_opt ).
    DATA(lt_catalog) = _catalog( ).
    ASSIGN lt_catalog[ 1 ] TO FIELD-SYMBOL(<ls_catalog>).
    <ls_catalog>-table_kind = `H`.
    <ls_catalog>-columns[ 1 ]-label    = `Country of the test`.
    <ls_catalog>-columns[ 2 ]-rollname = `t001-bukrs`.
    _save_catalog( lt_catalog ).

    DATA(lo_option) = _open( ).
    DATA(lt_saved) = _catalog( lo_option ).
    DATA(ls_catalog) = lt_saved[ 1 ].
    cl_abap_unit_assert=>assert_equals( act = ls_catalog-table_kind exp = `H` ).
    cl_abap_unit_assert=>assert_equals( act = ls_catalog-columns[ 1 ]-label    exp = `Country of the test` ).
    cl_abap_unit_assert=>assert_equals( act = ls_catalog-columns[ 2 ]-rollname exp = `T001-BUKRS` ).
    " The value is the same
    DATA(ls_field) = _field( io_option = lo_option
                             iv_name   = `T_ROW` ).
    cl_abap_unit_assert=>assert_initial( ls_field-error ).
    cl_abap_unit_assert=>assert_char_cp( act = ls_field-value_json exp = '*"DE"*"KZ"*' ).

    " Unchanged catalog = nothing to save
    DATA(ls_change) = _change( lo_option ).
    ls_change-t_setting = VALUE #( ( name        = `T_ROW`
                                     label       = ls_field-label
                                     rollname    = ls_field-rollname
                                     is_editable = ls_field-is_editable
                                     catalog     = ls_field-catalog_json ) ).
    DATA(ls_before) = _db( ).
    lo_option->save_changes( ls_change ).
    cl_abap_unit_assert=>assert_equals( act = _db( ) exp = ls_before ).
  ENDMETHOD.


  METHOD catalog_errors.
    _insert( ms_opt ).
    DATA(lt_good) = _catalog( ).
    DATA(ls_before) = _db( ).

    DATA(lt_catalog) = lt_good.
    lt_catalog[ 1 ]-columns[ 1 ]-label = ` `.
    cl_abap_unit_assert=>assert_char_cp( act = _catalog_error( lt_catalog ) exp = '*T_ROW/LAND1*' ).

    lt_catalog = lt_good.
    lt_catalog[ 1 ]-key = VALUE #( ( `BUKRS` ) ).
    cl_abap_unit_assert=>assert_char_cp( act = _catalog_error( lt_catalog ) exp = '*BUKRS*' ).

    lt_catalog = lt_good.
    lt_catalog[ 1 ]-key = VALUE #( ).
    _catalog_error( lt_catalog ).

    lt_catalog = lt_good.
    lt_catalog[ 1 ]-table_kind = `X`.
    _catalog_error( lt_catalog ).

    " Hashed table must have a unique key
    lt_catalog = lt_good.
    lt_catalog[ 1 ]-table_kind = `H`.
    lt_catalog[ 1 ]-unique     = abap_false.
    _catalog_error( lt_catalog ).

    lt_catalog = lt_good.
    lt_catalog[ 1 ]-columns[ 1 ]-f4_table = `SUM`.
    _catalog_error( lt_catalog ).

    lt_catalog = lt_good.
    lt_catalog[ 1 ]-columns[ 1 ]-f4_table = `T_ROW`. " Itself
    _catalog_error( lt_catalog ).

    lt_catalog = lt_good.
    lt_catalog[ 1 ]-columns[ 1 ]-rollname = `T001-BUKRS`. " CHAR 4 <> CHAR 3
    _catalog_error( lt_catalog ).

    lt_catalog = lt_good.
    ASSIGN lt_catalog[ 1 ] TO FIELD-SYMBOL(<ls_catalog>).
    APPEND VALUE #( name = `UNKNOWN` label = `X` ) TO <ls_catalog>-columns.
    _catalog_error( lt_catalog ).

    cl_abap_unit_assert=>assert_equals( act = _db( ) exp = ls_before ).

    " Only for tables
    DATA(lo_option) = _open( ).
    DATA(ls_change) = _change( lo_option ).
    ls_change-t_setting = VALUE #( ( name    = `SUM`
                                     label   = _field( io_option = lo_option )-label
                                     catalog = `[]` ) ).
    _expect_status( io_option = lo_option is_change = ls_change iv_status = 400 ).
  ENDMETHOD.


  METHOD catalog_duplicates.
    _insert( ms_opt ).
    DATA(lt_sorted) = _catalog( ).

    " Standard table with the default key -> 2 equal rows
    DATA(lt_catalog) = lt_sorted.
    lt_catalog[ 1 ]-table_kind  = `S`.
    lt_catalog[ 1 ]-unique      = abap_false.
    lt_catalog[ 1 ]-key_defkind = `D`.
    lt_catalog[ 1 ]-key         = VALUE #( ).
    _save_catalog( lt_catalog ).

    DATA(lo_option) = _open( ).
    lo_option->save_changes( _change( io_option = lo_option
                                      iv_name   = `T_ROW`
                                      iv_value  = `{"DATA":[{"LAND1":"DE"},{"LAND1":"DE"}]}` ) ).

    " Back to the unique key
    cl_abap_unit_assert=>assert_char_cp( act = _catalog_error( lt_sorted ) exp = '*T_ROW*' ).
  ENDMETHOD.
ENDCLASS.
