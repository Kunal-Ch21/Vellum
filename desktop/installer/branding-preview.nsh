; Vellum project attribution
; Project maintainer: KUNAL CHERALA
; Canonical repository: https://github.com/Kunal-Ch21/Vellum
; Third-party notices and licenses remain applicable.
; Vellum Studio installer. Hand-built nsDialogs setup and finish layouts.
; Keep electron-builder's extraction, upgrade, elevation, shortcuts and uninstall lifecycle.
!include MUI2.nsh
!include nsDialogs.nsh
!include WinMessages.nsh
!include FileFunc.nsh
!ifndef BUILD_UNINSTALLER
Var VellumPage
Var VellumPath
Var VellumLaunch
Var VellumTitleFont
Var VellumBodyFont
Var VellumSmallFont
!endif

!macro customHeader
  BrandingText "VELLUM  /  YOUR IDEAS, CONNECTED"
!macroend

!macro customInstallMode
  ; No stock scope selector. Retain machine installs (and explicit /allusers),
  ; otherwise default to the existing/current user installation.
  ${If} $hasPerMachineInstallation == "1"
  ${AndIf} $hasPerUserInstallation == "0"
    StrCpy $isForceMachineInstall "1"
  ${Else}
    StrCpy $isForceCurrentInstall "1"
  ${EndIf}
!macroend

!macro customWelcomePage
  !define MUI_BGCOLOR "14251F"
  !define MUI_TEXTCOLOR "EDF4EC"
  !define MUI_INSTFILESPAGE_COLORS "BDE3BA 14251F"
  !insertmacro MUI_PAGE_INIT
  !insertmacro MUI_PAGE_FUNCTION_FULLWINDOW
  !insertmacro VellumFunctions
!macroend

!macro customPageAfterChangeDir
  Page custom VellumSetup VellumSetupLeave
  !define MUI_PAGE_CUSTOMFUNCTION_SHOW VellumProgress
!macroend

!macro customFinishPage
  Page custom VellumFinish VellumFinishLeave
!macroend

!macro VellumFunctions
Function VellumSkin
  SetCtlColors $HWNDPARENT EDF4EC 14251F
  GetDlgItem $0 $HWNDPARENT 1
  SetCtlColors $0 14251F BDE3BA
  GetDlgItem $0 $HWNDPARENT 2
  SetCtlColors $0 BDE3BA 14251F
  GetDlgItem $0 $HWNDPARENT 3
  SetCtlColors $0 BDE3BA 14251F
  GetDlgItem $0 $HWNDPARENT 1028
  ShowWindow $0 ${SW_HIDE}
  GetDlgItem $0 $HWNDPARENT 1256
  ShowWindow $0 ${SW_HIDE}
FunctionEnd

; Same layout and typography on both authored pages. Native keyboard/tab order retained.
Function VellumCanvas
  nsDialogs::Create 1044
  Pop $VellumPage
  ${If} $VellumPage == error
    Abort
  ${EndIf}
  SetCtlColors $VellumPage EDF4EC 14251F
  CreateFont $VellumTitleFont "Segoe UI" 23 650
  CreateFont $VellumBodyFont "Segoe UI" 10 400
  CreateFont $VellumSmallFont "Segoe UI" 8 600
  ${NSD_CreateLabel} 0 0 100% 7u ""
  Pop $0
  SetCtlColors $0 BDE3BA BDE3BA
  ${NSD_CreateLabel} 18u 20u 270u 12u "V E L L U M     /     A I   P R E V I E W   1.7"
  Pop $0
  SetCtlColors $0 BDE3BA 14251F
  SendMessage $0 ${WM_SETFONT} $VellumSmallFont 0
  Call muiPageLoadFullWindow
  Call VellumSkin
FunctionEnd
Function VellumCanvasClose
  Call muiPageUnloadFullWindow
  System::Call 'gdi32::DeleteObject(p $VellumTitleFont)'
  System::Call 'gdi32::DeleteObject(p $VellumBodyFont)'
  System::Call 'gdi32::DeleteObject(p $VellumSmallFont)'
FunctionEnd

Function VellumSetup
  ${If} ${isUpdated}
    Abort
  ${EndIf}
  Call VellumCanvas
  ${NSD_CreateLabel} 18u 40u 290u 33u "Make room for ideas."
  Pop $0
  SetCtlColors $0 EDF4EC 14251F
  SendMessage $0 ${WM_SETFONT} $VellumTitleFont 0
  ${NSD_CreateLabel} 18u 79u 282u 29u "A quiet place for rich notes, connected canvases and the work that matters to you."
  Pop $0
  SetCtlColors $0 B4C8BB 14251F
  SendMessage $0 ${WM_SETFONT} $VellumBodyFont 0
  ${NSD_CreateLabel} 18u 116u 280u 12u "01  /  APP LOCATION"
  Pop $0
  SetCtlColors $0 BDE3BA 14251F
  SendMessage $0 ${WM_SETFONT} $VellumSmallFont 0
  ${NSD_CreateDirRequest} 18u 133u 231u 15u "$INSTDIR"
  Pop $VellumPath
  SetCtlColors $VellumPath EDF4EC 213C30
  ${NSD_CreateBrowseButton} 254u 132u 49u 17u "Browse..."
  Pop $0
  ${NSD_OnClick} $0 VellumBrowse
  ${NSD_CreateLabel} 18u 157u 282u 27u "Your notes stay yours. Choose their storage folder inside Vellum after setup. Existing notes are not removed."
  Pop $0
  SetCtlColors $0 B4C8BB 14251F
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:Install Vellum"
  GetDlgItem $0 $HWNDPARENT 3
  ShowWindow $0 ${SW_HIDE}
  nsDialogs::Show
  Call VellumCanvasClose
