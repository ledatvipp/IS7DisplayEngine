# IMPLEMENTATION STATUS — LeDatHPet V2

> Cập nhật 2026-12-19. AGENTS.md và plan.md V2 đã được đọc đầy đủ. Đây là báo cáo trung thực của integrated slice, không phải claim toàn bộ release gate đã PASS.

## Architecture decisions applied

- `.ldpet` là ZIP+JSON canonical archive.
- Java render path dùng PacketEvents virtual `BLOCK_DISPLAY` / `ITEM_DISPLAY` packets.
- Không còn Bukkit `Display` entity renderer. Source `engine-paper` không gọi `World.spawnEntity`.
- Studio, CLI, compiler và plugin dùng cùng model JSON contract.
- PacketEvents 2.11.2 là compile-only dependency và plugin yêu cầu `packetevents` khi chạy.

## Phase gates

| Phase | Status | Evidence |
|---|---|---|
| 0 Foundation | PARTIAL | Java 21, Gradle, Paper API, PacketEvents compile. Real staging server/client unavailable. |
| 1 Integrated packet slice | PARTIAL | `.ldpet` ZIP reader/writer, security test, PacketEvents packet renderer compile, Studio export/build. Live client and zero-world-entity proof BLOCKED. |
| 2 Animation/polished pet | PARTIAL | Core clip tests, concept-first Sky Dragon, Jade Dragon and Ember Fox archives. Studio imports bone hierarchies, reads array/object transforms, renders the cohesive overlap pass with bundled vanilla 1.21.11 block textures, plays embedded clips and writes basic rotation keyframes. Full mixer/state machine and live animation proof NOT RUN. |
| 3 Authoring/reload | PARTIAL | CLI pack/inspect/validate, Studio export, plugin transactional-safe archive read path started. Full invalid-reload regression and SDK atomic ops NOT RUN. |
| 4 Scale/LOD | NOT STARTED | No per-viewer LOD, visibility culling, dirty metadata or B0–B8 benchmark. |
| 5 Compatibility | NOT STARTED | No live Paper/Purpur/Folia/Velocity/Geyser/Bedrock matrix. |
| 6 Release | NOT STARTED | No release bundle or final visual acceptance. |

## Verified commands

```text
:engine-core:test                 PASS (5 tests)
:engine-paper:compileJava         PASS
:npm run build --prefix studio    PASS
CLI pack articulated_arm          PASS
CLI pack emberfox                 PASS
CLI inspect emberfox.ldpet        PASS
CLI validate sky_dragon.ldpet      PASS
CLI validate jade_dragon.ldpet      PASS
Studio browser smoke import/key/export PASS
```

Plugin JAR SHA-256 (last full build): `549EC0985E5E6F3728083C3F28130CCC547BC226E58AD18468BDAA667396E0E6`.

The archive inspection output verified `manifest.json`, `model.json`, model id `is7mc:emberfox`, and deterministic content hash `5211a8603a0555f7115556c93b1845b1fcf7157e242c2fc8f9a61868a37df012` for the current generated sample.

## Current files

- `engine-core/.../LdpetArchive.java` — bounded ZIP reader/writer.
- `engine-paper/.../PacketDisplayRenderer.java` — virtual spawn/metadata/destroy packets only.
- `engine-paper/.../LeDatHPetPlugin.java` — `.ldpet` model directory, commands and lifecycle.
- `studio/src/main.ts` — actual Three.js editor and ZIP exporter.
- `assets/archives/*.ldpet` — real generated sample archives.
- `docs/STUDIO.md`, `docs/SDK.md`, `docs/PACKET_PROTOCOL.md`, `docs/PERFORMANCE.md`, `docs/COMPATIBILITY.md`.

## Blockers and risks

1. No local Paper/Purpur 1.21.11 server and Java client are available. Packet metadata indices and visual correctness remain UNVERIFIED.
2. PacketEvents is compile-tested only. Runtime plugin wiring, protocol serializer behavior and client compatibility need a real server.
3. The renderer currently sends bind-pose metadata on a shared cadence. It lacks viewer LOD, dirty-state suppression and animation pose packets.
4. Studio has a working editable primitive scene, bone hierarchy, transform gizmo, import/export path and basic rotation keyframes. Undo/redo, LOD inspector, item preview and multi-angle evidence are incomplete.
5. `manifest.json` structure is validated for required presence and archive safety. Strict manifest capability migration and content cache invalidation are still pending.
6. `AGENTS.md` is user-provided working instruction and remains uncommitted. `plan.md` is user-modified V2 input and is preserved.

## Reproducible commands

```powershell
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-21'
.\gradlew.bat clean test
.\gradlew.bat :engine-paper:build
.\gradlew.bat :engine-tools:installDist
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat inspect assets\archives\emberfox.ldpet
npm install --prefix studio
npm run build --prefix studio
```

## Next verified milestone

Obtain an isolated Paper/Purpur 1.21.11 server with PacketEvents 2.11.2 and one Java client. Copy the Studio-exported `.ldpet` without rebuilding the JAR, spawn it, capture screenshots/video, inspect `/summon` entity count for zero render entities, and then implement LOD/dirty updates from measured packet traces.
