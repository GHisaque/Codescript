!include "MUI2.nsh"

!define APP_NAME "Codescript"
!define APP_VERSION "1.0.0 (STABLE)"

!define MUI_WELCOMEPAGE_TITLE "Welcome to Codescript!"
!define MUI_WELCOMEPAGE_TEXT ""
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_LICENSEPAGE_CHECKBOX
!define MUI_WELCOMEFINISHPAGE_BITMAP "banner.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_HEADERIMAGE_RIGHT
!define MUI_ABORTWARNING
!define MUI_ABORTWARNING_TEXT "Are you sure you want to cancel Codescript installation?"
!define MUI_FINISHPAGE_CANCEL_ENABLED
!define MUI_FINISHPAGE_TITLE "Codescript - Install Successful!"
!define MUI_FINISHPAGE_TEXT "Codescript has been installed successfully.$\n$\nType 'code --help' in a terminal to get started."

Name "${APP_NAME} ${APP_VERSION}"
OutFile "CodescriptInstaller.exe"
InstallDir "$PROGRAMFILES\Codescript"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "LICENSE.txt"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"

Section "Install"
    nsExec::ExecToStack "node --version"
    Pop $0
    StrCmp $0 "0" +2
        MessageBox MB_OK "Node.js is required! Please install it from nodejs.org"

    SetOutPath "$INSTDIR"
    File "codes.cmd"
    File "package.json"
    
    SetOutPath "$INSTDIR\dist"
    File /r "dist\*.*"

    SetOutPath "$INSTDIR\node_modules"
    File /r "node_modules\*.*"

    SetOutPath "$INSTDIR"
    EnVar::AddValue "PATH" "$INSTDIR"
    EnVar::AddValue "PATH" "$INSTDIR"

    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Codescript" "DisplayName" "Codescript"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Codescript" "UninstallString" "$INSTDIR\uninstall.exe"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Codescript" "DisplayVersion" "1.0.0"

    WriteUninstaller "$INSTDIR\uninstall.exe"
SectionEnd

Section "Uninstall"
    EnVar::DeleteValue "PATH" "$INSTDIR"
    DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Codescript"
    RMDir /r "$INSTDIR"
SectionEnd