*-------------------------------------------------------------------------------------------------------*
* Launchpad Configuration
* The app must declare the semantic object ZAqoOption in /UI2/SEMOBJ_SAP and use the action manage
* Launchpad URL:
* /sap/bc/ui2/flp#ZAqoOption-manage
* In /UI2/FLPD_CUST, create a target mapping in a catalog with:
* - Semantic Object: ZAqoOption
* - Action: manage
*
* Application Type: SAPUI5 Fiori App
* - URL: /sap/bc/ui5_ui5/sap/zaqo_ui5
* - ID: zaqo.ui5
* Add a static tile that navigates to ZAqoOption-manage.
* Assign the tile to a group and grant users a PFCG role containing the corresponding catalog and group
* Optional: Run /UI5/APP_INDEX_CALCULATE for ZAQO_UI5
*-------------------------------------------------------------------------------------------------------*
REPORT  zaqo_ui5.

CLASS lcl_main DEFINITION FINAL.
  PUBLIC SECTION.
    CLASS-METHODS:
      start_of_selection.
ENDCLASS.

CLASS lcl_main IMPLEMENTATION.
  METHOD start_of_selection.
    DATA:
      lt_param      TYPE tihttpnvp,
      ls_param      TYPE REF TO ihttpnvp,
      lv_url        TYPE string,
      lv_query      TYPE string,
      lv_urlc(4096) TYPE c,
      lv_lang       TYPE char2.

    APPEND INITIAL LINE TO lt_param REFERENCE INTO ls_param.
    ls_param->name  = 'sap-client'.
    ls_param->value = sy-mandt.

    APPEND INITIAL LINE TO lt_param REFERENCE INTO ls_param.
    ls_param->name  = 'sap-language'.
    WRITE sy-langu TO lv_lang.
    ls_param->value = lv_lang.

    IF sy-tcode = 'ZAQO_UI5_VIEWER'.
      APPEND INITIAL LINE TO lt_param REFERENCE INTO ls_param.
      ls_param->name  = 'viewer'.
      ls_param->value = 'true'.
    ENDIF.

    " CREATE_URL_FOR_BSP_APPLICATION always adds /sap/bc/bsp/sap/ to the path
    lv_url = cl_http_server=>if_http_server~get_location( application = '/sap/bc/ui5_ui5/sap/zaqo_ui5' ).
    lv_query = cl_http_utility=>if_http_utility~fields_to_string( lt_param ).
    CONCATENATE lv_url '/sap/bc/ui5_ui5/sap/zaqo_ui5/index.html?' lv_query INTO lv_url.

    " Call the BSP Application in the default Browser
    lv_urlc = lv_url.
    CALL FUNCTION 'CALL_BROWSER'
      EXPORTING
        url         = lv_urlc
        window_name = 'BSP'
        new_window  = abap_true
      EXCEPTIONS
        OTHERS      = 6.

    IF sy-subrc <> 0.
      MESSAGE ID sy-msgid TYPE 'S' NUMBER sy-msgno
              WITH sy-msgv1 sy-msgv2 sy-msgv3 sy-msgv4 DISPLAY LIKE 'E'.
    ENDIF.
  ENDMETHOD.
ENDCLASS.

START-OF-SELECTION.
  lcl_main=>start_of_selection( ).
