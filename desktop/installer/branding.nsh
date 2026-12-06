; Branded dark pages and original artwork; still a real self-contained NSIS installer.
!macro customHeader
  BrandingText "Vellum · connected ideas"
!macroend
!macro customWelcomePage
  !define MUI_BGCOLOR "16232C"
  !define MUI_TEXTCOLOR "EDF5F3"
  !define MUI_HEADERIMAGE
  !define MUI_HEADERIMAGE_RIGHT
  !define MUI_HEADERIMAGE_BITMAP "${BUILD_RESOURCES_DIR}\installer\header.bmp"
  !define /redef MUI_WELCOMEFINISHPAGE_BITMAP "${BUILD_RESOURCES_DIR}\installer\sidebar.bmp"
  !define MUI_WELCOMEPAGE_TITLE "A little room for your next big idea."
  !define MUI_WELCOMEPAGE_TEXT "Your notes. Your folders. Your ideas, connected.$\r$\n$\r$\nWelcome to Vellum 2.1.0.$\r$\n$\r$\nChoose where to install the app. After opening Vellum, select a notes folder you control. Your existing workspace is not removed by this installer."
  !insertmacro MUI_PAGE_WELCOME
!macroend
