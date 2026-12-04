"! OData model of ZAQO_UI5_SRV (all properties are taken from ABAP structures)
CLASS zcl_aqo_ui5_mpc DEFINITION
  PUBLIC
  INHERITING FROM /iwbep/cl_mgw_push_abs_model
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    CONSTANTS:
      mc_model   TYPE /iwbep/med_mdl_technical_name VALUE 'ZAQO_UI5_MDL',
      mc_service TYPE /iwbep/med_grp_technical_name VALUE 'ZAQO_UI5_SRV',
      mc_version TYPE /iwbep/med_grp_version        VALUE '0001',

      BEGIN OF mc_set,
        settings         TYPE string VALUE 'Settings',
        options          TYPE string VALUE 'Options',
        fields           TYPE string VALUE 'Fields',
        history          TYPE string VALUE 'History',
        value_helps      TYPE string VALUE 'ValueHelps',
        value_help_rows  TYPE string VALUE 'ValueHelpRows',
        transport_tasks  TYPE string VALUE 'TransportTasks',
        option_changes   TYPE string VALUE 'OptionChanges',
        option_deletions TYPE string VALUE 'OptionDeletions',
        transports       TYPE string VALUE 'Transports',
        usages           TYPE string VALUE 'Usages',
        destinations     TYPE string VALUE 'Destinations',
        remote_fields    TYPE string VALUE 'RemoteFields',
      END OF mc_set.

    TYPES:
      BEGIN OF ts_value_help,
        package_id    TYPE string,
        option_id     TYPE string,
        path          TYPE string,
        help_id       TYPE string,
        text          TYPE string,
        return_column TYPE string,
        columns_json  TYPE string,
      END OF ts_value_help,
      tt_value_help TYPE STANDARD TABLE OF ts_value_help WITH EMPTY KEY,

      BEGIN OF ts_value_help_row,
        package_id   TYPE string,
        option_id    TYPE string,
        path         TYPE string,
        help_id      TYPE string,
        position     TYPE i,
        value        TYPE string,
        cells_json   TYPE string,
        more         TYPE abap_bool, " There are other rows
        filters_json TYPE string,    " Filter only
      END OF ts_value_help_row,
      tt_value_help_row TYPE STANDARD TABLE OF ts_value_help_row WITH EMPTY KEY,

      BEGIN OF ts_option_change,
        package_id     TYPE string,
        option_id      TYPE string,
        version        TYPE string,
        task           TYPE string,
        description    TYPE string,
        prev_value_cnt TYPE i,
        menu_mode      TYPE string,
        fields_json    TYPE string, " {"DATA":[{"NAME":"","VALUE":""}]}
        settings_json  TYPE string, " {"DATA":[{"NAME":"","LABEL":"","ROLLNAME":"","IS_EDITABLE":"","DELETED":""}]}
        info           TYPE string, " Message for the user
      END OF ts_option_change,

      BEGIN OF ts_option_deletion,
        package_id TYPE string,
        option_id  TYPE string,
        version    TYPE string,
        task       TYPE string,
        info       TYPE string, " Message for the user
      END OF ts_option_deletion.

    METHODS define            REDEFINITION.
    METHODS get_last_modified REDEFINITION.

    "! PREV_VALUE_CNT -> PrevValueCnt
    CLASS-METHODS get_property_name
      IMPORTING iv_field       TYPE csequence
      RETURNING VALUE(rv_name) TYPE string.

  PRIVATE SECTION.
    METHODS _add_entity
      IMPORTING iv_type      TYPE csequence
                iv_set       TYPE string
                iv_structure TYPE csequence
                iv_keys      TYPE string
                iv_creatable TYPE abap_bool DEFAULT abap_false
      RAISING   /iwbep/cx_mgw_med_exception.
ENDCLASS.



