param([string]$Blood="blood.exe")
$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
$Blood=(Get-Command $Blood).Source
if((& $Blood --version) -notmatch "0\.0\.28 "){throw "Blood 0.0.28 required"}
New-Item -ItemType Directory -Force build |Out-Null
$dir=(Resolve-Path build).Path
Invoke-WebRequest https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip -OutFile build\python.zip
if((Get-FileHash build\python.zip).Hash -ne '4ACBED6DD1C744B0376E3B1CF57CE906F9DC9E95E68824584C8099A63025A3C3'){throw "Runtime checksum mismatch"}
Expand-Archive build\python.zip build\runtime -Force
py -m pip wheel proxy_tools==0.1.0 -w build\wheels
if($LASTEXITCODE){throw "Wheel build failed"}
py -m pip install -f build\wheels --target build\runtime\Lib\site-packages --python-version 3.12 --only-binary=:all: -r requirements.txt
if($LASTEXITCODE){throw "Dependency installation failed"}
py -m pip install --target build\tools ziglang==0.15.2
if($LASTEXITCODE){throw "Tool installation failed"}
Push-Location core
try {
 py ../compile.py $Blood "$dir\tools\ziglang\zig.exe" ../core.dll
 if($LASTEXITCODE){throw "Core compile failed"}
} finally { Pop-Location }
./package.ps1 -Runtime build\runtime
