; Coach Examen — script d'installation Windows
Unicode true
SetCompressor /SOLID lzma
!define APP "Coach Examen"
!define VERSION "1.1.0"
!define EDITEUR "Coach Examen CI - Service Informatique"
!define UNINST "Software\Microsoft\Windows\CurrentVersion\Uninstall\Coach Examen"
Name "${APP}"
OutFile "..\dist\Coach-Examen-Installation-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\Coach Examen"
InstallDirRegKey HKLM "Software\Coach Examen" "InstallDir"
RequestExecutionLevel admin
BrandingText "Coach Examen ${VERSION} — ${EDITEUR} · TCHEA MARES 07 48 88 46 37"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1036 "ProductName" "Coach Examen"
VIAddVersionKey /LANG=1036 "CompanyName" "${EDITEUR}"
VIAddVersionKey /LANG=1036 "FileDescription" "Installation de Coach Examen"
VIAddVersionKey /LANG=1036 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1036 "LegalCopyright" "© 2026 ${EDITEUR} (TCHEA MARES)"

!include "MUI2.nsh"
!include "x64.nsh"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Installation de Coach Examen"
!define MUI_WELCOMEPAGE_TEXT "Coach Examen est le logiciel de gestion pédagogique de votre établissement : notes, appel, cahiers de textes, progressions, bulletins.$\r$\n$\r$\nIl fonctionne sans Internet : les saisies sont gardées sur l'ordinateur puis envoyées en ligne automatiquement dès que la connexion revient.$\r$\n$\r$\nConçu par ${EDITEUR}.$\r$\nAssistance : TCHEA MARES — 07 48 88 46 37$\r$\n$\r$\nCliquez sur Suivant pour continuer."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Coach Examen.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Lancer Coach Examen"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "licence.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "French"

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "Coach Examen nécessite Windows 64 bits (Windows 10 ou 11)."
    Abort
  ${EndIf}
  SetRegView 64
FunctionEnd

Section "Coach Examen" SecMain
  SetShellVarContext all
  ; fermer une version ouverte avant la mise à jour
  nsExec::Exec 'taskkill /F /IM Coach Examen.exe'
  Sleep 800
  SetOutPath "$INSTDIR"
  File /r "..\dist\win-unpacked\*.*"
  WriteUninstaller "$INSTDIR\Desinstaller Coach Examen.exe"
  CreateShortCut "$DESKTOP\Coach Examen.lnk" "$INSTDIR\Coach Examen.exe" "" "$INSTDIR\Coach Examen.exe" 0
  CreateDirectory "$SMPROGRAMS\Coach Examen"
  CreateShortCut "$SMPROGRAMS\Coach Examen\Coach Examen.lnk" "$INSTDIR\Coach Examen.exe"
  CreateShortCut "$SMPROGRAMS\Coach Examen\Désinstaller Coach Examen.lnk" "$INSTDIR\Desinstaller Coach Examen.exe"
  WriteRegStr HKLM "Software\Coach Examen" "InstallDir" "$INSTDIR"
  WriteRegStr HKLM "${UNINST}" "DisplayName" "Coach Examen"
  WriteRegStr HKLM "${UNINST}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINST}" "Publisher" "${EDITEUR}"
  WriteRegStr HKLM "${UNINST}" "Contact" "TCHEA MARES - 07 48 88 46 37"
  WriteRegStr HKLM "${UNINST}" "HelpTelephone" "07 48 88 46 37"
  WriteRegStr HKLM "${UNINST}" "DisplayIcon" "$INSTDIR\Coach Examen.exe"
  WriteRegStr HKLM "${UNINST}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINST}" "UninstallString" '"$INSTDIR\Desinstaller Coach Examen.exe"'
  WriteRegDWORD HKLM "${UNINST}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINST}" "NoRepair" 1
  WriteRegDWORD HKLM "${UNINST}" "EstimatedSize" 290000
SectionEnd

Function un.onInit
  SetRegView 64
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /F /IM Coach Examen.exe'
  Sleep 800
  Delete "$DESKTOP\Coach Examen.lnk"
  RMDir /r "$SMPROGRAMS\Coach Examen"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKLM "${UNINST}"
  DeleteRegKey HKLM "Software\Coach Examen"
  MessageBox MB_ICONINFORMATION "Coach Examen a été désinstallé.$\r$\nLes données de l'établissement restent enregistrées sur le serveur en ligne."
SectionEnd
