[Setup]
AppId={{6A22E3B7-348A-48A9-B160-9087A6EC5032}
AppName=SRT Voice Studio
AppVersion=1.1.0
AppPublisher=SRT Voice Studio
DefaultDirName={localappdata}\Programs\SRTVoiceStudio
DefaultGroupName=SRT Voice Studio
UninstallDisplayIcon={app}\SRTVoiceStudio.exe
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
DisableProgramGroupPage=yes
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
OutputDir=..\dist-windows
OutputBaseFilename=SRTVoiceStudio-Setup-x64
SetupLogging=no

[Files]
Source: "..\dist-windows\app\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\字幕配音工作台"; Filename: "{app}\SRTVoiceStudio.exe"
Name: "{userdesktop}\字幕配音工作台"; Filename: "{app}\SRTVoiceStudio.exe"

[Run]
Filename: "{app}\SRTVoiceStudio.exe"; Description: "打开字幕配音工作台"; Flags: nowait postinstall skipifsilent
