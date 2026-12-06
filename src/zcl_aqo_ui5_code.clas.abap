"! Places in ABAP code where an option is used + links for ADT (Eclipse)
CLASS zcl_aqo_ui5_code DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    TYPES:
      BEGIN OF ts_usage,
        package_id TYPE string,
        option_id  TYPE string,
        position   TYPE i,
        found      TYPE abap_bool, " abap_false = another option or it is not clear which one
        program    TYPE string,
        include    TYPE string,
        line       TYPE i,
        method     TYPE string,
        changed    TYPE string,
        changed_by TYPE string,
        adt_url    TYPE string,
      END OF ts_usage,
      tt_usage TYPE STANDARD TABLE OF ts_usage WITH EMPTY KEY.

    "! @parameter iv_program | Main program (could be initial)
    "! @parameter rv_url | adt://<SID>/sap/bc/adt/..., initial = no such code in this system
    CLASS-METHODS get_adt_url
      IMPORTING iv_program    TYPE csequence OPTIONAL
                iv_include    TYPE csequence
                iv_line       TYPE i DEFAULT 1
      RETURNING VALUE(rv_url) TYPE string.

    "! @parameter iv_request | Request or task
    CLASS-METHODS get_request_url
      IMPORTING iv_request    TYPE csequence
      RETURNING VALUE(rv_url) TYPE string.

    "! The same search as in SAP GUI (tab "Usage in code")
    CLASS-METHODS get_usages
      IMPORTING is_db_key       TYPE zcl_aqo_helper=>ts_db_key
      RETURNING VALUE(rt_usage) TYPE tt_usage.

  PRIVATE SECTION.
    CLASS-METHODS _get_class
      IMPORTING iv_include      TYPE csequence
      RETURNING VALUE(rv_class) TYPE string.
ENDCLASS.



CLASS zcl_aqo_ui5_code IMPLEMENTATION.

  METHOD get_adt_url.
    " Options could be transported without programs
    DATA(lv_include) = CONV progname( iv_include ).
    SELECT SINGLE @abap_true
      FROM trdir
      WHERE name = @lv_include
      INTO @DATA(lv_exists).
    CHECK lv_exists = abap_true.

    DATA(lv_class)   = _get_class( lv_include ).
    DATA(lv_program) = COND progname( WHEN lv_class IS NOT INITIAL
                                      THEN cl_oo_classname_service=>get_classpool_name( CONV #( lv_class ) )
                                      ELSE iv_program ).
    IF lv_program IS INITIAL.
      lv_program = lv_include.
    ENDIF.

    TRY.
        DATA(lo_ref) = cl_adt_tools_core_factory=>get_instance( )->get_uri_mapper( )->map_include_to_objref(
          program     = lv_program
          include     = lv_include
          line        = nmax( val1 = 1
                              val2 = iv_line )
          line_offset = 0 ).
        IF lo_ref IS BOUND.
          rv_url = |adt://{ sy-sysid }{ lo_ref->ref_data-uri }|.
        ENDIF.
      CATCH cx_root ##CATCH_ALL ##NO_HANDLER. " Just no link
    ENDTRY.
  ENDMETHOD.


  METHOD get_request_url.
    rv_url = |adt://{ sy-sysid }/sap/bc/adt/cts/transportrequests/{ iv_request }|.
  ENDMETHOD.


  METHOD get_usages.
    LOOP AT zcl_aqo_helper=>get_usage( is_db_key ) ASSIGNING FIELD-SYMBOL(<ls_usage>) WHERE line > 0.
      DATA(lv_class) = _get_class( <ls_usage>-include ).
      " Parts of AQO itself
      CHECK lv_class <> 'ZCL_AQO_OPTION' AND <ls_usage>-include NP 'ZAQO_EDITOR3*'.

      APPEND VALUE #( package_id = is_db_key-package_id
                      option_id  = is_db_key-option_id
                      position   = lines( rt_usage ) + 1
                      found      = <ls_usage>-found
                      program    = COND #( WHEN lv_class IS NOT INITIAL THEN lv_class ELSE <ls_usage>-include )
                      include    = <ls_usage>-include
                      line       = <ls_usage>-line
                      method     = <ls_usage>-meth
                      changed    = COND #( WHEN <ls_usage>-udate IS NOT INITIAL THEN |{ <ls_usage>-udate DATE = ISO }| )
                      changed_by = <ls_usage>-uname
                      adt_url    = get_adt_url( iv_include = <ls_usage>-include
                                                iv_line    = <ls_usage>-line ) ) TO rt_usage.
    ENDLOOP.
  ENDMETHOD.


  METHOD _get_class.
    " ZCL_AQO_TESTER================CM001
    CHECK strlen( iv_include ) > 30 AND iv_include+30(1) = 'C'.
    rv_class = condense( translate( val  = iv_include(30)
                                    from = `=`
                                    to   = ` ` ) ).
  ENDMETHOD.
ENDCLASS.
