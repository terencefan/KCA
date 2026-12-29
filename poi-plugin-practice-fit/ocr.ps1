$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
[Windows.Media.Ocr.OcrEngine,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
[Windows.Graphics.Imaging.BitmapDecoder,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
[Windows.Storage.Streams.InMemoryRandomAccessStream,Windows.Foundation,ContentType=WindowsRuntime] | Out-Null
$engine=[Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language,Windows.Globalization,ContentType=WindowsRuntime]::new('ja'))
if(!$engine){throw 'Missing Windows Japanese OCR'}
$method=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Count -eq 1 -and $_.GetGenericArguments().Count -eq 1 } | Select-Object -First 1
function Read-OperationResult($op,$type){$method.MakeGenericMethod($type).Invoke($null,@($op)).GetAwaiter().GetResult()}
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
while($line=[Console]::ReadLine()){
 $ms=[IO.MemoryStream]::new([Convert]::FromBase64String($line))
 $stream=[System.IO.WindowsRuntimeStreamExtensions]::AsRandomAccessStream($ms)
 $dec=Read-OperationResult ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($stream)) ([Windows.Graphics.Imaging.BitmapDecoder])
 $bitmap=Read-OperationResult ($dec.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
 $res=Read-OperationResult ($engine.RecognizeAsync($bitmap)) ([Windows.Media.Ocr.OcrResult])
 $rows=@(foreach($l in $res.Lines){$box=(@($l.Words | Select-Object -First 1)[0]).BoundingRect;@{text=$l.Text;y=[double]$box.Y+([double]$box.Height/2)}})
 [Console]::WriteLine((ConvertTo-Json -InputObject $rows -Compress))
 $bitmap.Dispose();$stream.Dispose();$ms.Dispose()
}