CLASS zcl_aqo_ui5_mpc IMPLEMENTATION.

  METHOD define.
    " No SUPER->DEFINE( ), there are no subscriptions
    model->set_schema_namespace( 'ZAQO_UI5_SRV' ).

    _add_entity( iv_type      = 'Setting'
                 iv_set       = mc_set-settings
                 iv_structure = 'ZCL_AQO_UI5_OPTION=>TS_SETTINGS'
                 iv_keys      = `ID` ).

    _add_entity( iv_type      = 'Option'
                 iv_set       = mc_set-options
                 iv_structure = 'ZCL_AQO_UI5_OPTION=>TS_OPTION'
                 iv_keys      = `PACKAGE_ID OPTION_ID` ).

    _add_entity( iv_type      = 'Field'
                 iv_set       = mc_set-fields
                 iv_structure = 'ZCL_AQO_UI5_OPTION=>TS_FIELD'
                 iv_keys      = `PACKAGE_ID OPTION_ID NAME` ).

    _add_entity( iv_type      = 'HistoryItem'
                 iv_set       = mc_set-history
                 iv_structure = 'ZCL_AQO_UI5_OPTION=>TS_HISTORY'
                 iv_keys      = `PACKAGE_ID OPTION_ID NAME POSITION` ).

    _add_entity( iv_type      = 'ValueHelp'
                 iv_set       = mc_set-value_helps
                 iv_structure = 'ZCL_AQO_UI5_MPC=>TS_VALUE_HELP'
                 iv_keys      = `PACKAGE_ID OPTION_ID PATH HELP_ID` ).

    _add_entity( iv_type      = 'ValueHelpRow'
                 iv_set       = mc_set-value_help_rows
                 iv_structure = 'ZCL_AQO_UI5_MPC=>TS_VALUE_HELP_ROW'
                 iv_keys      = `PACKAGE_ID OPTION_ID PATH HELP_ID POSITION` ).

    _add_entity( iv_type      = 'TransportTask'
                 iv_set       = mc_set-transport_tasks
                 iv_structure = 'ZCL_AQO_UI5_OPTION=>TS_TASK'
                 iv_keys      = `PACKAGE_ID OPTION_ID TASK` ).

    _add_entity( iv_type      = 'OptionChange'
                 iv_set       = mc_set-option_changes
                 iv_structure = 'ZCL_AQO_UI5_MPC=>TS_OPTION_CHANGE'
                 iv_keys      = `PACKAGE_ID OPTION_ID`
                 iv_creatable = abap_true ).

    _add_entity( iv_type      = 'OptionDeletion'
                 iv_set       = mc_set-option_deletions
                 iv_structure = 'ZCL_AQO_UI5_MPC=>TS_OPTION_DELETION'
                 iv_keys      = `PACKAGE_ID OPTION_ID`
                 iv_creatable = abap_true ).

    _add_entity( iv_type      = 'Transport'
                 iv_set       = mc_set-transports
                 iv_structure = 'ZCL_AQO_UI5_OPTION=>TS_TRANSPORT'
                 iv_keys      = `PACKAGE_ID OPTION_ID POSITION` ).

    _add_entity( iv_type      = 'Usage'
                 iv_set       = mc_set-usages
                 iv_structure = 'ZCL_AQO_UI5_CODE=>TS_USAGE'
                 iv_keys      = `PACKAGE_ID OPTION_ID POSITION` ).

    _add_entity( iv_type      = 'Destination'
                 iv_set       = mc_set-destinations
                 iv_structure = 'ZCL_AQO_UI5_REMOTE=>TS_DESTINATION'
                 iv_keys      = `DESTINATION` ).

    _add_entity( iv_type      = 'RemoteField'
                 iv_set       = mc_set-remote_fields
                 iv_structure = 'ZCL_AQO_UI5_REMOTE=>TS_FIELD'
                 iv_keys      = `PACKAGE_ID OPTION_ID DESTINATION NAME` ).
  ENDMETHOD.


  METHOD _add_entity.
    DATA(lo_struc) = CAST cl_abap_structdescr( cl_abap_typedescr=>describe_by_name( iv_structure ) ).
    SPLIT iv_keys AT ` ` INTO TABLE DATA(lt_key).

    DATA(lo_type) = model->create_entity_type( iv_entity_type_name = CONV #( iv_type )
                                               iv_def_entity_set   = abap_false ).
    LOOP AT lo_struc->components ASSIGNING FIELD-SYMBOL(<ls_comp>).
      DATA(lo_property) = lo_type->create_property(
        iv_property_name  = CONV #( get_property_name( <ls_comp>-name ) )
        iv_abap_fieldname = CONV #( <ls_comp>-name ) ).

      CASE <ls_comp>-type_kind.
        WHEN cl_abap_typedescr=>typekind_int.
          lo_property->set_type_edm_int32( ).
        WHEN cl_abap_typedescr=>typekind_char. " Only ABAP_BOOL
          lo_property->set_type_edm_boolean( ).
        WHEN OTHERS.
          lo_property->set_type_edm_string( ).
      ENDCASE.

      IF line_exists( lt_key[ table_line = <ls_comp>-name ] ).
        lo_property->set_is_key( ).
      ELSE.
        lo_property->set_nullable( abap_true ).
      ENDIF.
      lo_property->set_creatable( iv_creatable ).
      lo_property->set_filterable( abap_true ).
    ENDLOOP.
    lo_type->bind_structure( CONV #( iv_structure ) ).

    DATA(lo_set) = lo_type->create_entity_set( CONV #( iv_set ) ).
    lo_set->set_creatable( iv_creatable ).
    lo_set->set_updatable( abap_false ).
    lo_set->set_deletable( abap_false ).
  ENDMETHOD.


  METHOD get_last_modified.
    " Change it together with the model
    rv_last_modified = '20261204130000'.
    DATA(lv_base) = super->get_last_modified( ).
    IF lv_base > rv_last_modified.
      rv_last_modified = lv_base.
    ENDIF.
  ENDMETHOD.


  METHOD get_property_name.
    SPLIT to_lower( iv_field ) AT '_' INTO TABLE DATA(lt_word).
    LOOP AT lt_word INTO DATA(lv_word).
      rv_name = |{ rv_name }{ to_upper( substring( val = lv_word len = 1 ) ) }{ substring( val = lv_word off = 1 ) }|.
    ENDLOOP.
  ENDMETHOD.
ENDCLASS.
