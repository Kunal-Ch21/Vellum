!include "nsDialogs.nsh"
!include "LogicLib.nsh"
Var VellumAssoc
Var VellumDesktop
Var VellumStart
Var VellumTheme
Var AssocControl
Var DesktopControl
Var StartControl
Var ThemeControl
Var Dialog
!macro customHeader
  !define MUI_WELCOMEPAGE_TITLE "Make room for your next idea."
  !define MUI_WELCOMEPAGE_TEXT "Welcome to Vellum.$\r$\n$\r$\nA little space for notes, code, data, and curious thinking. Private by design. Local-first. Always yours.$\r$\n$\r$\nLet's make yourself at home."
  !define MUI_FINISHPAGE_TITLE "You're right where you belong."
  !define MUI_FINISHPAGE_TEXT "Your quiet place to think is ready. Open Vellum and plant your first thought."
!macroend
!macro customPageAfterChangeDir
  Page custom VellumOptions VellumOptionsLeave
!macroend
Function VellumOptions
  !insertmacro MUI_HEADER_TEXT "Make yourself at home." "A few little details, just the way you like them."
  nsDialogs::Create 1018
  Pop $Dialog
  ${If} $Dialog == error
    Abort
  ${EndIf}
  SetCtlColors $Dialog "293B32" "FCFCF9"
  ${NSD_CreateLabel} 0 5u 100% 20u "YOUR SPACE. YOUR PREFERENCES."
  Pop $0
  SetCtlColors $0 "397F6D" "FCFCF9"
  ${NSD_CreateCheckbox} 0 35u 100% 14u "Open .vlm files with Vellum"
  Pop $AssocControl
  ${NSD_Check} $AssocControl
  ${NSD_CreateCheckbox} 0 60u 100% 14u "Create a Desktop shortcut"
  Pop $DesktopControl
  ${NSD_Check} $DesktopControl
  ${NSD_CreateCheckbox} 0 85u 100% 14u "Add Vellum to the Start Menu"
  Pop $StartControl
  ${NSD_Check} $StartControl
  ${NSD_CreateLabel} 0 120u 100% 16u "SET THE MOOD — YOUR INITIAL THEME"
  Pop $0
  SetCtlColors $0 "397F6D" "FCFCF9"
  ${NSD_CreateDropList} 0 142u 100% 70u ""
  Pop $ThemeControl
  ${NSD_CB_AddString} $ThemeControl "Paper Light"
  ${NSD_CB_AddString} $ThemeControl "Midnight OLED"
  ${NSD_CB_AddString} $ThemeControl "Sepia"
  ${NSD_CB_AddString} $ThemeControl "Nord"
  ${NSD_CB_SelectString} $ThemeControl "Paper Light"
  nsDialogs::Show
FunctionEnd
Function VellumOptionsLeave
  ${NSD_GetState} $AssocControl $VellumAssoc
  ${NSD_GetState} $DesktopControl $VellumDesktop
  ${NSD_GetState} $StartControl $VellumStart
  ${NSD_GetText} $ThemeControl $VellumTheme
FunctionEnd
!macro customInstall
  ${If} $VellumAssoc == ${BST_CHECKED}
    WriteRegStr SHCTX "Software\Classes\.vlm" "" "Vellum.Document"
    WriteRegStr SHCTX "Software\Classes\Vellum.Document" "" "Vellum Binary Note"
    WriteRegStr SHCTX "Software\Classes\Vellum.Document\DefaultIcon" "" '$\"$INSTDIR\Vellum.exe$\",0'
    WriteRegStr SHCTX "Software\Classes\Vellum.Document\shell\open\command" "" '$\"$INSTDIR\Vellum.exe$\" $\"%1$\"'
    System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ${EndIf}
  ${If} $VellumDesktop == ${BST_CHECKED}
    CreateShortCut "$DESKTOP\Vellum.lnk" "$INSTDIR\Vellum.exe"
  ${EndIf}
  ${If} $VellumStart == ${BST_CHECKED}
    CreateDirectory "$SMPROGRAMS\Vellum"
    CreateShortCut "$SMPROGRAMS\Vellum\Vellum.lnk" "$INSTDIR\Vellum.exe"
  ${EndIf}
  StrCpy $1 "paper"
  ${If} $VellumTheme == "Midnight OLED"
    StrCpy $1 "midnight"
  ${ElseIf} $VellumTheme == "Sepia"
    StrCpy $1 "sepia"
  ${ElseIf} $VellumTheme == "Nord"
    StrCpy $1 "nord"
  ${EndIf}
  FileOpen $0 "$INSTDIR\resources\initial-config.json" w
  FileWrite $0 '{$\"theme$\":$\"$1$\"}'
  FileClose $0
!macroend
!macro customUnInstall
  ReadRegStr $0 SHCTX "Software\Classes\Vellum.Document\shell\open\command" ""
  ${If} $0 == '$\"$INSTDIR\Vellum.exe$\" $\"%1$\"'
    DeleteRegKey SHCTX "Software\Classes\Vellum.Document"
    ReadRegStr $0 SHCTX "Software\Classes\.vlm" ""
    ${If} $0 == "Vellum.Document"
      DeleteRegKey SHCTX "Software\Classes\.vlm"
    ${EndIf}
  ${EndIf}
  Delete "$DESKTOP\Vellum.lnk"
  Delete "$SMPROGRAMS\Vellum\Vellum.lnk"
  RMDir "$SMPROGRAMS\Vellum"
!macroend
