param([Parameter(Mandatory)][string]$Runtime,[string]$Destination="dist\Blood")
$ErrorActionPreference="Stop"
New-Item -ItemType Directory -Force $Destination | Out-Null
$dest=(Resolve-Path $Destination).Path
if(!(Test-Path "$dest\runtime")){Copy-Item -Recurse $Runtime "$dest\runtime"}
@("python312.zip",".","..","Lib\site-packages","import site")|Set-Content "$dest\runtime\python312._pth" -Encoding ascii
Copy-Item -Path app.py,engine.py,account.py,content.py,core.dll -Destination $dest -Force
if(Test-Path README.md){Copy-Item README.md $dest}
New-Item -ItemType Directory -Force "$dest\ui" |Out-Null
Copy-Item ui\* "$dest\ui" -Force
Add-Type -AssemblyName System.Drawing
$bmp=[System.Drawing.Bitmap]::new(64,64)
$g=[System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode="AntiAlias"
$shape=[System.Drawing.Drawing2D.GraphicsPath]::new()
$shape.AddBezier(33,1,29,16,8,25,8,40)
$shape.AddBezier(8,40,8,70,56,70,56,40)
$shape.AddBezier(56,40,56,24,39,18,33,1)
$g.FillPath([System.Drawing.Brushes]::Crimson,$shape)
$g.DrawArc([System.Drawing.Pen]::new([System.Drawing.Color]::White,4),17,23,31,31,92,73)
$icon=[System.Drawing.Icon]::FromHandle($bmp.GetHicon())
$stream=[IO.File]::Create("$dest\Blood.ico")
$icon.Save($stream)
$stream.Close()
$g.Dispose()
$bmp.Dispose()
& "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/win32icon:$dest\Blood.ico" "/out:$dest\Blood Launcher.exe" Launcher.cs
if($LASTEXITCODE){throw "C# build failed"}
