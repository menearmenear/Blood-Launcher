# Development record · 0.1.0

## Architecture

Reviewed [anomalyco/blood](https://github.com/anomalyco/blood/tree/676f2ed4327de9d7175538e877e0c2da864c32f5) and tested the published x64 compiler 0.0.28 (905363dd). The [Windows notes](https://github.com/anomalyco/blood/blob/dev/docs/windows-bootstrap.md) identify experimental desktop support and require Clang, MSVC libraries and the SDK for normal native linking. Source inspection covered pkg/ui (native controls and animation), pkg/gpu (host abstractions and simulated test backend), std/sys/thread.blood (joinable threads), Windows ABI examples (C exports and callbacks), and [pkg/http](https://github.com/anomalyco/blood/tree/dev/pkg/http) (unaudited pre-alpha TLS warning).

The ordinary cdylib build failed here because clang.exe and the Microsoft C++ SDK were unavailable. Blood emitted 31 LLVM shards. compile.py extracts four stateless leaf functions with checked signatures, strips the private calling convention and uses Zig's LLVM frontend and lld-link to produce a CRT-free x64 DLL. This is compiler-specific. Recheck emitted signatures before upgrading. Blood supplies RAM policy, resolution and memory validation, graphics profile resolution and loader matching. Most of this build runs in Python, JavaScript and GLSL.

Launcher.cs starts an isolated embedded runtime and guards against duplicate launches. app.py serves inline local UI through pywebview on Edge Chromium with a limited command bridge. engine.py persists instance state, launches processes and streams filtered output. account.py uses PKCE, state verification, Windows DPAPI and Minecraft entitlement checks. content.py verifies SHA512, restricts pack paths and hosts, and resolves required Modrinth dependencies. Game downloads and native extraction use the pinned launcher library. Session arguments must be passed to Java and installed mods share that trust boundary.

ui/flow.js uses ping-pong half-float WebGL 2 textures with advection, divergence, Jacobi pressure iterations, gradient subtraction, curl forces and approximate viscosity. An optical pass combines procedural wet edges and beads with simulated density. ui/hud.js uses a transparent pointer-inert Canvas 2D layer. Airborne droplets integrate gravity and drag, collect at UI edges, form necks and detach. These are artistic approximations. Reduced motion stops the effects. ui/app.js draws the original pixel landscape and controls navigation.

## Verified here

* Nine tests passed covering native policy, profile changes, theme persistence and corrupt-state recovery, backup restoration, path rejection, checksum mismatch, mocked dependency resolution, denied entitlement, credential protection, bad versions and launch arguments.
* Live Mojang manifest and SHA1-verified 1.21.1 metadata resolved to Java 21 and produced a 38-element launch command with test inputs. Live Fabric resolution returned 0.20.1. Modrinth search returned Sodium for Fabric 1.21.1. No game ran with test inputs.
* The Windows x64 executable opened in WebView2. All 12 screens fit horizontally. A simulated Configure click opened the editor and created foreground droplets. Reduced motion cleared effects. A forced missing context selected static fallback.
* One packaged smoke sample recorded 2.50 seconds from Python entry to bridge readiness, 587,563,008 bytes of summed working sets including child processes, 60 FPS sampled at 128² and 0.4 ms CPU submission time. Shared memory may count multiple times. Measurements include test capture support, exclude bootstrap time and do not measure GPU time. Rates varied across runs. Long-term idle consumption, hardware coverage and sustained game performance are unmeasured. Low memory and steady 60 FPS remain targets.

## Open work

1. Verify an approved client ID and entitled account end to end. Exercise full game, loader and Java installs, real launches, modpacks, error recovery and game exit on clean Windows machines. Older versions may need user-provided Java. Packaging steps were exercised locally. The clean one-command rebuild needs independent testing.
2. Harden partial downloads, timeouts, cancellation, migrations, archive limits, dependency conflicts and diagnostic redaction. Backups and large packs need disk budgeting. Sign-in can take three minutes for the browser callback. Closing is blocked while tasks run. Check WebView2 memory, startup, frame pacing and idle costs.
3. Add account switching, server management, news, richer screenshots, per-instance hooks and JVM settings, full import/export, CurseForge with authorized access, update selection, layout editing and custom audio. Finish signed packaging and multi-platform verification.
4. Evaluate a broader native Blood implementation as the toolchain matures. Shader Lab and the optional Fabric companion are future work. This preview implements part of the original roadmap.
