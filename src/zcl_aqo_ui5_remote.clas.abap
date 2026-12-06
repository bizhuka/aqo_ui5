"! The same option in another system (RFC, the same way as "Compare with system" in SAP GUI)
CLASS zcl_aqo_ui5_remote DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    TYPES:
      BEGIN OF ts_destination,
        destination TYPE string,
        text        TYPE string,
      END OF ts_destination,
      tt_destination TYPE STANDARD TABLE OF ts_destination WITH EMPTY KEY,

      BEGIN OF ts_field,
        package_id  TYPE string,
        option_id   TYPE string,
        destination TYPE string,
        name        TYPE string,
        position    TYPE i,
        label       TYPE string,
        system      TYPE string,    " <SID>/<client>
        in_local    TYPE abap_bool,
        in_remote   TYPE abap_bool,
        same_type   TYPE abap_bool, " The same declaration
        changed     TYPE string,
        changed_by  TYPE string,
        error       TYPE string,
        meta_json   TYPE string,
        value_json  TYPE string,
      END OF ts_field,
      tt_field TYPE STANDARD TABLE OF ts_field WITH EMPTY KEY,

      "! Result of ZFM_AQO_READ_OPTION
      BEGIN OF ts_option,
        system TYPE string,
        fields TYPE xstring,
      END OF ts_option.

    "! Connection type 3: ABAP systems
    CLASS-METHODS get_destinations
      RETURNING VALUE(rt_destination) TYPE tt_destination.

    CLASS-METHODS read
      IMPORTING iv_destination   TYPE csequence
                is_db_key        TYPE zcl_aqo_helper=>ts_db_key
      RETURNING VALUE(rs_option) TYPE ts_option
      RAISING   zcx_aqo_ui5.

    "! All fields of both systems. Remote values are converted to the local declaration
    CLASS-METHODS compare
      IMPORTING is_option       TYPE ts_option
                iv_destination  TYPE csequence OPTIONAL
                is_db_key       TYPE zcl_aqo_helper=>ts_db_key
                it_local        TYPE zcl_aqo_helper=>tt_field_value
      RETURNING VALUE(rt_field) TYPE tt_field
      RAISING   zcx_aqo_ui5.

  PRIVATE SECTION.
    CONSTANTS mc_abap_system TYPE rfcdes-rfctype VALUE '3'.

    CLASS-METHODS _check_destination
      IMPORTING iv_destination TYPE rfcdest
      RAISING   zcx_aqo_ui5.
    CLASS-METHODS _get_field
      IMPORTING is_local        TYPE zcl_aqo_helper=>ts_field_value
                is_remote       TYPE zcl_aqo_helper=>ts_field_value
      RETURNING VALUE(rs_field) TYPE ts_field.
ENDCLASS.



