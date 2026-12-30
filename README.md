# Blood Launcher

**Power in every drop.** Windows x64 development preview 0.1.0 for Minecraft Java Edition.

Run **Blood Launcher.exe** from the extracted folder. Keep the runtime, UI and DLL beside it. Requires Windows 10 or 11, .NET Framework and Edge WebView2. The launcher is unsigned and independent of Mojang and Microsoft.

### Start here

* Click Configure or navigate the sidebar. Drops catch on panel edges. Play sends a larger wave. Blood Studio controls HUD droplets, splash intensity, viscosity, colors and pressure iterations. Preview fluid isolates the background. Esc returns, Ctrl+B toggles navigation, F11 toggles fullscreen.
* Instances starts with a local 1.21.1 profile. Choose Edit → Load official versions. Leave Java blank for the managed runtime when supplied by the game metadata. Install / repair can use substantial disk space. Monitor progress in Downloads.
* Accounts requires **an approved Minecraft API Microsoft public client ID** with the desktop redirect `http://localhost:48731/` for personal accounts. The system browser handles login. The build does not include a registered client ID. Play needs a verified account.
* Select a compatible loader before browsing Mods. Modrinth search uses your game version. The first matching version and required mod dependencies are used. Packs create separate instances with restricted overrides. Mods run with your Windows privileges and can access the game's session. Only install trusted projects.
* Backups capture instance files, excluding shared assets and launcher configuration. Each profile has one backup slot. Restore creates a separate copy.

### Storage and updates

Settings, an encrypted refresh token, caches, backups and worlds reside under `%LOCALAPPDATA%\BloodLauncher`. Sign out to remove the token. Update by extracting the new package into a fresh folder while the launcher is closed. The portable folder can be removed independently of saved worlds. No automatic updater runs.

Theme export writes `Blood-Studio.json` in the data folder, replacing the previous export. The schema is a JSON object with `schema` set to 1. Colors are hex RGB strings, toggles are booleans and numeric controls use the bounds in ui/app.js. Unknown fields are ignored. Import previews changes until Save theme. Themes contain no scripts.

### Build from source

Use Windows x64, PowerShell 7, Python with pip via py, the .NET Framework 4.x compiler and WebView2. Unpack [Blood 0.0.28 for Windows](https://github.com/anomalyco/blood/releases/tag/v0.0.28). Its archive SHA256 is `096ab95093b94792736121437f43f5eed7a240d14030196c126db79dd1f6aa0b`. From a clean checkout run

```powershell
./build.ps1 -Blood C:\tools\blood\bin\blood.exe
./dist/Blood/runtime/python.exe -c "import sys,os,runpy;sys.path.insert(0,os.getcwd());runpy.run_path('tests.py',run_name='__main__')"
./dist/Blood/runtime/python.exe ./dist/Blood/app.py --debug
Start-Process -FilePath './dist/Blood/Blood Launcher.exe' -ArgumentList '--smoke' -Wait
```

The build pins CPython embedded 3.12.10, Zig 0.15.2 and requirements.txt. Use a fresh build and dist directory when changing dependencies. Smoke mode writes report.json, home.png and fluid.jpg under smoke-data, isolated from normal saves. Release uses an optimized C# bootstrap and compiled native policy DLL. Debug enables WebView2 developer tools. See [progress and limitations](PROGRESS.md).

The runtime includes CPython and library notices in runtime and Lib/site-packages distribution metadata. [minecraft-launcher-lib 8.0](https://minecraft-launcher-lib.readthedocs.io/en/latest/) provides metadata, installation, loaders, command building and Microsoft protocol support. [Modrinth](https://docs.modrinth.com/api/) provides project data and files. No game binaries, branded game artwork or Microsoft credentials are distributed.
