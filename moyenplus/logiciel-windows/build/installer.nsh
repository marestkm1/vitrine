!macro customInstall
  nsExec::Exec 'netsh advfirewall firewall delete rule name="MOYENPLUS"'
  nsExec::Exec 'netsh advfirewall firewall add rule name="MOYENPLUS" dir=in action=allow program="$INSTDIR\MOYENPLUS.exe" enable=yes profile=private,domain'
!macroend
!macro customUnInstall
  nsExec::Exec 'netsh advfirewall firewall delete rule name="MOYENPLUS"'
!macroend