CLASS zcl_aqo_ui5_remote IMPLEMENTATION.

  METHOD get_destinations.
    SELECT d~rfcdest AS destination, t~rfcdoc1 AS text
      FROM rfcdes AS d
      LEFT OUTER JOIN rfcdoc AS t ON t~rfcdest = d~rfcdest
                                 AND t~rfclang = @sy-langu
      WHERE d~rfctype = @mc_abap_system
      ORDER BY d~rfcdest
      INTO CORRESPONDING FIELDS OF TABLE @rt_destination.
  ENDMETHOD.


  METHOD _check_destination.
    " Also no special names like BACK or a host name
    SELECT SINGLE rfctype
      FROM rfcdes
      WHERE rfcdest = @iv_destination
      INTO @DATA(lv_type).
    IF sy-subrc <> 0 OR lv_type <> mc_abap_system.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text   = |{ 'Unknown RFC destination'(urd) } { iv_destination }|
          iv_status = zcx_aqo_ui5=>mc_status-not_found.
    ENDIF.
  ENDMETHOD.


  METHOD read.
    DATA lv_dest    TYPE rfcdest.
    DATA lv_sysid   TYPE sysysid.
    DATA lv_mandt   TYPE symandt.
    DATA lv_message TYPE c LENGTH 255.

    lv_dest = iv_destination.
    _check_destination( lv_dest ).

    CALL FUNCTION 'ZFM_AQO_READ_OPTION'
      DESTINATION lv_dest
      EXPORTING
        iv_package_id         = is_db_key-package_id
        iv_option_id          = is_db_key-option_id
      IMPORTING
        ev_fields             = rs_option-fields
        ev_sysid              = lv_sysid
        ev_mandt              = lv_mandt
      EXCEPTIONS
        not_found             = 1
        no_authority          = 2
        system_failure        = 3 MESSAGE lv_message
        communication_failure = 4 MESSAGE lv_message
        OTHERS                = 5.
    DATA(lv_subrc) = sy-subrc.
    IF lv_subrc <> 0.
      RAISE EXCEPTION TYPE zcx_aqo_ui5
        EXPORTING
          iv_text = SWITCH string( lv_subrc
                      WHEN 1      THEN |{ 'Option is not found in the remote system'(onr) } { lv_dest }|
                      WHEN 2      THEN |{ 'No authorization to read the option in the remote system'(nar) } { lv_dest }|
                      WHEN 3 OR 4 THEN |{ lv_dest }: { lv_message }|
                      ELSE             |{ 'Error in the remote system'(ers) } { lv_dest }| ).
    ENDIF.

    rs_option-system = |{ lv_sysid }/{ lv_mandt }|.
  ENDMETHOD.


  METHOD compare.
    DATA lt_remote TYPE zcl_aqo_helper=>tt_field_value.
    IF is_option-fields IS NOT INITIAL.
      TRY.
          CALL TRANSFORMATION id SOURCE XML is_option-fields
                                 RESULT field_opt = lt_remote.
        CATCH cx_transformation_error INTO DATA(lo_error).
          RAISE EXCEPTION TYPE zcx_aqo_ui5 EXPORTING previous = lo_error.
      ENDTRY.
    ENDIF.

    LOOP AT it_local ASSIGNING FIELD-SYMBOL(<ls_local>).
      DATA(ls_remote) = VALUE zcl_aqo_helper=>ts_field_value( ).
      READ TABLE lt_remote INTO ls_remote WITH TABLE KEY name = <ls_local>-name.
      APPEND _get_field( is_local  = <ls_local>
                         is_remote = ls_remote ) TO rt_field.
    ENDLOOP.

    LOOP AT lt_remote ASSIGNING FIELD-SYMBOL(<ls_remote>).
      CHECK NOT line_exists( it_local[ name = <ls_remote>-name ] ).
      APPEND _get_field( is_local  = VALUE #( )
                         is_remote = <ls_remote> ) TO rt_field.
    ENDLOOP.

    LOOP AT rt_field ASSIGNING FIELD-SYMBOL(<ls_field>).
      <ls_field>-position    = sy-tabix.
      <ls_field>-package_id  = is_db_key-package_id.
      <ls_field>-option_id   = is_db_key-option_id.
      <ls_field>-destination = iv_destination.
      <ls_field>-system      = is_option-system.
    ENDLOOP.
  ENDMETHOD.


  METHOD _get_field.
    " Local declaration has priority
    DATA(ls_desc) = COND #( WHEN is_local-name IS NOT INITIAL THEN is_local-field_desc ELSE is_remote-field_desc ).

    rs_field = VALUE #( name      = ls_desc-name
                        label     = COND #( WHEN ls_desc-label IS NOT INITIAL THEN ls_desc-label ELSE ls_desc-name )
                        in_local  = xsdbool( is_local-name IS NOT INITIAL )
                        in_remote = xsdbool( is_remote-name IS NOT INITIAL )
                        same_type = xsdbool( is_local-ui_type   = is_remote-ui_type
                                         AND is_local-sys_type  = is_remote-sys_type
                                         AND is_local-length    = is_remote-length
                                         AND is_local-decimals  = is_remote-decimals
                                         AND is_local-sub_fdesc = is_remote-sub_fdesc ) ).
    DATA(lv_count) = lines( is_remote-value ).
    DATA(ls_last) = VALUE zcl_aqo_helper=>ts_history_value( ).
    IF lv_count > 0.
      ls_last = is_remote-value[ lv_count ].
      rs_field-changed    = |{ ls_last-changed DATE = ISO }|.
      rs_field-changed_by = ls_last-login.
    ENDIF.

    TRY.
        DATA(lo_value) = NEW zcl_aqo_ui5_value( ls_desc ).
        rs_field-label      = lo_value->get_meta( )-label.
        rs_field-meta_json  = lo_value->get_meta_json( ).
        rs_field-value_json = lo_value->to_wire( lo_value->read_stored( ls_last-h_value ) ).
      CATCH zcx_aqo_ui5 INTO DATA(lo_error).
        rs_field-error = lo_error->get_text( ).
    ENDTRY.
  ENDMETHOD.
ENDCLASS.
