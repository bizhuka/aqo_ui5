"! Error of the AQO web editor (several messages + HTTP status)
CLASS zcx_aqo_ui5 DEFINITION
  PUBLIC
  INHERITING FROM cx_static_check
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    TYPES:
      BEGIN OF ts_message,
        path TYPE string, " For example ALT_LAND_TEXT[5]/LAND1
        text TYPE string,
      END OF ts_message,
      tt_message TYPE STANDARD TABLE OF ts_message WITH EMPTY KEY.

    CONSTANTS:
      BEGIN OF mc_status,
        bad_request TYPE i VALUE 400,
        forbidden   TYPE i VALUE 403,
        not_found   TYPE i VALUE 404,
        conflict    TYPE i VALUE 409,
        locked      TYPE i VALUE 423,
      END OF mc_status.

    DATA mt_message TYPE tt_message READ-ONLY.
    DATA mv_status  TYPE i READ-ONLY.

    METHODS constructor
      IMPORTING
        iv_text    TYPE csequence      OPTIONAL
        it_message TYPE tt_message     OPTIONAL
        iv_status  TYPE i              DEFAULT mc_status-bad_request
        previous   TYPE REF TO cx_root OPTIONAL.

    METHODS if_message~get_text REDEFINITION.
ENDCLASS.



CLASS zcx_aqo_ui5 IMPLEMENTATION.

  METHOD constructor ##ADT_SUPPRESS_GENERATION.
    super->constructor( previous = previous ).
    mv_status  = iv_status.
    mt_message = it_message.
    IF iv_text IS NOT INITIAL.
      INSERT VALUE #( text = iv_text ) INTO mt_message INDEX 1.
    ELSEIF mt_message IS INITIAL AND previous IS BOUND.
      mt_message = VALUE #( ( text = previous->get_text( ) ) ).
    ENDIF.
  ENDMETHOD.


  METHOD if_message~get_text.
    IF mt_message IS NOT INITIAL.
      result = mt_message[ 1 ]-text.
    ELSE.
      result = super->if_message~get_text( ).
    ENDIF.
  ENDMETHOD.
ENDCLASS.
