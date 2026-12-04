*"* use this source file for the definition and implementation of
*"* local helper classes, interface definitions and type
*"* declarations

CLASS lcl_node IMPLEMENTATION.
  METHOD constructor.
    ms_desc = is_desc.
    mo_type = io_type.

    IF mo_type IS NOT BOUND.
      TRY.
          mo_type = zcl_eui_type=>create_type_descr( is_field_desc = is_desc ).
        CATCH zcx_eui_exception INTO DATA(lo_error).
          RAISE EXCEPTION TYPE zcx_aqo_ui5 EXPORTING previous = lo_error.
      ENDTRY.
    ENDIF.

    CASE mo_type->kind.
      WHEN cl_abap_typedescr=>kind_elem.
        _init_elem( ).
      WHEN cl_abap_typedescr=>kind_table.
        _init_table( ).
      WHEN OTHERS.
        _raise_not_supported( ).
    ENDCASE.
  ENDMETHOD.


  METHOD _raise_not_supported.
    RAISE EXCEPTION TYPE zcx_aqo_ui5
      EXPORTING
        iv_text = |{ 'The type is not supported on the web'(tns) } { ms_desc-name }|.
  ENDMETHOD.


  METHOD _init_elem.
    mv_kind = mc_kind-elem.
    mo_elem = CAST #( mo_type ).

    CASE mo_elem->type_kind.
      WHEN cl_abap_typedescr=>typekind_xstring OR cl_abap_typedescr=>typekind_hex
        OR cl_abap_typedescr=>typekind_utclong.
        _raise_not_supported( ).
    ENDCASE.

    IF mo_elem->is_ddic_type( ) = abap_true.
      mo_elem->get_ddic_field( EXPORTING  p_langu    = sy-langu
                               RECEIVING  p_flddescr = ms_dfies
                               EXCEPTIONS OTHERS     = 1 ).
      IF sy-subrc <> 0.
        CLEAR ms_dfies.
      ENDIF.
      IF ms_dfies-valexi = abap_true.
        mo_elem->get_ddic_fixed_values( EXPORTING  p_langu        = sy-langu
                                        RECEIVING  p_fixed_values = mt_fixed
                                        EXCEPTIONS OTHERS         = 1 ).
        IF sy-subrc <> 0.
          CLEAR mt_fixed.
        ENDIF.
      ENDIF.
    ENDIF.

    ms_desc-ui_type = _get_ui_type( ).
    IF ( ms_desc-label IS INITIAL OR ms_desc-label = ms_desc-name ) AND ms_dfies-fieldtext IS NOT INITIAL.
      ms_desc-label = ms_dfies-fieldtext.
    ENDIF.
    IF ms_desc-label IS INITIAL.
      ms_desc-label = ms_desc-name.
    ENDIF.
  ENDMETHOD.


  METHOD _init_table.
    DATA lo_line TYPE REF TO cl_abap_structdescr.
    TRY.
        lo_line = CAST #( CAST cl_abap_tabledescr( mo_type )->get_table_line_type( ) ).
      CATCH cx_sy_move_cast_error.
        _raise_not_supported( ).
    ENDTRY.

    " Declarations of columns
    DATA lt_sub TYPE zcl_eui_type=>tt_field_desc.
    IF ms_desc-sub_fdesc IS NOT INITIAL.
      lt_sub = zcl_eui_type=>get_sub_field_desc( ms_desc ).
    ENDIF.

    mv_kind = mc_kind-table.
    IF lines( lo_line->components ) = 4
       AND line_exists( lo_line->components[ name = 'SIGN' ] )
       AND line_exists( lo_line->components[ name = 'OPTION' ] )
       AND line_exists( lo_line->components[ name = 'LOW' ] )
       AND line_exists( lo_line->components[ name = 'HIGH' ] ).
      mv_kind = mc_kind-range.
    ENDIF.

    LOOP AT lo_line->components ASSIGNING FIELD-SYMBOL(<ls_comp>).
      DATA(lo_comp) = lo_line->get_component_type( <ls_comp>-name ).
      DATA(ls_sub) = VALUE zcl_eui_type=>ts_field_desc( ).
      READ TABLE lt_sub INTO ls_sub WITH TABLE KEY name = <ls_comp>-name.
      ls_sub-name = <ls_comp>-name.
      IF mv_kind = mc_kind-range AND ( <ls_comp>-name = 'LOW' OR <ls_comp>-name = 'HIGH' ).
        ls_sub-rollname = ms_desc-rollname.
      ENDIF.
      APPEND NEW lcl_node( is_desc = ls_sub
                           io_type = lo_comp ) TO mt_child.
    ENDLOOP.

    ms_desc-ui_type = COND #( WHEN mv_kind = mc_kind-range THEN zcl_eui_type=>mc_ui_type-range
                                                           ELSE zcl_eui_type=>mc_ui_type-table ).
    IF ms_desc-label IS INITIAL.
      ms_desc-label = ms_desc-name.
    ENDIF.
  ENDMETHOD.


  METHOD _get_ui_type.
    CASE mo_elem->type_kind.
      WHEN cl_abap_typedescr=>typekind_string.
        rv_ui_type = zcl_eui_type=>mc_ui_type-string.
      WHEN cl_abap_typedescr=>typekind_date.
        rv_ui_type = zcl_eui_type=>mc_ui_type-date.
      WHEN cl_abap_typedescr=>typekind_time.
        rv_ui_type = zcl_eui_type=>mc_ui_type-time.
      WHEN cl_abap_typedescr=>typekind_num.
        rv_ui_type = zcl_eui_type=>mc_ui_type-numc.
      WHEN cl_abap_typedescr=>typekind_char.
        rv_ui_type = SWITCH #( ms_dfies-domname
                       WHEN 'XSDBOOLEAN' OR 'OS_BOOLEAN' THEN zcl_eui_type=>mc_ui_type-boolean
                                                         ELSE zcl_eui_type=>mc_ui_type-char ).
      WHEN OTHERS.
        rv_ui_type = zcl_eui_type=>mc_ui_type-numeric.
    ENDCASE.
  ENDMETHOD.


  METHOD find_child.
    LOOP AT mt_child INTO DATA(lo_child).
      CHECK lo_child->ms_desc-name = iv_name.
      ro_node = lo_child.
      RETURN.
    ENDLOOP.
  ENDMETHOD.


  METHOD get_twin_type.
    IF mo_twin_type IS NOT BOUND.
      IF mv_kind <> mc_kind-elem.
        DATA(lt_comp) = VALUE cl_abap_structdescr=>component_table(
          FOR lo_child IN mt_child ( name = lo_child->ms_desc-name
                                     type = lo_child->get_twin_type( ) ) ).
        mo_twin_type = cl_abap_tabledescr=>get(
          p_line_type = cl_abap_structdescr=>get( lt_comp )
          p_key_kind  = cl_abap_tabledescr=>keydefkind_empty ).
      ELSEIF ms_desc-ui_type = zcl_eui_type=>mc_ui_type-boolean.
        mo_twin_type = CAST #( cl_abap_typedescr=>describe_by_name( 'XSDBOOLEAN' ) ).
      ELSE.
        mo_twin_type = cl_abap_elemdescr=>get_string( ).
      ENDIF.
    ENDIF.
    ro_type = mo_twin_type.
  ENDMETHOD.


  METHOD get_std_type.
    IF mv_kind = mc_kind-elem.
      " XSDBOOLEAN cannot read "X", OS_BOOLEAN cannot read true -> see ZCL_AQO_UI5_VALUE=>_NORMALIZE_BOOLEANS
      ro_type = COND #(
        WHEN mo_type->type_kind = cl_abap_typedescr=>typekind_char AND mo_type->length = cl_abap_char_utilities=>charsize
        THEN cl_abap_elemdescr=>get_c( 1 )
        ELSE mo_type ).
      RETURN.
    ENDIF.

    DATA(lt_comp) = VALUE cl_abap_structdescr=>component_table(
      FOR lo_child IN mt_child ( name = lo_child->ms_desc-name
                                 type = lo_child->get_std_type( ) ) ).
    ro_type = cl_abap_tabledescr=>get(
      p_line_type = cl_abap_structdescr=>get( lt_comp )
      p_key_kind  = cl_abap_tabledescr=>keydefkind_empty ).
  ENDMETHOD.


  METHOD copy_std.
    FIELD-SYMBOLS <lv_std>  TYPE any.
    FIELD-SYMBOLS <lv_data> TYPE any.
    FIELD-SYMBOLS <ls_row>  TYPE any.
    FIELD-SYMBOLS <lt_std>  TYPE STANDARD TABLE.
    FIELD-SYMBOLS <lt_data> TYPE ANY TABLE.

    rv_ok = abap_true.
    IF mv_kind = mc_kind-elem.
      ASSIGN ir_std->*  TO <lv_std>.
      ASSIGN ir_data->* TO <lv_data>.
      <lv_data> = <lv_std>.
      RETURN.
    ENDIF.

    ASSIGN ir_std->*  TO <lt_std>.
    ASSIGN ir_data->* TO <lt_data>.
    DATA lr_row TYPE REF TO data.
    CREATE DATA lr_row LIKE LINE OF <lt_data>.
    ASSIGN lr_row->* TO <ls_row>.

    DATA lr_rows TYPE REF TO data.
    FIELD-SYMBOLS <lt_rows> TYPE STANDARD TABLE.
    CREATE DATA lr_rows LIKE STANDARD TABLE OF <ls_row>.
    ASSIGN lr_rows->* TO <lt_rows>.

    LOOP AT <lt_std> ASSIGNING FIELD-SYMBOL(<ls_std>).
      CLEAR <ls_row>.
      LOOP AT mt_child INTO DATA(lo_child).
        ASSIGN COMPONENT lo_child->ms_desc-name OF STRUCTURE <ls_std> TO <lv_std>.
        ASSIGN COMPONENT lo_child->ms_desc-name OF STRUCTURE <ls_row> TO <lv_data>.
        IF lo_child->copy_std( ir_std  = REF #( <lv_std> )
                               ir_data = REF #( <lv_data> ) ) = abap_false.
          rv_ok = abap_false.
          RETURN.
        ENDIF.
      ENDLOOP.

      APPEND <ls_row> TO <lt_rows>.
    ENDLOOP.

    insert_rows( EXPORTING it_row    = <lt_rows>
                 IMPORTING ev_failed = DATA(lv_failed)
                 CHANGING  ct_data   = <lt_data> ).
    rv_ok = xsdbool( lv_failed = 0 ).
  ENDMETHOD.


  METHOD insert_rows.
    CLEAR ev_failed.
    DATA(lo_table) = CAST cl_abap_tabledescr( cl_abap_typedescr=>describe_by_data( ct_data ) ).

    " INSERT puts a row of a sorted table BEFORE rows with the same key.
    " -> insert from the end, otherwise the order of the rows would be changed
    IF lo_table->table_kind = cl_abap_tabledescr=>tablekind_sorted AND lo_table->has_unique_key = abap_false.
      DATA(lv_index) = lines( it_row ).
      WHILE lv_index > 0.
        READ TABLE it_row ASSIGNING FIELD-SYMBOL(<ls_row>) INDEX lv_index.
        INSERT <ls_row> INTO TABLE ct_data.
        lv_index = lv_index - 1.
      ENDWHILE.
      RETURN.
    ENDIF.

    LOOP AT it_row ASSIGNING <ls_row>.
      DATA(lv_tabix) = sy-tabix.
      INSERT <ls_row> INTO TABLE ct_data.
      IF sy-subrc <> 0.
        ev_failed = lv_tabix.
        RETURN.
      ENDIF.
    ENDLOOP.
  ENDMETHOD.


  METHOD to_twin.
    FIELD-SYMBOLS <lv_data> TYPE any.
    FIELD-SYMBOLS <lv_twin> TYPE any.
    FIELD-SYMBOLS <lt_data> TYPE ANY TABLE.
    FIELD-SYMBOLS <lt_twin> TYPE STANDARD TABLE.

    IF mv_kind = mc_kind-elem.
      ASSIGN ir_data->* TO <lv_data>.
      ASSIGN ir_twin->* TO <lv_twin>.
      <lv_twin> = _to_text( <lv_data> ).
      RETURN.
    ENDIF.

    ASSIGN ir_data->* TO <lt_data>.
    ASSIGN ir_twin->* TO <lt_twin>.
    LOOP AT <lt_data> ASSIGNING FIELD-SYMBOL(<ls_data>).
      APPEND INITIAL LINE TO <lt_twin> ASSIGNING FIELD-SYMBOL(<ls_twin>).
      LOOP AT mt_child INTO DATA(lo_child).
        ASSIGN COMPONENT lo_child->ms_desc-name OF STRUCTURE <ls_data> TO <lv_data>.
        ASSIGN COMPONENT lo_child->ms_desc-name OF STRUCTURE <ls_twin> TO <lv_twin>.
        lo_child->to_twin( ir_data = REF #( <lv_data> )
                           ir_twin = REF #( <lv_twin> ) ).
      ENDLOOP.
    ENDLOOP.
  ENDMETHOD.


  METHOD _to_text.
    CASE ms_desc-ui_type.
      WHEN zcl_eui_type=>mc_ui_type-boolean.
        rv_text = xsdbool( iv_value = abap_true ).

      WHEN zcl_eui_type=>mc_ui_type-date.
        rv_text = iv_value.
        IF rv_text CO '0123456789' AND rv_text <> '00000000'.
          rv_text = |{ rv_text(4) }-{ rv_text+4(2) }-{ rv_text+6(2) }|.
        ELSE.
          CLEAR rv_text.
        ENDIF.

      WHEN zcl_eui_type=>mc_ui_type-time.
        rv_text = iv_value.
        IF strlen( rv_text ) = 6 AND rv_text CO '0123456789'.
          rv_text = |{ rv_text(2) }:{ rv_text+2(2) }:{ rv_text+4(2) }|.
        ELSE.
          CLEAR rv_text.
        ENDIF.

      WHEN zcl_eui_type=>mc_ui_type-numeric.
        " Decimal point, minus sign on the left
        DATA(lv_number) = CONV decfloat34( iv_value ).
        rv_text = |{ lv_number STYLE = SCALE_PRESERVING }|.

      WHEN OTHERS.
        rv_text = iv_value.
        IF ms_dfies-convexit IS NOT INITIAL AND iv_value IS NOT INITIAL.
          rv_text = _convexit_output( iv_value ).
        ENDIF.
    ENDCASE.

    _remember( iv_value = iv_value
               iv_text  = rv_text ).
  ENDMETHOD.


  METHOD _convexit_output.
    DATA lv_char TYPE c LENGTH 1000.
    DATA lv_func TYPE funcname.

    rv_text = iv_value.
    lv_func = |CONVERSION_EXIT_{ ms_dfies-convexit }_OUTPUT|.
    TRY.
        CALL FUNCTION lv_func
          EXPORTING
            input         = iv_value
          IMPORTING
            output        = lv_char
          EXCEPTIONS
            error_message = 1
            OTHERS        = 2.
        IF sy-subrc = 0.
          " Some exits justify to the right
          rv_text = shift_left( CONV string( lv_char ) ).
        ENDIF.
      CATCH cx_root ##CATCH_ALL ##NO_HANDLER.
    ENDTRY.
  ENDMETHOD.


  METHOD _remember.
    FIELD-SYMBOLS <lv_value> TYPE any.

    READ TABLE mt_known ASSIGNING FIELD-SYMBOL(<ls_known>) WITH TABLE KEY text = iv_text.
    IF sy-subrc <> 0.
      DATA(ls_known) = VALUE ts_known( text = iv_text ).
      CREATE DATA ls_known-value LIKE iv_value.
      ASSIGN ls_known-value->* TO <lv_value>.
      <lv_value> = iv_value.
      INSERT ls_known INTO TABLE mt_known.
    ELSE.
      ASSIGN <ls_known>-value->* TO <lv_value>.
      IF <lv_value> <> iv_value.
        <ls_known>-ambiguous = abap_true.
      ENDIF.
    ENDIF.
  ENDMETHOD.


  METHOD from_twin.
    FIELD-SYMBOLS <lv_twin> TYPE any.
    FIELD-SYMBOLS <lv_data> TYPE any.
    FIELD-SYMBOLS <ls_row>  TYPE any.
    FIELD-SYMBOLS <lt_twin> TYPE STANDARD TABLE.
    FIELD-SYMBOLS <lt_data> TYPE ANY TABLE.

    IF mv_kind = mc_kind-elem.
      ASSIGN ir_twin->* TO <lv_twin>.
      ASSIGN ir_data->* TO <lv_data>.
      _parse( EXPORTING iv_text    = CONV #( <lv_twin> )
                        iv_path    = iv_path
              IMPORTING ev_value   = <lv_data>
              CHANGING  ct_message = ct_message ).
      RETURN.
    ENDIF.

    ASSIGN ir_twin->* TO <lt_twin>.
    ASSIGN ir_data->* TO <lt_data>.

    DATA lr_row TYPE REF TO data.
    CREATE DATA lr_row LIKE LINE OF <lt_data>.
    ASSIGN lr_row->* TO <ls_row>.

    DATA lr_rows TYPE REF TO data.
    FIELD-SYMBOLS <lt_rows> TYPE STANDARD TABLE.
    CREATE DATA lr_rows LIKE STANDARD TABLE OF <ls_row>.
    ASSIGN lr_rows->* TO <lt_rows>.

    LOOP AT <lt_twin> ASSIGNING FIELD-SYMBOL(<ls_twin>).
      DATA(lv_row_path) = |{ iv_path }[{ sy-tabix }]|.
      CLEAR <ls_row>.

      IF mv_kind = mc_kind-range.
        _range_from_twin( EXPORTING is_twin    = <ls_twin>
                                    iv_path    = lv_row_path
                          IMPORTING es_row     = <ls_row>
                          CHANGING  ct_message = ct_message ).
      ELSE.
        LOOP AT mt_child INTO DATA(lo_child).
          ASSIGN COMPONENT lo_child->ms_desc-name OF STRUCTURE <ls_twin> TO <lv_twin>.
          ASSIGN COMPONENT lo_child->ms_desc-name OF STRUCTURE <ls_row>  TO <lv_data>.
          lo_child->from_twin( EXPORTING ir_twin    = REF #( <lv_twin> )
                                         ir_data    = REF #( <lv_data> )
                                         iv_path    = |{ lv_row_path }/{ lo_child->ms_desc-name }|
                               CHANGING  ct_message = ct_message ).
        ENDLOOP.
      ENDIF.

      APPEND <ls_row> TO <lt_rows>.
    ENDLOOP.

    insert_rows( EXPORTING it_row    = <lt_rows>
                 IMPORTING ev_failed = DATA(lv_failed)
                 CHANGING  ct_data   = <lt_data> ).
    IF lv_failed > 0.
      lv_row_path = |{ iv_path }[{ lv_failed }]|.
      APPEND VALUE #( path = lv_row_path
                      text = |{ lv_row_path }: { 'Duplicate key'(dup) }| ) TO ct_message.
    ENDIF.
  ENDMETHOD.


  METHOD _range_from_twin.
    ASSIGN COMPONENT:
      'SIGN'   OF STRUCTURE is_twin TO FIELD-SYMBOL(<lv_sign>),
      'OPTION' OF STRUCTURE is_twin TO FIELD-SYMBOL(<lv_option>),
      'LOW'    OF STRUCTURE is_twin TO FIELD-SYMBOL(<lv_low>),
      'HIGH'   OF STRUCTURE is_twin TO FIELD-SYMBOL(<lv_high>),
      'SIGN'   OF STRUCTURE es_row  TO FIELD-SYMBOL(<lv_row_sign>),
      'OPTION' OF STRUCTURE es_row  TO FIELD-SYMBOL(<lv_row_option>),
      'LOW'    OF STRUCTURE es_row  TO FIELD-SYMBOL(<lv_row_low>),
      'HIGH'   OF STRUCTURE es_row  TO FIELD-SYMBOL(<lv_row_high>).

    <lv_row_sign>   = <lv_sign>.
    <lv_row_option> = <lv_option>.

    IF <lv_sign> <> 'I' AND <lv_sign> <> 'E'.
      APPEND VALUE #( path = |{ iv_path }/SIGN|
                      text = |{ 'Wrong sign'(wsg) } '{ <lv_sign> }'| ) TO ct_message.
    ENDIF.

    DATA(lv_interval) = xsdbool( <lv_option> = 'BT' OR <lv_option> = 'NB' ).
    DATA(lv_pattern)  = xsdbool( <lv_option> = 'CP' OR <lv_option> = 'NP' ).
    IF lv_interval = abap_false AND lv_pattern = abap_false
       AND <lv_option> <> 'EQ' AND <lv_option> <> 'NE' AND <lv_option> <> 'GT'
       AND <lv_option> <> 'GE' AND <lv_option> <> 'LT' AND <lv_option> <> 'LE'.
      APPEND VALUE #( path = |{ iv_path }/OPTION|
                      text = |{ 'Wrong option'(wop) } '{ <lv_option> }'| ) TO ct_message.
    ENDIF.

    DATA(lv_before) = lines( ct_message ).
    find_child( 'LOW' )->_parse( EXPORTING iv_text    = CONV #( <lv_low> )
                                           iv_pattern = lv_pattern
                                           iv_path    = |{ iv_path }/LOW|
                                 IMPORTING ev_value   = <lv_row_low>
                                 CHANGING  ct_message = ct_message ).
    find_child( 'HIGH' )->_parse( EXPORTING iv_text    = CONV #( <lv_high> )
                                            iv_path    = |{ iv_path }/HIGH|
                                  IMPORTING ev_value   = <lv_row_high>
                                  CHANGING  ct_message = ct_message ).

    IF lv_interval = abap_true AND lv_before = lines( ct_message )
       AND <lv_row_low> > <lv_row_high>.
      APPEND VALUE #( path = |{ iv_path }/HIGH|
                      text = |{ iv_path }: { 'Lower limit is greater than upper limit'(lgu) }| ) TO ct_message.
    ENDIF.
  ENDMETHOD.


  METHOD _parse.
    FIELD-SYMBOLS <lv_known> TYPE any.
    CLEAR ev_value.

    " Not changed by the user
    READ TABLE mt_known ASSIGNING FIELD-SYMBOL(<ls_known>) WITH TABLE KEY text = iv_text.
    IF sy-subrc = 0 AND <ls_known>-ambiguous = abap_false.
      ASSIGN <ls_known>-value->* TO <lv_known>.
      ev_value = <lv_known>.
      RETURN.
    ENDIF.

    DATA lv_error TYPE string.
    CASE ms_desc-ui_type.
      WHEN zcl_eui_type=>mc_ui_type-boolean.
        ev_value = xsdbool( iv_text = abap_true ).

      WHEN zcl_eui_type=>mc_ui_type-date.
        _parse_date( EXPORTING iv_text  = iv_text
                     IMPORTING ev_value = ev_value
                               ev_error = lv_error ).

      WHEN zcl_eui_type=>mc_ui_type-time.
        _parse_time( EXPORTING iv_text  = iv_text
                     IMPORTING ev_value = ev_value
                               ev_error = lv_error ).

      WHEN zcl_eui_type=>mc_ui_type-numeric.
        _parse_number( EXPORTING iv_text  = iv_text
                       IMPORTING ev_value = ev_value
                                 ev_error = lv_error ).

      WHEN zcl_eui_type=>mc_ui_type-string.
        ev_value = iv_text.

      WHEN OTHERS.
        _parse_text( EXPORTING iv_text    = iv_text
                               iv_pattern = iv_pattern
                     IMPORTING ev_value   = ev_value
                               ev_error   = lv_error ).
    ENDCASE.

    IF lv_error IS INITIAL AND iv_pattern = abap_false.
      lv_error = _check_fixed( ev_value ).
    ENDIF.

    IF lv_error IS NOT INITIAL.
      APPEND VALUE #( path = iv_path
                      text = |{ iv_path }: { lv_error } '{ iv_text }'| ) TO ct_message.
    ENDIF.
  ENDMETHOD.


  METHOD _parse_text.
    CLEAR: ev_value, ev_error.
    CHECK iv_text IS NOT INITIAL.

    DATA(lv_text) = iv_text.
    " Upper case as in SAP GUI (domain without 'Lower case')
    IF ms_dfies IS NOT INITIAL AND ms_dfies-lowercase = abap_false.
      lv_text = to_upper( lv_text ).
    ENDIF.

    DATA(lv_length) = mo_elem->length / cl_abap_char_utilities=>charsize.

    IF ms_dfies-convexit IS NOT INITIAL AND iv_pattern = abap_false.
      IF strlen( lv_text ) > nmax( val1 = lv_length
                                   val2 = CONV i( ms_dfies-outputlen ) ).
        ev_error = 'The value is too long'(tlg).
        RETURN.
      ENDIF.

      _convexit_input( EXPORTING iv_text  = lv_text
                       IMPORTING ev_value = ev_value
                                 ev_error = ev_error
                                 ev_done  = DATA(lv_done) ).
      IF lv_done = abap_true.
        RETURN.
      ENDIF.
    ENDIF.

    IF strlen( lv_text ) > lv_length.
      ev_error = 'The value is too long'(tlg).
      RETURN.
    ENDIF.

    IF ms_desc-ui_type = zcl_eui_type=>mc_ui_type-numc.
      IF lv_text CN '0123456789'.
        ev_error = 'Only digits are allowed'(odg).
        RETURN.
      ENDIF.
      ev_value = |{ lv_text ALPHA = IN WIDTH = lv_length }|.
      RETURN.
    ENDIF.

    ev_value = lv_text.
  ENDMETHOD.


  METHOD _convexit_input.
    DATA lv_char TYPE c LENGTH 1000.
    DATA lv_func TYPE funcname.

    CLEAR: ev_value, ev_error, ev_done.
    lv_char = iv_text.
    lv_func = |CONVERSION_EXIT_{ ms_dfies-convexit }_INPUT|.
    CLEAR: sy-msgid, sy-msgno.
    TRY.
        CALL FUNCTION lv_func
          EXPORTING
            input         = lv_char
          IMPORTING
            output        = ev_value
          EXCEPTIONS
            error_message = 1
            OTHERS        = 2.
        ev_done = abap_true.
        IF sy-subrc = 0.
          RETURN.
        ENDIF.

        ev_error = 'Wrong value'(wvl).
        IF sy-msgid IS NOT INITIAL.
          MESSAGE ID sy-msgid TYPE 'S' NUMBER sy-msgno
             WITH sy-msgv1 sy-msgv2 sy-msgv3 sy-msgv4 INTO ev_error.
        ENDIF.
      CATCH cx_root ##CATCH_ALL. " No such function -> as is
        ev_done = abap_false.
    ENDTRY.
  ENDMETHOD.


  METHOD _parse_date.
    CLEAR: ev_value, ev_error.
    CHECK iv_text IS NOT INITIAL.

    ev_error = 'Wrong date'(wdt).
    CHECK strlen( iv_text ) = 10.

    DATA(lv_text) = |{ iv_text(4) }{ iv_text+5(2) }{ iv_text+8(2) }|.
    CHECK iv_text+4(1) = '-' AND iv_text+7(1) = '-' AND lv_text CO '0123456789'.

    DATA lv_date TYPE d.
    lv_date = lv_text.
    CALL FUNCTION 'DATE_CHECK_PLAUSIBILITY'
      EXPORTING
        date                      = lv_date
      EXCEPTIONS
        plausibility_check_failed = 1
        OTHERS                    = 2.
    CHECK sy-subrc = 0.

    CLEAR ev_error.
    ev_value = lv_date.
  ENDMETHOD.


  METHOD _parse_time.
    CLEAR: ev_value, ev_error.
    CHECK iv_text IS NOT INITIAL.

    ev_error = 'Wrong time'(wtm).
    CHECK strlen( iv_text ) = 8.

    DATA(lv_text) = |{ iv_text(2) }{ iv_text+3(2) }{ iv_text+6(2) }|.
    CHECK iv_text+2(1) = ':' AND iv_text+5(1) = ':' AND lv_text CO '0123456789'
      AND lv_text(2) < '24' AND lv_text+2(2) < '60' AND lv_text+4(2) < '60'.

    CLEAR ev_error.
    ev_value = lv_text.
  ENDMETHOD.


  METHOD _is_float.
    CASE mo_elem->type_kind.
      WHEN cl_abap_typedescr=>typekind_float     OR cl_abap_typedescr=>typekind_decfloat
        OR cl_abap_typedescr=>typekind_decfloat16 OR cl_abap_typedescr=>typekind_decfloat34.
        rv_ok = abap_true.
    ENDCASE.
  ENDMETHOD.


  METHOD _parse_number.
    CLEAR: ev_value, ev_error.

    DATA(lv_text) = condense( iv_text ).
    CHECK lv_text IS NOT INITIAL.

    DATA(lv_float) = _is_float( ).
    DATA(lv_ok) = COND abap_bool(
      WHEN lv_float = abap_true
      THEN xsdbool( matches( val = lv_text pcre = `[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?` ) )
      ELSE xsdbool( matches( val = lv_text pcre = `[+-]?(\d+\.?\d*|\.\d+)` ) ) ).
    IF lv_ok = abap_false.
      ev_error = 'Wrong number'(wnm).
      RETURN.
    ENDIF.

    IF lv_float = abap_false.
      " Do not round silently
      DATA(lv_decimals) = replace( val  = substring_after( val = lv_text sub = `.` )
                                   pcre = `0+$`
                                   with = `` ).
      IF strlen( lv_decimals ) > mo_elem->decimals.
        ev_error = 'Too many decimal places'(tmd).
        RETURN.
      ENDIF.
    ENDIF.

    TRY.
        ev_value = lv_text.
      CATCH cx_sy_conversion_error.
        ev_error = 'The value is too big'(tbg).
        RETURN.
    ENDTRY.

    IF ev_value < 0 AND lv_float = abap_false
       AND ms_dfies IS NOT INITIAL AND ms_dfies-sign = abap_false.
      ev_error = 'Negative value is not allowed'(nvl).
    ENDIF.
  ENDMETHOD.


  METHOD _check_fixed.
    CHECK mt_fixed IS NOT INITIAL
      AND ms_desc-ui_type <> zcl_eui_type=>mc_ui_type-boolean
      AND iv_value IS NOT INITIAL.

    DATA(lv_value) = condense( |{ iv_value }| ).
    LOOP AT mt_fixed ASSIGNING FIELD-SYMBOL(<ls_fixed>).
      IF <ls_fixed>-high IS INITIAL.
        CHECK lv_value = condense( |{ <ls_fixed>-low }| ).
      ELSE.
        CHECK lv_value BETWEEN <ls_fixed>-low AND <ls_fixed>-high.
      ENDIF.
      RETURN.
    ENDLOOP.
    rv_error = 'Not in the list of fixed values'(nfx).
  ENDMETHOD.


  METHOD get_meta.
    rs_meta = VALUE #( name     = ms_desc-name
                       label    = ms_desc-label
                       ui_type  = ms_desc-ui_type
                       rollname = ms_desc-rollname
                       f4_table = ms_desc-f4_table
                       unique   = ms_desc-unique ).

    IF mv_kind <> mc_kind-elem.
      DATA lt_column TYPE zcl_aqo_ui5_value=>tt_meta.
      LOOP AT mt_child INTO DATA(lo_child).
        DATA(ls_column) = lo_child->get_meta( ).
        ls_column-is_key = xsdbool( line_exists( ms_desc-key[ name = ls_column-name ] ) ).
        APPEND ls_column TO lt_column.
      ENDLOOP.
      rs_meta-columns = NEW zcl_aqo_ui5_value=>tt_meta( lt_column ).
      RETURN.
    ENDIF.

    rs_meta-decimals = mo_elem->decimals.
    CASE ms_desc-ui_type.
      WHEN zcl_eui_type=>mc_ui_type-char OR zcl_eui_type=>mc_ui_type-numc.
        rs_meta-upper  = xsdbool( ms_dfies IS NOT INITIAL AND ms_dfies-lowercase = abap_false ).
        rs_meta-length = mo_elem->length / cl_abap_char_utilities=>charsize.
        IF ms_dfies-convexit IS NOT INITIAL.
          rs_meta-length = nmax( val1 = rs_meta-length
                                 val2 = CONV i( ms_dfies-outputlen ) ).
        ENDIF.

      WHEN zcl_eui_type=>mc_ui_type-numeric.
        rs_meta-signed = xsdbool( ms_dfies IS INITIAL OR ms_dfies-sign = abap_true ).
        IF mo_elem->type_kind = cl_abap_typedescr=>typekind_packed.
          rs_meta-length = mo_elem->length * 2 - 1.
        ENDIF.

      WHEN zcl_eui_type=>mc_ui_type-boolean.
        RETURN.
    ENDCASE.

    DATA(lt_fixed) = VALUE zcl_aqo_ui5_value=>tt_fixed(
      FOR ls_fixed IN mt_fixed WHERE ( high IS INITIAL )
      ( key  = ls_fixed-low
        text = ls_fixed-ddtext ) ).
    IF lt_fixed IS NOT INITIAL.
      rs_meta-fixed = NEW zcl_aqo_ui5_value=>tt_fixed( lt_fixed ).
    ELSE.
      rs_meta-has_f4 = _has_f4( ).
    ENDIF.
  ENDMETHOD.


  METHOD _has_f4.
    CHECK ms_desc-rollname CP '*-*'.

    SPLIT ms_desc-rollname AT '-' INTO DATA(lv_table) DATA(lv_field).
    DATA ls_dfies TYPE dfies.
    CALL FUNCTION 'DDIF_FIELDINFO_GET'
      EXPORTING
        tabname    = CONV ddobjname( lv_table )
        lfieldname = CONV dfies-lfieldname( lv_field )
      IMPORTING
        dfies_wa   = ls_dfies
      EXCEPTIONS
        OTHERS     = 1.
    rv_ok = xsdbool( sy-subrc = 0 AND ls_dfies-f4availabl = abap_true ).
  ENDMETHOD.
ENDCLASS.
