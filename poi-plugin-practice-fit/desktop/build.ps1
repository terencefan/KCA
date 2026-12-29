$ErrorActionPreference='Stop'
$dest=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../.fleet-atlas/app'))
New-Item -ItemType Directory -Force $dest | Out-Null
Push-Location $dest
try {
if(!(Test-Path sdk/lib/net462)){
 Invoke-WebRequest -UseBasicParsing -Uri https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.2903.40/microsoft.web.webview2.1.0.2903.40.nupkg -OutFile sdk.zip
 Expand-Archive sdk.zip sdk -Force
}
Copy-Item sdk/lib/net462/Microsoft.Web.WebView2.Core.dll,sdk/lib/net462/Microsoft.Web.WebView2.WinForms.dll,sdk/runtimes/win-x64/native/WebView2Loader.dll,sdk/LICENSE.txt,sdk/NOTICE.txt,"$PSScriptRoot/client.js","$PSScriptRoot/bridge.cjs","$PSScriptRoot/../atlas/goals.js","$PSScriptRoot/../atlas/layers.js" -Destination . -Force
if(!(Test-Path node.exe)){Copy-Item (Get-Command node.exe).Source -Destination node.exe}
Add-Type -AssemblyName System.Drawing
$bmp=New-Object Drawing.Bitmap(256,256)
$g=[Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode='AntiAlias'
$disk=New-Object Drawing.Drawing2D.LinearGradientBrush([Drawing.Rectangle]::new(0,0,256,256),[Drawing.Color]::FromArgb(26,114,132),[Drawing.Color]::FromArgb(9,26,52),65.0)
$g.FillEllipse($disk,4,4,248,248)
$gold=[Drawing.Color]::FromArgb(255,211,125)
$ring=[Drawing.Pen]::new($gold,9)
$g.DrawEllipse($ring,13,13,230,230)
$pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb(226,255,253),17)
$pen.StartCap='Round';$pen.EndCap='Round'
$g.DrawEllipse($pen,110,49,36,36)
$g.DrawLine($pen,128,88,128,193)
$g.DrawLine($pen,89,111,167,111)
$g.DrawBezier($pen,53,151,69,209,187,209,203,151)
$brush=[Drawing.SolidBrush]::new($gold)
foreach($x in 52,204){
 $g.FillPolygon($brush,[Drawing.Point[]]@([Drawing.Point]::new($x,127),[Drawing.Point]::new(($x-21),162),[Drawing.Point]::new(($x+21),162)))
}
$g.Dispose()
$mem=New-Object IO.MemoryStream
$bmp.Save($mem,[Drawing.Imaging.ImageFormat]::Png)
$ico=[IO.BinaryWriter]::new([IO.File]::Create("$dest/atlas.ico"))
$ico.Write([byte[]](0,0,1,0,1,0,0,0,0,0,1,0,32,0));$ico.Write([int]$mem.Length);$ico.Write([int]22);$ico.Write($mem.ToArray());$ico.Close()
$mem.Dispose();$bmp.Dispose()
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /win32icon:atlas.ico /out:舰队图鉴.exe /r:Microsoft.Web.WebView2.WinForms.dll /r:Microsoft.Web.WebView2.Core.dll "$PSScriptRoot\Atlas.cs"
if($LASTEXITCODE){throw 'Build failed'}
} finally {Pop-Location}
