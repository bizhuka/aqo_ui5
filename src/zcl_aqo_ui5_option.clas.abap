"! Reads and saves 1 option for the web editor.
"! ZCL_AQO_OPTION=>CREATE is not called on purpose: it would overwrite LAST_CALL in the database
CLASS zcl_aqo_ui5_option DEFINITION
  PUBLIC
  INHERITING FROM zcl_aqo_option
  FINAL
  CREATE PRIVATE.

  PUBLIC SECTION.
    TYPES:
      BEGIN OF ts_settings,
        id        TYPE string,
        is_dev    TYPE abap_bool,
        can_edit  TYPE abap_bool,
        user_name TYPE string,
        sys_id    TYPE string,
        client    TYPE string,
      END OF ts_settings,

      BEGIN OF ts_option,
        package_id     TYPE string,
        option_id      TYPE string,
        package_text   TYPE string,
        description    TYPE string,
        created_date   TYPE string,
        created_by     TYPE string,
        created_name   TYPE string,
        prev_value_cnt TYPE i,
        caller         TYPE string,
        locked_by      TYPE string,    " Name (LOGIN)
        is_badi        TYPE abap_bool, " Option of ZCL_AQO_OPTION=>FIND_BADI
        version        TYPE string,
        can_edit       TYPE abap_bool,
        can_edit_head  TYPE abap_bool,
        needs_task     TYPE abap_bool,
        menu_mode      TYPE string,
        call_program   TYPE string,    " Last call
        call_include   TYPE string,
        call_line      TYPE i,
        call_block     TYPE string,
        call_url       TYPE string,    " Link for ADT, initial = no such program
        search_value   TYPE string, " Filter only
      END OF ts_option,
      tt_option TYPE STANDARD TABLE OF ts_option WITH EMPTY KEY,

      BEGIN OF ts_field,
        package_id  TYPE string,
        option_id   TYPE string,
        name        TYPE string,
        position    TYPE i,
        label       TYPE string,
        ui_type     TYPE string,
        rollname    TYPE string,    " TABLE-FIELD
        is_editable TYPE abap_bool, " Editable in PROD
        can_edit    TYPE abap_bool,
        error       TYPE string,    " Cannot be shown on the web
        history_cnt TYPE i,
        changed     TYPE string,
        changed_by  TYPE string,
        meta_json   TYPE string,
        value_json  TYPE string,
        catalog_json TYPE string,   " Tables only: tt_catalog
      END OF ts_field,
      tt_field TYPE STANDARD TABLE OF ts_field WITH EMPTY KEY,

      BEGIN OF ts_history,
        package_id TYPE string,
        option_id  TYPE string,
        name       TYPE string,
        position   TYPE i,
        changed    TYPE string,
        changed_by TYPE string,
        is_current TYPE abap_bool,
        error      TYPE string,
        value_json TYPE string,
      END OF ts_history,
      tt_history TYPE STANDARD TABLE OF ts_history WITH EMPTY KEY,

      BEGIN OF ts_task,
        package_id TYPE string,
        option_id  TYPE string,
        task       TYPE string,
        request    TYPE string,
        text       TYPE string,
        owner      TYPE string,
        is_default TYPE abap_bool, " Contains the option
      END OF ts_task,
      tt_task TYPE STANDARD TABLE OF ts_task WITH EMPTY KEY,

      BEGIN OF ts_transport,
        package_id TYPE string,
        option_id  TYPE string,
        position   TYPE i,
        request    TYPE string,
        task       TYPE string,
        text       TYPE string,
        owner      TYPE string,
        changed    TYPE string,
        time       TYPE string,
        status     TYPE string, " E070-TRSTATUS
        adt_url    TYPE string,
      END OF ts_transport,
      tt_transport TYPE STANDARD TABLE OF ts_transport WITH EMPTY KEY,

      BEGIN OF ts_new_value,
        name  TYPE string,
        value TYPE string, " Wire format
      END OF ts_new_value,
      tt_new_value TYPE STANDARD TABLE OF ts_new_value WITH EMPTY KEY,

      "! Field catalog of a table (as in SAP GUI)
      BEGIN OF ts_catalog_column,
        name     TYPE string,
        label    TYPE string,
        ui_type  TYPE string,
        rollname TYPE string,
        f4_table TYPE string,
        sys_type TYPE string,
        length   TYPE i,
        decimals TYPE i,
      END OF ts_catalog_column,
      tt_catalog_column TYPE STANDARD TABLE OF ts_catalog_column WITH EMPTY KEY,

      "! One table: the field itself or a table in its columns (PATH = FIELD/COLUMN/...)
      BEGIN OF ts_catalog,
        path        TYPE string,
        table_kind  TYPE string, " S O H
        unique      TYPE abap_bool,
        key_defkind TYPE string, " D U E
        key         TYPE string_table,
        columns     TYPE tt_catalog_column,
      END OF ts_catalog,
      tt_catalog TYPE STANDARD TABLE OF ts_catalog WITH EMPTY KEY,

      "! Technical settings of a field
      BEGIN OF ts_new_setting,
        name        TYPE string,
        label       TYPE string,
        rollname    TYPE string,
        is_editable TYPE abap_bool,
        deleted     TYPE abap_bool,
        catalog     TYPE string, " JSON of tt_catalog. Initial = the same
      END OF ts_new_setting,
      tt_new_setting TYPE STANDARD TABLE OF ts_new_setting WITH EMPTY KEY,

      BEGIN OF ts_change,
        version        TYPE string,
        task           TYPE string,
        description    TYPE string,
        prev_value_cnt TYPE i,
        menu_mode      TYPE string, " Initial = the same
        t_value        TYPE tt_new_value,
        t_setting      TYPE tt_new_setting,
        field_order    TYPE string_table, " Names in the new order. Initial = the same
      END OF ts_change.

    CLASS-METHODS get_settings
      RETURNING VALUE(rs_settings) TYPE ts_settings
      RAISING   zcx_aqo_ui5.

    "! @parameter iv_search | Text in the values
    CLASS-METHODS get_list
      IMPORTING iv_search        TYPE string OPTIONAL
      RETURNING VALUE(rt_option) TYPE tt_option
      RAISING   zcx_aqo_ui5.

    CLASS-METHODS open
      IMPORTING iv_package_id    TYPE csequence
                iv_option_id     TYPE csequence
      RETURNING VALUE(ro_option) TYPE REF TO zcl_aqo_ui5_option
      RAISING   zcx_aqo_ui5.

    METHODS get_header
      RETURNING VALUE(rs_option) TYPE ts_option.

    METHODS get_fields
      RETURNING VALUE(rt_field) TYPE tt_field.

    METHODS get_history
      IMPORTING iv_name           TYPE csequence
      RETURNING VALUE(rt_history) TYPE tt_history
      RAISING   zcx_aqo_ui5.

    "! Open tasks for saving of the option
    METHODS get_tasks
      RETURNING VALUE(rt_task) TYPE tt_task.

    "! Requests with the option
    METHODS get_transports
      RETURNING VALUE(rt_transport) TYPE tt_transport.

    "! The same option in another system
    METHODS get_remote_fields
      IMPORTING iv_destination  TYPE string
      RETURNING VALUE(rt_field) TYPE zcl_aqo_ui5_remote=>tt_field
      RAISING   zcx_aqo_ui5.

    METHODS get_usages
      RETURNING VALUE(rt_usage) TYPE zcl_aqo_ui5_code=>tt_usage.

    METHODS get_value
      IMPORTING iv_name         TYPE csequence
      RETURNING VALUE(ro_value) TYPE REF TO zcl_aqo_ui5_value
      RAISING   zcx_aqo_ui5.

    "! @parameter rv_info | Message for the user
    METHODS save_changes
      IMPORTING is_change      TYPE ts_change
      RETURNING VALUE(rv_info) TYPE string
      RAISING   zcx_aqo_ui5.

    "! Whole option
    METHODS delete_option
      IMPORTING iv_version     TYPE string
                iv_task        TYPE string
      RETURNING VALUE(rv_info) TYPE string
      RAISING   zcx_aqo_ui5.

  PROTECTED SECTION.
    METHODS transport REDEFINITION.

  PRIVATE SECTION.
    TYPES tt_lock TYPE STANDARD TABLE OF seqg3 WITH EMPTY KEY.

    "! Transport task selected by the user
    DATA mv_task TYPE e070-trkorr.

    CLASS-METHODS _can_edit
      RETURNING VALUE(rv_ok) TYPE abap_bool.
    CLASS-METHODS _check_view_authority
      RAISING zcx_aqo_ui5.
    CLASS-METHODS _has_tcode
      IMPORTING iv_tcode     TYPE sytcode
      RETURNING VALUE(rv_ok) TYPE abap_bool.
    CLASS-METHODS _get_date
      IMPORTING iv_date        TYPE d
      RETURNING VALUE(rv_date) TYPE string.
    CLASS-METHODS _get_locks
      RETURNING VALUE(rt_lock) TYPE tt_lock.
    CLASS-METHODS _get_locked_by
      IMPORTING it_lock        TYPE tt_lock
                is_db_key      TYPE zcl_aqo_helper=>ts_db_key
      RETURNING VALUE(rv_user) TYPE string.

    CLASS-METHODS _get_request_text
      IMPORTING iv_request     TYPE e070-trkorr
      RETURNING VALUE(rv_text) TYPE string.

    "! Name (LOGIN), or LOGIN if the user has no name
    CLASS-METHODS _get_user_text
      IMPORTING iv_login       TYPE csequence
      RETURNING VALUE(rv_text) TYPE string.

    "! AQO keeps no "last saved by": the last change of a value
    METHODS _get_last_change
      RETURNING VALUE(rv_text) TYPE string.

    METHODS _apply_order
      IMPORTING it_order          TYPE string_table
      RETURNING VALUE(rv_changed) TYPE abap_bool
      RAISING   zcx_aqo_ui5.

    METHODS _load
      IMPORTING is_db_key TYPE zcl_aqo_helper=>ts_db_key
      RAISING   zcx_aqo_ui5.
    METHODS _get_version
      RETURNING VALUE(rv_version) TYPE string.
    METHODS _needs_task
      RETURNING VALUE(rv_ok) TYPE abap_bool.
    METHODS _is_editable
      IMPORTING is_field_value TYPE zcl_aqo_helper=>ts_field_value
      RETURNING VALUE(rv_ok)   TYPE abap_bool.
    METHODS _get_last
      IMPORTING is_field_value    TYPE zcl_aqo_helper=>ts_field_value
      RETURNING VALUE(rs_history) TYPE zcl_aqo_helper=>ts_history_value.

    "! Authority check, lock, rollback
    METHODS _execute
      IMPORTING is_change      TYPE ts_change
                iv_delete      TYPE abap_bool DEFAULT abap_false
      RETURNING VALUE(rv_info) TYPE string
      RAISING   zcx_aqo_ui5.
    METHODS _save_locked
      IMPORTING is_change      TYPE ts_change
      RETURNING VALUE(rv_info) TYPE string
      RAISING   zcx_aqo_ui5.
    METHODS _delete_locked
      IMPORTING iv_task        TYPE string
      RETURNING VALUE(rv_info) TYPE string
      RAISING   zcx_aqo_ui5.
    METHODS _apply_header
      IMPORTING is_change         TYPE ts_change
      RETURNING VALUE(rv_changed) TYPE abap_bool
      RAISING   zcx_aqo_ui5.
    METHODS _apply_values
      IMPORTING it_value          TYPE tt_new_value
      RETURNING VALUE(rv_changed) TYPE abap_bool
      RAISING   zcx_aqo_ui5.
    METHODS _apply_value
      IMPORTING is_value          TYPE ts_new_value
      RETURNING VALUE(rv_changed) TYPE abap_bool
      RAISING   zcx_aqo_ui5.
    METHODS _apply_settings
      IMPORTING it_setting        TYPE tt_new_setting
      RETURNING VALUE(rv_changed) TYPE abap_bool
      RAISING   zcx_aqo_ui5.
    METHODS _apply_setting
      IMPORTING is_setting        TYPE ts_new_setting
      RETURNING VALUE(rv_changed) TYPE abap_bool
      RAISING   zcx_aqo_ui5.
    METHODS _check_rollname
      IMPORTING is_field_desc TYPE zcl_eui_type=>ts_field_desc
                iv_path       TYPE string
                iv_text_path  TYPE string
                iv_rollname   TYPE string
      RAISING   zcx_aqo_ui5.
    METHODS _check_label
      IMPORTING iv_path      TYPE string
                iv_text_path TYPE string
                iv_label     TYPE string
      RETURNING VALUE(rv_label) TYPE zcl_eui_type=>ts_field_desc-label
      RAISING   zcx_aqo_ui5.
    CLASS-METHODS _get_catalog
      IMPORTING is_field_desc TYPE zcl_eui_type=>ts_field_desc
                iv_path       TYPE string
      CHANGING  ct_catalog    TYPE tt_catalog.
    METHODS _apply_catalog_json
      IMPORTING iv_json    TYPE string
      CHANGING  cs_field   TYPE zcl_aqo_helper=>ts_field_value
                cv_changed TYPE abap_bool
      RAISING   zcx_aqo_ui5.
    METHODS _apply_catalog
      IMPORTING it_catalog  TYPE tt_catalog
                iv_path     TYPE string
                iv_field    TYPE string
      CHANGING  cs_desc     TYPE zcl_eui_type=>ts_field_desc
                cv_changed  TYPE abap_bool
      RAISING   zcx_aqo_ui5.
    METHODS _raise_setting
      IMPORTING iv_path TYPE string
                iv_text TYPE string
      RAISING   zcx_aqo_ui5.
    METHODS _check_dev
      RAISING zcx_aqo_ui5.
    METHODS _check_task
      IMPORTING iv_task TYPE string
      RAISING   zcx_aqo_ui5.
