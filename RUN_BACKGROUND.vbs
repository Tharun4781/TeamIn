Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
strDir = fso.GetParentFolderName(WScript.ScriptFullName)
WshShell.CurrentDirectory = strDir
' Run Vite server silently in background without terminal window (0 = hidden)
WshShell.Run "cmd.exe /c npm run dev -- --host --port 5173", 0, False
' Run ngrok tunnel silently if not already running
WshShell.Run "cmd.exe /c tasklist /fi ""imagename eq ngrok.exe"" | findstr /i ""ngrok.exe"" >nul || start ngrok http --url=varnish-pediatric-engraver.ngrok-free.dev 5173", 0, False
MsgBox "ClassLink server and ngrok tunnel are now running independently in the background!" & vbCrLf & vbCrLf & "• Local: http://localhost:5173/" & vbCrLf & "• Public Ngrok: https://varnish-pediatric-engraver.ngrok-free.dev" & vbCrLf & vbCrLf & "You can safely close Antigravity. Any code edits you make will automatically update live!", 64, "ClassLink Server Active"