FunctionEnd
Function VellumBrowse
  Pop $0
  ${NSD_GetText} $VellumPath $1
  nsDialogs::SelectFolderDialog "Choose Vellum app location" "$1"
  Pop $1
  ${If} $1 != error
    ${NSD_SetText} $VellumPath "$1\Vellum AI Preview"
  ${EndIf}
FunctionEnd
Function VellumSetupLeave
  ${NSD_GetText} $VellumPath $INSTDIR
  ${GetRoot} "$INSTDIR" $1
  ${If} $1 == ""
  ${OrIf} $INSTDIR == $1
  ${OrIf} $INSTDIR == "$1\"
    MessageBox MB_OK|MB_ICONEXCLAMATION "Choose an absolute app folder, not a drive root."
    Abort
  ${EndIf}
FunctionEnd
Function VellumProgress
  Call VellumSkin
  !insertmacro MUI_HEADER_TEXT "02  /  Extracting Vellum" "Extracting and replacing application files. Your notes stay in place."
  SetDetailsPrint both
  GetDlgItem $0 $HWNDPARENT 1016
  SetCtlColors $0 EDF4EC 14251F
  FindWindow $1 "#32770" "" $HWNDPARENT
  SetCtlColors $1 EDF4EC 14251F
  GetDlgItem $0 $1 1004
  SetCtlColors $0 BDE3BA 14251F
  GetDlgItem $0 $1 1006
  SetCtlColors $0 EDF4EC 14251F
  GetDlgItem $0 $1 1027
  SendMessage $0 ${PBM_SETBARCOLOR} 0 0xBAE3BD
  SendMessage $0 ${PBM_SETBKCOLOR} 0 0x1F2514
FunctionEnd
Function VellumFinish
  ${If} ${isUpdated}
    ${StdUtils.ExecShellAsUser} $0 "$INSTDIR\${PRODUCT_FILENAME}.exe" "open" "--updated"
    Quit
  ${EndIf}
  Call VellumCanvas
  ${NSD_CreateLabel} 18u 42u 286u 36u "Your next chapter."
  Pop $0
  SetCtlColors $0 EDF4EC 14251F
  SendMessage $0 ${WM_SETFONT} $VellumTitleFont 0
  ${NSD_CreateLabel} 18u 87u 282u 30u "Vellum is ready. Start with a thought, a folder, or a whole new perspective."
  Pop $0
  SetCtlColors $0 B4C8BB 14251F
  SendMessage $0 ${WM_SETFONT} $VellumBodyFont 0
  ${NSD_CreateLabel} 18u 126u 282u 12u "03  /  READY WHEN YOU ARE"
  Pop $0
  SetCtlColors $0 BDE3BA 14251F
  SendMessage $0 ${WM_SETFONT} $VellumSmallFont 0
  ${NSD_CreateCheckbox} 18u 147u 282u 18u "Open Vellum after setup"
  Pop $VellumLaunch
  SetCtlColors $VellumLaunch EDF4EC 14251F
  ${NSD_Check} $VellumLaunch
  GetDlgItem $0 $HWNDPARENT 1
  SendMessage $0 ${WM_SETTEXT} 0 "STR:Let's begin"
  GetDlgItem $0 $HWNDPARENT 3
  ShowWindow $0 ${SW_HIDE}
  nsDialogs::Show
  Call VellumCanvasClose
FunctionEnd
Function VellumFinishLeave
  ${NSD_GetState} $VellumLaunch $0
  ${If} $0 == ${BST_CHECKED}
    ${StdUtils.ExecShellAsUser} $0 "$INSTDIR\${PRODUCT_FILENAME}.exe" "open" ""
  ${EndIf}
FunctionEnd
!macroend

; Called by electron-builder immediately after application decompression.
!macro customFiles_x64
  !insertmacro MUI_HEADER_TEXT "03  /  Updating installation" "Updating shortcuts and file associations. Your workspace is preserved."
!macroend
!macro customInstall
  ${If} ${isUpdated}
    !insertmacro MUI_HEADER_TEXT "04  /  Restarting Vellum" "Update complete. Reopening your notebook…"
  ${EndIf}
!macroend