ENDCLASS.



CLASS zcl_aqo_ui5_option IMPLEMENTATION.

  METHOD get_settings.
    _check_view_authority( ).
    rs_settings = VALUE #( id        = `1`
                           is_dev    = zcl_aqo_helper=>is_dev_mandt( )
                           can_edit  = _can_edit( )
                           user_name = sy-uname
                           sys_id    = sy-sysid
                           client    = sy-mandt ).
  ENDMETHOD.


  METHOD get_list.
    _check_view_authority( ).

    SELECT o~package_id, o~option_id, o~description, o~created_date, o~created_uname, o~created_name_txt,
           o~prev_value_cnt, o~mainprogram, o~include, o~blocktype, t~ctext
      FROM ztaqo_option AS o
      LEFT OUTER JOIN tdevct AS t ON t~devclass = o~package_id
                                 AND t~spras    = @sy-langu
      ORDER BY o~package_id, o~option_id
      INTO TABLE @DATA(lt_db).

    " BAdI options (ZCL_AQO_OPTION=>FIND_BADI): the option is the interface, in the package of the interface
    TYPES: BEGIN OF ts_intf,
             devclass TYPE tadir-devclass,
             obj_name TYPE tadir-obj_name,
           END OF ts_intf.
    DATA lt_intf TYPE STANDARD TABLE OF ts_intf WITH EMPTY KEY.
    DATA lt_badi TYPE HASHED TABLE OF zcl_aqo_helper=>ts_db_key WITH UNIQUE KEY package_id option_id.
    lt_intf = VALUE #( FOR ls_key IN lt_db ( devclass = ls_key-package_id
                                            obj_name = ls_key-option_id ) ).
    IF lt_intf IS NOT INITIAL.
      SELECT devclass, obj_name
        FROM tadir
        FOR ALL ENTRIES IN @lt_intf
        WHERE pgmid    = 'R3TR'
          AND object   = 'INTF'
          AND obj_name = @lt_intf-obj_name
          AND devclass = @lt_intf-devclass
        INTO TABLE @DATA(lt_intf_found).
      lt_badi = VALUE #( FOR ls_found IN lt_intf_found ( package_id = ls_found-devclass
                                                    option_id  = CONV #( ls_found-obj_name ) ) ).
    ENDIF.

    " Find in values (the same way as in SAP GUI: case-insensitive substring)
    DATA lt_found TYPE HASHED TABLE OF zcl_aqo_helper=>ts_db_key WITH UNIQUE KEY package_id option_id.
    IF iv_search IS NOT INITIAL.
      DATA(lv_search) = escape( val    = iv_search
                                format = cl_abap_format=>e_xml_text ).
      SELECT package_id, option_id, fields
        FROM ztaqo_option
        INTO TABLE @DATA(lt_value).
      LOOP AT lt_value ASSIGNING FIELD-SYMBOL(<ls_value>).
        CHECK zcl_eui_conv=>xstring_to_string( <ls_value>-fields ) CS lv_search.
        INSERT VALUE #( package_id = <ls_value>-package_id
                        option_id  = <ls_value>-option_id ) INTO TABLE lt_found.
      ENDLOOP.
    ENDIF.

    DATA(lt_lock) = _get_locks( ).
    LOOP AT lt_db ASSIGNING FIELD-SYMBOL(<ls_db>).
      DATA(ls_db_key) = VALUE zcl_aqo_helper=>ts_db_key( package_id = <ls_db>-package_id
                                                         option_id  = <ls_db>-option_id ).
      IF iv_search IS NOT INITIAL.
        CHECK line_exists( lt_found[ KEY primary_key COMPONENTS package_id = ls_db_key-package_id
                                                                option_id  = ls_db_key-option_id ] ).
      ENDIF.

      DATA lv_caller TYPE string.
      zcl_aqo_helper=>get_last_call_info(
        EXPORTING is_last_call = CORRESPONDING #( <ls_db> )
        IMPORTING ev_name      = lv_caller ).

      APPEND VALUE #( package_id     = <ls_db>-package_id
                      option_id      = <ls_db>-option_id
                      package_text   = <ls_db>-ctext
                      description    = <ls_db>-description
                      created_date   = _get_date( <ls_db>-created_date )
                      created_by     = <ls_db>-created_uname
                      created_name   = <ls_db>-created_name_txt
                      prev_value_cnt = <ls_db>-prev_value_cnt
                      caller         = lv_caller
                      is_badi        = xsdbool( line_exists( lt_badi[ package_id = ls_db_key-package_id
                                                                      option_id  = ls_db_key-option_id ] ) )
                      locked_by      = _get_locked_by( it_lock   = lt_lock
                                                       is_db_key = ls_db_key ) ) TO rt_option.
    ENDLOOP.
  ENDMETHOD.


  METHOD open.
    _check_view_authority( ).

    ro_option = NEW #( ).
    ro_option->_load( VALUE #( package_id = iv_package_id
                               option_id  = iv_option_id ) ).
  ENDMETHOD.


  METHOD _load.
    CLEAR mt_field_value.
    SELECT SINGLE *
      FROM ztaqo_option
      WHERE package_id = @is_db_key-package_id
        AND option_id  = @is_db_key-option_id
      INTO @ms_db_item
      BYPASSING BUFFER.
    IF sy-subrc <> 0.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text   = |{ 'Option is not found'(onf) } { is_db_key-package_id } { is_db_key-option_id }|
          iv_status = zcx_aqo_ui5=>mc_status-not_found.
    ENDIF.

    TRY.
        CALL TRANSFORMATION id
         SOURCE XML ms_db_item-fields
         RESULT field_opt = mt_field_value.
      CATCH cx_xslt_runtime_error INTO DATA(lo_error).
        RAISE EXCEPTION TYPE zcx_aqo_ui5 EXPORTING previous = lo_error.
    ENDTRY.
  ENDMETHOD.


  METHOD get_header.
    DATA(ls_db_key) = CORRESPONDING zcl_aqo_helper=>ts_db_key( ms_db_item ).

    rs_option = VALUE #( package_id     = ms_db_item-package_id
                         option_id      = ms_db_item-option_id
                         description    = ms_db_item-description
                         created_date   = _get_date( ms_db_item-created_date )
                         created_by     = ms_db_item-created_uname
                         created_name   = ms_db_item-created_name_txt
                         prev_value_cnt = ms_db_item-prev_value_cnt
                         version        = _get_version( )
                         menu_mode      = ms_db_item-menu_mode
                         call_program   = ms_db_item-last_call-mainprogram
                         call_include   = ms_db_item-last_call-include
                         call_line      = ms_db_item-last_call-line
                         call_block     = ms_db_item-last_call-blockname
                         call_url       = zcl_aqo_ui5_code=>get_adt_url( iv_program = ms_db_item-last_call-mainprogram
                                                                         iv_include = ms_db_item-last_call-include
                                                                         iv_line    = ms_db_item-last_call-line )
                         can_edit       = _can_edit( )
                         needs_task     = _needs_task( )
                         locked_by      = _get_locked_by( it_lock   = _get_locks( )
                                                          is_db_key = ls_db_key )
                         is_badi        = xsdbool( line_exists( mt_field_value[ name = zcl_aqo_option=>mc_badi-table ] ) ) ).
    rs_option-can_edit_head = xsdbool( rs_option-can_edit = abap_true
                                   AND zcl_aqo_helper=>is_dev_mandt( ) = abap_true ).

    zcl_aqo_helper=>get_last_call_info( EXPORTING is_last_call = ms_db_item-last_call
                                        IMPORTING ev_name      = rs_option-caller ).
    SELECT SINGLE ctext
      FROM tdevct
      WHERE devclass = @ms_db_item-package_id
        AND spras    = @sy-langu
      INTO @rs_option-package_text.
  ENDMETHOD.


  METHOD get_fields.
    LOOP AT mt_field_value ASSIGNING FIELD-SYMBOL(<ls_field_value>).
      DATA(ls_last) = _get_last( <ls_field_value> ).

      DATA(ls_field) = VALUE ts_field(
        package_id  = ms_db_item-package_id
        option_id   = ms_db_item-option_id
        name        = <ls_field_value>-name
        position    = sy-tabix
        label       = <ls_field_value>-label
        ui_type     = <ls_field_value>-ui_type
        rollname    = <ls_field_value>-rollname
        is_editable = <ls_field_value>-is_editable
        history_cnt = lines( <ls_field_value>-value )
        changed     = _get_date( ls_last-changed )
        changed_by  = ls_last-login ).
      TRY.
          DATA(lo_value) = NEW zcl_aqo_ui5_value( <ls_field_value>-field_desc ).
          DATA(ls_meta) = lo_value->get_meta( ).
          ls_field-ui_type    = ls_meta-ui_type.
          ls_field-label      = ls_meta-label.
          ls_field-meta_json  = lo_value->get_meta_json( ).
          ls_field-value_json = lo_value->to_wire( lo_value->read_stored( ls_last-h_value ) ).
          ls_field-can_edit   = _is_editable( <ls_field_value> ).
          IF <ls_field_value>-ui_type = zcl_eui_type=>mc_ui_type-table.
            DATA(lt_catalog) = VALUE tt_catalog( ).
            _get_catalog( EXPORTING is_field_desc = <ls_field_value>-field_desc
                                    iv_path       = ls_field-name
                          CHANGING  ct_catalog    = lt_catalog ).
            ls_field-catalog_json = /ui2/cl_json=>serialize( data = lt_catalog ).
          ENDIF.
        CATCH zcx_aqo_ui5 INTO DATA(lo_error).
          " Stays as is in the database
          ls_field-error = lo_error->get_text( ).
      ENDTRY.
      APPEND ls_field TO rt_field.
    ENDLOOP.
  ENDMETHOD.


  METHOD get_history.
    DATA(lo_value) = get_value( iv_name ).

    READ TABLE mt_field_value ASSIGNING FIELD-SYMBOL(<ls_field_value>)
      WITH TABLE KEY name = iv_name.
    DATA(lv_count) = lines( <ls_field_value>-value ).

    LOOP AT <ls_field_value>-value ASSIGNING FIELD-SYMBOL(<ls_value>).
      DATA(ls_history) = VALUE ts_history( package_id = ms_db_item-package_id
                                           option_id  = ms_db_item-option_id
                                           name       = iv_name
                                           position   = lv_count - sy-tabix + 1
                                           changed    = _get_date( <ls_value>-changed )
                                           changed_by = <ls_value>-login
                                           is_current = xsdbool( sy-tabix = lv_count ) ).
      TRY.
          ls_history-value_json = lo_value->to_wire( lo_value->read_stored( <ls_value>-h_value ) ).
        CATCH zcx_aqo_ui5 INTO DATA(lo_error).
          ls_history-error = lo_error->get_text( ).
      ENDTRY.
      " The newest is the first
      INSERT ls_history INTO rt_history INDEX 1.
    ENDLOOP.
  ENDMETHOD.


  METHOD get_value.
    READ TABLE mt_field_value ASSIGNING FIELD-SYMBOL(<ls_field_value>)
      WITH TABLE KEY name = iv_name.
    IF sy-subrc <> 0.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text   = |{ 'Unknown field'(unf) } { iv_name }|
          iv_status = zcx_aqo_ui5=>mc_status-not_found.
    ENDIF.
    ro_value = NEW #( <ls_field_value>-field_desc ).
  ENDMETHOD.


  METHOD get_tasks.
    CHECK _needs_task( ) = abap_true.

    zcl_aqo_helper=>get_request_info(
      EXPORTING iv_table_name = 'ZTAQO_OPTION'
                iv_key1       = ms_db_item-package_id
                iv_key2       = ms_db_item-option_id
      IMPORTING es_e071k      = DATA(ls_e071k) ).

    " Not released tasks which already contain the option (see ZCL_AQO_HELPER=>FIND_REQUEST)
    SELECT DISTINCT e070~trkorr, e070~strkorr, e070~as4user
      FROM e070
      INNER JOIN e071k ON e071k~trkorr = e070~trkorr
      WHERE e071k~pgmid      = @ls_e071k-pgmid
        AND e071k~object     = @ls_e071k-object
        AND e071k~objname    = @ls_e071k-objname
        AND e071k~mastertype = @ls_e071k-mastertype
        AND e071k~mastername = @ls_e071k-mastername
        AND e071k~tabkey     = @ls_e071k-tabkey
        AND e070~trstatus    IN ( 'D', 'L' )
        AND e070~strkorr     <> @space
      INTO TABLE @DATA(lt_default).

    " Own open tasks of workbench requests
    SELECT e070~trkorr, e070~strkorr, e070~as4user
      FROM e070
      INNER JOIN e070 AS req ON req~trkorr = e070~strkorr
      WHERE e070~as4user    = @sy-uname
        AND e070~trstatus   IN ( 'D', 'L' )
        AND e070~trfunction IN ( 'S', 'R', 'X' )
        AND req~trfunction  = 'K'
        AND req~trstatus    IN ( 'D', 'L' )
      ORDER BY e070~trkorr DESCENDING
      INTO TABLE @DATA(lt_own).

    DATA(lt_all) = lt_default.
    LOOP AT lt_own ASSIGNING FIELD-SYMBOL(<ls_own>).
      IF NOT line_exists( lt_all[ trkorr = <ls_own>-trkorr ] ).
        APPEND <ls_own> TO lt_all.
      ENDIF.
    ENDLOOP.

    LOOP AT lt_all ASSIGNING FIELD-SYMBOL(<ls_all>).
      APPEND VALUE #( package_id = ms_db_item-package_id
                      option_id  = ms_db_item-option_id
                      task       = <ls_all>-trkorr
                      request    = <ls_all>-strkorr
                      text       = _get_request_text( <ls_all>-strkorr )
                      owner      = <ls_all>-as4user
                      is_default = xsdbool( line_exists( lt_default[ trkorr = <ls_all>-trkorr ] ) ) ) TO rt_task.
    ENDLOOP.
  ENDMETHOD.


  METHOD save_changes.
    rv_info = _execute( is_change ).
  ENDMETHOD.


  METHOD delete_option.
    rv_info = _execute( is_change = VALUE #( version = iv_version
                                             task    = iv_task )
                        iv_delete = abap_true ).
  ENDMETHOD.


  METHOD _execute.
    IF _can_edit( ) = abap_false.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text   = 'No authorization to change options'(nae)
          iv_status = zcx_aqo_ui5=>mc_status-forbidden.
    ENDIF.

    IF lock( ) <> abap_true.
      MESSAGE ID sy-msgid TYPE 'S' NUMBER sy-msgno
         WITH sy-msgv1 sy-msgv2 sy-msgv3 sy-msgv4 INTO DATA(lv_message).
      DATA(lv_locked_by) = _get_locked_by( it_lock   = _get_locks( )
                                           is_db_key = CORRESPONDING #( ms_db_item ) ).
      IF lv_locked_by IS NOT INITIAL.
        lv_message = replace( val  = 'The option is locked by &1'(lkb)
                              sub  = '&1'
                              with = lv_locked_by ).
      ENDIF.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text   = lv_message
          iv_status = zcx_aqo_ui5=>mc_status-locked.
    ENDIF.

    TRY.
        " Could be changed by another user
        _load( CORRESPONDING #( ms_db_item ) ).
        IF is_change-version <> _get_version( ).
          RAISE EXCEPTION TYPE zcx_aqo_ui5
            EXPORTING
              iv_text   = condense( |{ 'The option was changed by another user. Please reload it'(cnf) } { _get_last_change( ) }| )
              iv_status = zcx_aqo_ui5=>mc_status-conflict.
        ENDIF.

        IF iv_delete = abap_true.
          rv_info = _delete_locked( is_change-task ).
        ELSE.
          rv_info = _save_locked( is_change ).
        ENDIF.
        lock( iv_unlock = abap_true ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        lock( iv_unlock = abap_true ).
        RAISE EXCEPTION lo_error.
      CATCH cx_root INTO DATA(lo_root) ##CATCH_ALL. " ZCX_AQO_EXCEPTION, errors of hooks
        ROLLBACK WORK.
        lock( iv_unlock = abap_true ).
        RAISE EXCEPTION TYPE zcx_aqo_ui5 EXPORTING previous = lo_root.
    ENDTRY.
  ENDMETHOD.


  METHOD _save_locked.
    DATA(lv_changed_head)    = _apply_header( is_change ).
    DATA(lv_changed_value)   = _apply_values( is_change-t_value ).
    DATA(lv_changed_setting) = _apply_settings( is_change-t_setting ).
    DATA(lv_changed_order)   = _apply_order( is_change-field_order ).
    IF lv_changed_head = abap_false AND lv_changed_value = abap_false AND lv_changed_setting = abap_false
       AND lv_changed_order = abap_false.
      rv_info = 'No changes'(noc).
      RETURN.
    ENDIF.

    _check_task( is_change-task ).
    mv_task = is_change-task.

    " Keeps LAST_CALL
    rv_info = save( is_db      = ms_db_item
                    iv_confirm = abap_false ).
  ENDMETHOD.


  METHOD _delete_locked.
    _check_dev( ).
    _check_task( iv_task ).
    mv_task = iv_task.

    rv_info = delete( ).

    SELECT SINGLE @abap_true
      FROM ztaqo_option
      WHERE package_id = @ms_db_item-package_id
        AND option_id  = @ms_db_item-option_id
      INTO @DATA(lv_exists).
    IF lv_exists = abap_true.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text = |{ 'The option was not deleted'(ond) } { rv_info }|.
    ENDIF.
    " The core leaves it to the dialog step
    COMMIT WORK AND WAIT.
  ENDMETHOD.


  METHOD _check_dev.
    IF zcl_aqo_helper=>is_dev_mandt( ) <> abap_true.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text   = 'It can be changed only in DEV'(hdv)
          iv_status = zcx_aqo_ui5=>mc_status-forbidden.
    ENDIF.
  ENDMETHOD.


  METHOD _apply_header.
    DATA lv_menu_mode TYPE ztaqo_option-menu_mode.
    lv_menu_mode = ms_db_item-menu_mode.
    IF is_change-menu_mode IS NOT INITIAL.
      IF is_change-menu_mode NA '012' OR strlen( is_change-menu_mode ) <> 1.
        _raise_setting( iv_path = `MenuMode`
                        iv_text = |{ 'Unknown menu mode'(umm) }| ).
      ENDIF.
      lv_menu_mode = is_change-menu_mode.
    ENDIF.

    CHECK is_change-description    <> ms_db_item-description
       OR is_change-prev_value_cnt <> ms_db_item-prev_value_cnt
       OR lv_menu_mode             <> ms_db_item-menu_mode.

    _check_dev( ).

    " Could be already wrong in the database
    IF is_change-prev_value_cnt <> ms_db_item-prev_value_cnt AND is_change-prev_value_cnt NOT BETWEEN 1 AND 7.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          it_message = VALUE #( ( path = `PrevValueCnt`
                                  text = 'Number of previous values must be between 1 and 7'(pvc) ) ).
    ENDIF.

    IF strlen( is_change-description ) > cl_abap_elemdescr=>describe_by_data( ms_db_item-description )->length / cl_abap_char_utilities=>charsize.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          it_message = VALUE #( ( path = `Description`
                                  text = 'Description is too long'(dtl) ) ).
    ENDIF.

    ms_db_item-description    = is_change-description.
    ms_db_item-prev_value_cnt = is_change-prev_value_cnt.
    ms_db_item-menu_mode      = lv_menu_mode.
    rv_changed = abap_true.
  ENDMETHOD.


  METHOD _apply_values.
    " Collect errors of all fields
    DATA lt_message TYPE zcx_aqo_ui5=>tt_message.
    DATA lv_status  TYPE i.

    LOOP AT it_value ASSIGNING FIELD-SYMBOL(<ls_value>).
      TRY.
          IF _apply_value( <ls_value> ) = abap_true.
            rv_changed = abap_true.
          ENDIF.
        CATCH zcx_aqo_ui5 INTO DATA(lo_error).
          lv_status = nmax( val1 = lv_status
                            val2 = lo_error->mv_status ).
          APPEND LINES OF lo_error->mt_message TO lt_message.
      ENDTRY.
    ENDLOOP.

    IF lt_message IS NOT INITIAL.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          it_message = lt_message
          iv_status  = lv_status.
    ENDIF.
  ENDMETHOD.


  METHOD _apply_value.
    DATA(lo_value) = get_value( is_value-name ).

    READ TABLE mt_field_value ASSIGNING FIELD-SYMBOL(<ls_field_value>)
      WITH TABLE KEY name = is_value-name.
    IF _is_editable( <ls_field_value> ) = abap_false.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          it_message = VALUE #( ( path = is_value-name
                                  text = |{ is_value-name }: { 'The field is not editable'(fne) }| ) )
          iv_status  = zcx_aqo_ui5=>mc_status-forbidden.
    ENDIF.

    " Current value (remembers the texts of values)
    DATA(lr_old) = lo_value->read_stored( _get_last( <ls_field_value> )-h_value ).
    lo_value->to_wire( lr_old ).

    DATA(lr_new) = lo_value->from_wire( is_value-value ).

    " Compare data, not JSON texts
    ASSIGN lr_old->* TO FIELD-SYMBOL(<lv_old>).
    ASSIGN lr_new->* TO FIELD-SYMBOL(<lv_new>).
    CHECK <lv_old> <> <lv_new>.

    " Key of the line is write-protected -> copy. In place -> the order of fields is the same
    DATA(ls_field_value) = <ls_field_value>.
    add_history_value( EXPORTING iv_value       = zcl_eui_conv=>to_json( <lv_new> )
                       CHANGING  cs_field_value = ls_field_value ).
    <ls_field_value>-value = ls_field_value-value.
    rv_changed = abap_true.
  ENDMETHOD.


  METHOD _apply_settings.
    CHECK it_setting IS NOT INITIAL.
    _check_dev( ).

    " Collect errors of all fields
    DATA lt_message TYPE zcx_aqo_ui5=>tt_message.
    LOOP AT it_setting ASSIGNING FIELD-SYMBOL(<ls_setting>).
      TRY.
          IF _apply_setting( <ls_setting> ) = abap_true.
            rv_changed = abap_true.
          ENDIF.
        CATCH zcx_aqo_ui5 INTO DATA(lo_error).
          APPEND LINES OF lo_error->mt_message TO lt_message.
      ENDTRY.
    ENDLOOP.

    IF lt_message IS NOT INITIAL.
      RAISE EXCEPTION TYPE zcx_aqo_ui5 EXPORTING it_message = lt_message.
    ENDIF.
  ENDMETHOD.


  METHOD _apply_setting.
    READ TABLE mt_field_value ASSIGNING FIELD-SYMBOL(<ls_field_value>)
      WITH TABLE KEY name = is_setting-name.
    IF sy-subrc <> 0.
      _raise_setting( iv_path = is_setting-name
                      iv_text = |{ 'Unknown field'(unf) } { is_setting-name }| ).
    ENDIF.

    IF is_setting-deleted = abap_true.
      DELETE TABLE mt_field_value WITH TABLE KEY name = is_setting-name.
      rv_changed = abap_true.
      RETURN.
    ENDIF.

    " The same checks as in SAP GUI, but only for changes
    IF is_setting-label <> <ls_field_value>-label.
      <ls_field_value>-label = _check_label( iv_path      = is_setting-name
                                             iv_text_path = is_setting-name
                                             iv_label     = is_setting-label ).
      rv_changed = abap_true.
    ENDIF.

    DATA(lv_rollname) = to_upper( condense( is_setting-rollname ) ).
    IF lv_rollname <> <ls_field_value>-rollname.
      _check_rollname( is_field_desc = <ls_field_value>-field_desc
                       iv_path       = is_setting-name
                       iv_text_path  = is_setting-name
                       iv_rollname   = lv_rollname ).
      <ls_field_value>-rollname = lv_rollname.
      rv_changed = abap_true.
    ENDIF.

    IF is_setting-catalog IS NOT INITIAL.
      " The key of the hashed table is write-protected
      DATA(ls_field_value) = <ls_field_value>.
      DATA(lv_changed) = abap_false.
      _apply_catalog_json( EXPORTING iv_json    = is_setting-catalog
                           CHANGING  cs_field   = ls_field_value
                                     cv_changed = lv_changed ).
      IF lv_changed = abap_true.
        MODIFY TABLE mt_field_value FROM ls_field_value.
        rv_changed = abap_true.
      ENDIF.
    ENDIF.

    IF is_setting-is_editable <> <ls_field_value>-is_editable.
      <ls_field_value>-is_editable = is_setting-is_editable.
      rv_changed = abap_true.
    ENDIF.
  ENDMETHOD.


  METHOD _check_rollname.
    DATA lo_old TYPE REF TO cl_abap_typedescr.
    DATA lo_new TYPE REF TO cl_abap_typedescr.

    DATA(lv_name) = iv_text_path.
    IF is_field_desc-ui_type = zcl_eui_type=>mc_ui_type-table.
      _raise_setting( iv_path = iv_path
                      iv_text = |{ lv_name }: { 'The type of a table can be changed only in SAP GUI'(ttg) }| ).
    ENDIF.

    TRY.
        IF iv_rollname CP '*-*'.
          lo_new = zcl_eui_type=>create_type_descr( iv_rollname = iv_rollname ).
        ENDIF.
      CATCH cx_root ##CATCH_ALL. " No such type
        CLEAR lo_new.
    ENDTRY.
    IF lo_new IS NOT BOUND OR lo_new->kind <> cl_abap_typedescr=>kind_elem.
      _raise_setting( iv_path = iv_path
                      iv_text = |{ lv_name }: { 'Enter an existing TABLE-FIELD'(tfl) }| ).
    ENDIF.

    " The program declares it: only another table field of the same type
    TRY.
        DATA(ls_desc) = is_field_desc.
        IF ls_desc-ui_type = zcl_eui_type=>mc_ui_type-range.
          ls_desc-ui_type = zcl_eui_type=>mc_ui_type-char. " Type of LOW
        ENDIF.
        lo_old = zcl_eui_type=>create_type_descr( is_field_desc = ls_desc ).
      CATCH cx_root ##CATCH_ALL. " The old one is wrong
        RETURN.
    ENDTRY.
    IF lo_old->type_kind <> lo_new->type_kind
    OR lo_old->length    <> lo_new->length
    OR lo_old->decimals  <> lo_new->decimals.
      _raise_setting( iv_path = iv_path
                      iv_text = |{ lv_name }: { 'The type of the TABLE-FIELD is different'(tfd) } { iv_rollname }| ).
    ENDIF.
  ENDMETHOD.


  METHOD _check_label.
    IF condense( iv_label ) = ``.
      _raise_setting( iv_path = iv_path
                      iv_text = |{ iv_text_path }: { 'Enter a description of the field'(lbl) }| ).
    ENDIF.
    rv_label = iv_label.
    IF rv_label <> iv_label.
      _raise_setting( iv_path = iv_path
                      iv_text = |{ iv_text_path }: { 'Description is too long'(dtl) }| ).
    ENDIF.
  ENDMETHOD.


  METHOD _get_catalog.
    DATA(lt_sub) = zcl_eui_type=>get_sub_field_desc( is_field_desc ).

    APPEND VALUE #( path        = iv_path
                    table_kind  = is_field_desc-table_kind
                    unique      = is_field_desc-unique
                    key_defkind = is_field_desc-key_defkind
                    key         = VALUE #( FOR ls_key IN is_field_desc-key ( CONV #( ls_key-name ) ) )
                    columns     = VALUE #( FOR ls_sub IN lt_sub ( name     = ls_sub-name
                                                                  label    = ls_sub-label
                                                                  ui_type  = ls_sub-ui_type
                                                                  rollname = ls_sub-rollname
                                                                  f4_table = ls_sub-f4_table
                                                                  sys_type = ls_sub-sys_type
                                                                  length   = ls_sub-length
                                                                  decimals = ls_sub-decimals ) )
           ) TO ct_catalog.

    " Tables in tables
    LOOP AT lt_sub ASSIGNING FIELD-SYMBOL(<ls_sub>) WHERE ui_type = zcl_eui_type=>mc_ui_type-table. "#EC CI_HASHSEQ
      _get_catalog( EXPORTING is_field_desc = <ls_sub>
                              iv_path       = |{ iv_path }/{ <ls_sub>-name }|
                    CHANGING  ct_catalog    = ct_catalog ).
    ENDLOOP.
  ENDMETHOD.


  METHOD _apply_catalog_json.
    DATA(lv_name) = |{ cs_field-name }|.
    IF cs_field-ui_type <> zcl_eui_type=>mc_ui_type-table.
      _raise_setting( iv_path = lv_name
                      iv_text = |{ lv_name }: { 'Only a table has a field catalog'(oth) }| ).
    ENDIF.

    DATA lt_catalog TYPE tt_catalog.
    /ui2/cl_json=>deserialize( EXPORTING json = iv_json
                               CHANGING  data = lt_catalog ).

    DATA(ls_old) = cs_field-field_desc.
    DATA(lv_changed) = abap_false.
    _apply_catalog( EXPORTING it_catalog = lt_catalog
                              iv_path    = lv_name
                              iv_field   = lv_name
                    CHANGING  cs_desc    = cs_field-field_desc
                              cv_changed = lv_changed ).
    CHECK lv_changed = abap_true.

    " The new type must exist and the current value must fit into it (unique keys)
    DATA(lv_json) = _get_last( cs_field )-h_value.
    TRY.
        DATA(lv_old_ok) = abap_false.
        DATA(lo_old) = NEW zcl_aqo_ui5_value( ls_old ).
        lo_old->read_stored( lv_json ).
        lv_old_ok = abap_true.
      CATCH cx_root ##CATCH_ALL. " Wrong already
    ENDTRY.

    TRY.
        DATA(lo_new) = NEW zcl_aqo_ui5_value( cs_field-field_desc ).
      CATCH cx_root INTO DATA(lo_error) ##CATCH_ALL.
        _raise_setting( iv_path = lv_name
                        iv_text = |{ lv_name }: { 'Wrong table key'(wtk) } { lo_error->get_text( ) }| ).
    ENDTRY.

    IF lv_old_ok = abap_true.
      TRY.
          lo_new->read_stored( lv_json ).
        CATCH zcx_aqo_ui5.
          _raise_setting( iv_path = lv_name
                          iv_text = |{ lv_name }: { 'The current value has duplicate keys'(dpk) }| ).
      ENDTRY.
    ENDIF.

    cv_changed = abap_true.
  ENDMETHOD.


  METHOD _apply_catalog.
    DATA(lv_path) = iv_path.
    READ TABLE it_catalog ASSIGNING FIELD-SYMBOL(<ls_catalog>)
      WITH KEY path = iv_path.
    CHECK sy-subrc = 0. " Not sent - the same

    DATA(lt_sub) = zcl_eui_type=>get_sub_field_desc( cs_desc ).
    DATA(lv_changed) = abap_false.

    " Columns
    LOOP AT <ls_catalog>-columns ASSIGNING FIELD-SYMBOL(<ls_column>).
      DATA(lv_col_path) = |{ iv_path }/{ <ls_column>-name }|.
      READ TABLE lt_sub ASSIGNING FIELD-SYMBOL(<ls_sub>)
        WITH TABLE KEY name = to_upper( <ls_column>-name ).
      IF sy-subrc <> 0.
        _raise_setting( iv_path = iv_field
                        iv_text = |{ 'Unknown field'(unf) } { lv_col_path }| ).
      ENDIF.

      IF <ls_column>-label <> <ls_sub>-label.
        <ls_sub>-label = _check_label( iv_path      = iv_field
                                       iv_text_path = lv_col_path
                                       iv_label     = <ls_column>-label ).
        lv_changed = abap_true.
      ENDIF.

      DATA(lv_rollname) = to_upper( condense( <ls_column>-rollname ) ).
      IF lv_rollname <> <ls_sub>-rollname.
        _check_rollname( is_field_desc = <ls_sub>
                         iv_path       = iv_field
                         iv_text_path  = lv_col_path
                         iv_rollname   = lv_rollname ).
        <ls_sub>-rollname = lv_rollname.
        lv_changed = abap_true.
      ENDIF.

      " F4 from another table of the option (sorted or hashed) as in SAP GUI
      DATA(lv_f4_table) = to_upper( condense( <ls_column>-f4_table ) ).
      IF lv_f4_table <> <ls_sub>-f4_table.
        IF lv_f4_table IS NOT INITIAL.
          READ TABLE mt_field_value ASSIGNING FIELD-SYMBOL(<ls_f4>)
            WITH TABLE KEY name = lv_f4_table.
          IF sy-subrc <> 0
          OR lv_f4_table = iv_field
          OR <ls_f4>-ui_type <> zcl_eui_type=>mc_ui_type-table
          OR <ls_f4>-table_kind = cl_abap_tabledescr=>tablekind_std.
            _raise_setting( iv_path = iv_field
                            iv_text = |{ lv_col_path }: { 'F4 table must be another sorted or hashed table'(f4t) }| ).
          ENDIF.
        ENDIF.
        <ls_sub>-f4_table = lv_f4_table.
        lv_changed = abap_true.
      ENDIF.

      IF <ls_sub>-ui_type = zcl_eui_type=>mc_ui_type-table.
        _apply_catalog( EXPORTING it_catalog = it_catalog
                                  iv_path    = lv_col_path
                                  iv_field   = iv_field
                        CHANGING  cs_desc    = <ls_sub>
                                  cv_changed = lv_changed ).
      ENDIF.
    ENDLOOP.

    " Table properties
    DATA(lt_key) = VALUE abap_keydescr_tab( FOR lv_key IN <ls_catalog>-key ( name = to_upper( lv_key ) ) ).
    IF <ls_catalog>-table_kind  <> cs_desc-table_kind
    OR <ls_catalog>-unique      <> cs_desc-unique
    OR <ls_catalog>-key_defkind <> cs_desc-key_defkind
    OR lt_key                   <> cs_desc-key.
      IF  <ls_catalog>-table_kind <> cl_abap_tabledescr=>tablekind_std
      AND <ls_catalog>-table_kind <> cl_abap_tabledescr=>tablekind_sorted
      AND <ls_catalog>-table_kind <> cl_abap_tabledescr=>tablekind_hashed.
        _raise_setting( iv_path = iv_field
                        iv_text = |{ lv_path }: { 'Wrong table kind'(wtt) } { <ls_catalog>-table_kind }| ).
      ENDIF.
      IF  <ls_catalog>-key_defkind <> 'D'  " KEYDEFKIND_DEFAULT
      AND <ls_catalog>-key_defkind <> 'U'  " KEYDEFKIND_USER
      AND <ls_catalog>-key_defkind <> 'E'. " KEYDEFKIND_EMPTY
        _raise_setting( iv_path = iv_field
                        iv_text = |{ lv_path }: { 'Wrong key definition'(wkd) } { <ls_catalog>-key_defkind }| ).
      ENDIF.
      IF <ls_catalog>-key_defkind = 'U' AND lt_key IS INITIAL
      AND <ls_catalog>-table_kind <> cl_abap_tabledescr=>tablekind_std.
        _raise_setting( iv_path = iv_field
                        iv_text = |{ lv_path }: { 'Enter key fields'(ekf) }| ).
      ENDIF.
      IF <ls_catalog>-key_defkind <> 'U' AND lt_key IS NOT INITIAL.
        _raise_setting( iv_path = iv_field
                        iv_text = |{ lv_path }: { 'Key fields are only for a user-defined key'(kfu) }| ).
      ENDIF.
      LOOP AT lt_key ASSIGNING FIELD-SYMBOL(<ls_key>).
        READ TABLE lt_sub ASSIGNING <ls_sub> WITH TABLE KEY name = <ls_key>-name.
        IF sy-subrc <> 0 OR <ls_sub>-ui_type = zcl_eui_type=>mc_ui_type-table OR <ls_sub>-ui_type = zcl_eui_type=>mc_ui_type-range.
          _raise_setting( iv_path = iv_field
                          iv_text = |{ lv_path }: { 'Wrong key field'(wkf) } { <ls_key>-name }| ).
        ENDIF.
      ENDLOOP.

      cs_desc-table_kind  = <ls_catalog>-table_kind.
      cs_desc-unique      = <ls_catalog>-unique.
      cs_desc-key_defkind = <ls_catalog>-key_defkind.
      cs_desc-key         = lt_key.
      cv_changed = abap_true.
    ENDIF.

    IF lv_changed = abap_true.
      cs_desc-sub_fdesc = zcl_eui_conv=>to_json( im_data = lt_sub ).
      cv_changed = abap_true.
    ENDIF.
  ENDMETHOD.


  METHOD _raise_setting.
    RAISE EXCEPTION TYPE zcx_aqo_ui5
      EXPORTING
        it_message = VALUE #( ( path = iv_path
                                text = iv_text ) ).
  ENDMETHOD.


  METHOD get_usages.
    rt_usage = zcl_aqo_ui5_code=>get_usages( CORRESPONDING #( ms_db_item ) ).
  ENDMETHOD.


  METHOD get_remote_fields.
    DATA(ls_db_key) = CORRESPONDING zcl_aqo_helper=>ts_db_key( ms_db_item ).
    rt_field = zcl_aqo_ui5_remote=>compare( is_option      = zcl_aqo_ui5_remote=>read( iv_destination = iv_destination
                                                                                       is_db_key      = ls_db_key )
                                            iv_destination = iv_destination
                                            is_db_key      = ls_db_key
                                            it_local       = mt_field_value ).
  ENDMETHOD.


  METHOD get_transports.
    zcl_aqo_helper=>get_request_info(
      EXPORTING iv_table_name = 'ZTAQO_OPTION'
                iv_key1       = ms_db_item-package_id
                iv_key2       = ms_db_item-option_id
      IMPORTING es_e071k      = DATA(ls_e071k) ).

    SELECT DISTINCT e070~trkorr, e070~strkorr, e070~as4user, e070~as4date, e070~as4time, e070~trstatus
      FROM e071k
      INNER JOIN e070 ON e070~trkorr = e071k~trkorr
      WHERE e071k~pgmid      = @ls_e071k-pgmid
        AND e071k~object     = @ls_e071k-object
        AND e071k~objname    = @ls_e071k-objname
        AND e071k~mastertype = @ls_e071k-mastertype
        AND e071k~mastername = @ls_e071k-mastername
        AND e071k~tabkey     = @ls_e071k-tabkey
      ORDER BY e070~as4date DESCENDING, e070~as4time DESCENDING, e070~trkorr DESCENDING
      INTO TABLE @DATA(lt_db)
      UP TO 200 ROWS.

    LOOP AT lt_db ASSIGNING FIELD-SYMBOL(<ls_db>).
      DATA(lv_request) = <ls_db>-strkorr.
      IF lv_request IS INITIAL.
        " A released request contains objects of its tasks too, QAS and PROD have no tasks
        CHECK NOT line_exists( lt_db[ strkorr = <ls_db>-trkorr ] ).
        lv_request = <ls_db>-trkorr.
      ENDIF.

      APPEND VALUE #( package_id = ms_db_item-package_id
                      option_id  = ms_db_item-option_id
                      position   = lines( rt_transport ) + 1
                      request    = lv_request
                      task       = COND #( WHEN lv_request <> <ls_db>-trkorr THEN <ls_db>-trkorr )
                      text       = _get_request_text( lv_request )
                      owner      = <ls_db>-as4user
                      changed    = _get_date( <ls_db>-as4date )
                      time       = |{ <ls_db>-as4time TIME = ISO }|
                      status     = <ls_db>-trstatus
                      adt_url    = zcl_aqo_ui5_code=>get_request_url( lv_request ) ) TO rt_transport.
    ENDLOOP.
  ENDMETHOD.


  METHOD _get_request_text.
    SELECT SINGLE as4text
      FROM e07t
      WHERE trkorr = @iv_request
        AND langu  = @sy-langu
      INTO @rv_text.
    IF sy-subrc <> 0.
      SELECT SINGLE as4text FROM e07t WHERE trkorr = @iv_request INTO @rv_text ##WARN_OK.
    ENDIF.
  ENDMETHOD.


  METHOD _check_task.
    CHECK _needs_task( ) = abap_true.

    IF iv_task IS INITIAL.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text = 'Please select a transport task'(tsk).
    ENDIF.

    DATA(lt_task) = get_tasks( ).
    IF NOT line_exists( lt_task[ task = iv_task ] ).
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text = |{ 'The transport task cannot be used'(tnu) } { iv_task }|.
    ENDIF.
  ENDMETHOD.


  METHOD transport.
    " Temporary packages and PROD as in SAP GUI
    IF _needs_task( ) = abap_false.
      rv_info = super->transport( ).
      RETURN.
    ENDIF.

    IF mv_task IS INITIAL.
      zcx_aqo_exception=>raise_sys_error( iv_message = 'Please select a transport task'(tsk) ).
    ENDIF.

    zcl_aqo_helper=>get_request_info(
      EXPORTING iv_table_name = 'ZTAQO_OPTION'
                iv_key1       = ms_db_item-package_id
                iv_key2       = ms_db_item-option_id
      IMPORTING es_e071       = DATA(ls_e071)
                es_e071k      = DATA(ls_e071k) ).

    DATA lv_error TYPE string.
    zcl_aqo_helper=>put_2_request(
      EXPORTING it_e071       = VALUE #( ( ls_e071 ) )
                it_e071k      = VALUE #( ( ls_e071k ) )
      IMPORTING ev_request    = DATA(lv_request)
      CHANGING  cv_task       = mv_task
                cv_ok_message = lv_error ).

    " The base class would save it without a request
    IF lv_request IS INITIAL.
      zcx_aqo_exception=>raise_sys_error( iv_message = lv_error ).
    ENDIF.

    MESSAGE s023(zaqo_message) WITH ms_db_item-package_id ms_db_item-option_id '' lv_request INTO rv_info.
  ENDMETHOD.


  METHOD _get_version.
    TRY.
        cl_abap_message_digest=>calculate_hash_for_raw(
          EXPORTING if_algorithm  = 'SHA1'
                    if_data       = ms_db_item-fields
          IMPORTING ef_hashstring = DATA(lv_fields) ).
        cl_abap_message_digest=>calculate_hash_for_char(
          EXPORTING if_algorithm  = 'SHA1'
                    if_data       = |{ lv_fields }/{ ms_db_item-prev_value_cnt }/{ ms_db_item-menu_mode }/{ ms_db_item-description }|
          IMPORTING ef_hashstring = rv_version ).
      CATCH cx_abap_message_digest INTO DATA(lo_error).
        zcx_aqo_exception=>raise_sys_error( io_error = lo_error ).
    ENDTRY.
  ENDMETHOD.


  METHOD _needs_task.
    rv_ok = xsdbool( ms_db_item-package_id NP '$*'
                 AND zcl_aqo_helper=>is_dev_mandt( ) = abap_true ).
  ENDMETHOD.


  METHOD _is_editable.
    rv_ok = xsdbool( _can_edit( ) = abap_true
                 AND ( is_field_value-is_editable = abap_true
                    OR zcl_aqo_helper=>is_dev_mandt( ) = abap_true ) ).
  ENDMETHOD.


  METHOD _get_last.
    DATA(lv_count) = lines( is_field_value-value ).
    IF lv_count > 0.
      rs_history = is_field_value-value[ lv_count ].
    ENDIF.
  ENDMETHOD.


  METHOD _get_date.
    IF iv_date IS NOT INITIAL.
      rv_date = |{ iv_date DATE = ISO }|.
    ENDIF.
  ENDMETHOD.


  METHOD _get_locks.
    CALL FUNCTION 'ENQUEUE_READ'
      EXPORTING
        gname                 = 'ZTAQO_OPTION'
        guname                = space
      TABLES
        enq                   = rt_lock
      EXCEPTIONS
        communication_failure = 1
        system_failure        = 2
        OTHERS                = 3.
    IF sy-subrc <> 0.
      CLEAR rt_lock.
    ENDIF.
  ENDMETHOD.


  METHOD _get_locked_by.
    LOOP AT it_lock ASSIGNING FIELD-SYMBOL(<ls_lock>).
      CHECK <ls_lock>-garg CS is_db_key-package_id AND sy-fdpos = 0.
      DATA(lv_offset) = cl_abap_elemdescr=>describe_by_data( is_db_key-package_id )->length / cl_abap_char_utilities=>charsize.
      CHECK condense( <ls_lock>-garg+lv_offset ) = is_db_key-option_id
        AND condense( <ls_lock>-garg(lv_offset) ) = is_db_key-package_id.
      rv_user = _get_user_text( <ls_lock>-guname ).
      RETURN.
    ENDLOOP.
  ENDMETHOD.


  METHOD _get_user_text.
    CHECK iv_login IS NOT INITIAL.
    rv_text = iv_login.
    DATA lv_bname TYPE xubname.
    CHECK strlen( iv_login ) <= cl_abap_elemdescr=>describe_by_data( lv_bname )->length / cl_abap_char_utilities=>charsize.
    lv_bname = iv_login.

    SELECT SINGLE name_textc
      FROM user_addr
      WHERE bname = @lv_bname
      INTO @DATA(lv_name).
    rv_text = COND #( WHEN lv_name IS INITIAL THEN iv_login
                      ELSE |{ lv_name } ({ iv_login })| ).
  ENDMETHOD.


  METHOD _get_last_change.
    DATA ls_last TYPE zcl_aqo_helper=>ts_history_value.
    LOOP AT mt_field_value ASSIGNING FIELD-SYMBOL(<ls_field_value>).
      DATA(ls_value) = _get_last( <ls_field_value> ).
      IF ls_value-changed > ls_last-changed.
        ls_last = ls_value.
      ENDIF.
    ENDLOOP.
    CHECK ls_last-login IS NOT INITIAL.

    rv_text = replace( val  = replace( val  = 'Last change of a value: &1, &2'(lcv)
                                       sub  = '&1'
                                       with = _get_user_text( ls_last-login ) )
                       sub  = '&2'
                       with = |{ ls_last-changed DATE = USER }| ).
  ENDMETHOD.


  METHOD _apply_order.
    CHECK it_order IS NOT INITIAL.
    _check_dev( ).

    DATA lt_new LIKE mt_field_value.
    LOOP AT it_order INTO DATA(lv_name).
      " A field deleted in the same save is not there any more
      READ TABLE mt_field_value INTO DATA(ls_field) WITH TABLE KEY name = to_upper( lv_name ).
      CHECK sy-subrc = 0.
      INSERT ls_field INTO TABLE lt_new.
    ENDLOOP.

    " Not in the list = at the end
    LOOP AT mt_field_value INTO ls_field.
      INSERT ls_field INTO TABLE lt_new.
    ENDLOOP.

    rv_changed = xsdbool( VALUE string_table( FOR ls_old IN mt_field_value ( CONV #( ls_old-name ) ) )
                       <> VALUE string_table( FOR ls_now IN lt_new ( CONV #( ls_now-name ) ) ) ).
    mt_field_value = lt_new.
  ENDMETHOD.


  METHOD _has_tcode.
    AUTHORITY-CHECK OBJECT 'S_TCODE' ID 'TCD' FIELD iv_tcode.
    rv_ok = xsdbool( sy-subrc = 0 ).
  ENDMETHOD.


  METHOD _can_edit.
    rv_ok = xsdbool( _has_tcode( zcl_aqo_helper=>mc_prog-editor_tcode ) = abap_true
                  OR _has_tcode( 'ZAQO' ) = abap_true ).
  ENDMETHOD.


  METHOD _check_view_authority.
    CHECK _can_edit( ) = abap_false
      AND _has_tcode( zcl_aqo_helper=>mc_prog-viewer_tcode ) = abap_false.

    RAISE EXCEPTION TYPE zcx_aqo_ui5
      EXPORTING
        iv_text   = 'No authorization to view options'(nav)
        iv_status = zcx_aqo_ui5=>mc_status-forbidden.
  ENDMETHOD.
ENDCLASS.
