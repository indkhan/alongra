# Compile the in-session helper with the C# compiler that ships with Windows (.NET Framework 4.x). No install needed.
param([string]$Out = "$PSScriptRoot\helper.exe")
$fw = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$wpf = "$fw\WPF"
& "$fw\csc.exe" /nologo /optimize /target:winexe /out:$Out `
  /r:System.Web.Extensions.dll /r:System.Drawing.dll `
  /r:"$wpf\UIAutomationClient.dll" /r:"$wpf\UIAutomationTypes.dll" /r:"$wpf\WindowsBase.dll" `
  "$PSScriptRoot\helper.cs"
