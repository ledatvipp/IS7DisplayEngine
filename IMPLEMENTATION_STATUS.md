# IMPLEMENTATION STATUS — LeDatHPet V2

> Cập nhật 2026-12-20. AGENTS.md và plan.md V2 đã được đọc đầy đủ. Đây là báo cáo của bản tích hợp đang phát triển.

## Jade Dragon · 2026-12-20

Mục tiêu theo ảnh mẫu — dài khoảng 3 block, đầu lớn, sừng phân nhánh, ngực hạ thấp, lưng uốn chữ S, bốn chân có móng, quạt đuôi vàng. Dùng tám vật liệu trong ảnh, dưới 180 khối. Kiểm tra phần thân và bụng nối sát qua idle, glide, roar, so sánh các góc Studio, kiểm tra ZIP bằng CLI và xác minh phép xoay quanh tâm BlockDisplay. Kiểm tra client riêng phụ thuộc máy chủ staging.

| Kiểm tra | Kết quả |
|---|---|
| `node studio/tools/jade-dragon.mjs` | PASS · 27 xương, 154 khối, 3 clip. Dài 3,157 và cao 1,085 block ở tư thế nghỉ. |
| `node studio/tools/check-jade-dragon.mjs` | PASS · 291 tư thế trong cả nhóm base 98 khối và bản đủ chi tiết. Kiểm tra giao hộp theo hướng xoay, hai dải thân và tư thế ở biên clip. |
| Studio → Export → mở lại → CLI validate | PASS · cùng ID và số lượng. Kiểm tra liên kết chạy lại trên file export. [Góc chéo](docs/images/jade-dragon-studio-iso.png) · [Nhìn ngang](docs/images/jade-dragon-studio-side.png) · [Video](docs/images/jade-dragon-studio.mp4) |
| `npm run test --prefix studio`, `npm run build --prefix studio` | PASS · Vite cảnh báo chunk lớn hơn 500 kB. |
| `.\gradlew.bat --offline test :engine-paper:build :engine-tools:installDist` | PASS · 6 test core, gồm đối chiếu 8 góc của block với cả hai kiểu origin. Chưa có test tự động của Paper. |
| Java 1.21.11 trong game | BLOCKED · chưa có cặp server staging và client kiểm thử được xác nhận cho dự án. Chưa xác minh packet, hình ảnh, số entity thật hoặc hiệu năng trong game. |

Video ghi 156 khung từ timeline Studio ở bước 50 ms, 1330 × 696, phát 20 hình/giây. Đây là tốc độ xuất video. Chưa đo FPS của client. Xem [cách dựng lại](docs/STUDIO.md) và [quy ước biến đổi](docs/COORDINATES.md). SHA-256 của `assets/archives/jade_dragon.ldpet` là `3C9B173561F508B85B5573C31A55E16386F1C2BB4697E75CAAE1133B04891599`.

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
:engine-core:test                 PASS (6 tests)
:engine-paper:compileJava         PASS
:npm run build --prefix studio    PASS
CLI pack articulated_arm          PASS
CLI pack emberfox                 PASS
CLI inspect emberfox.ldpet        PASS
CLI validate sky_dragon.ldpet      PASS
CLI validate jade_dragon.ldpet      PASS
Studio browser smoke import/key/export PASS
```

Plugin JAR `engine-paper/build/libs/IS7DisplayEngine-0.1.0.jar` SHA-256 `F60A28EAD92C169FB0BF607BA553B1984C1C497D94209852CD276DF802F4AC52`.

The archive inspection output verified `manifest.json`, `model.json`, model id `is7mc:emberfox`, and deterministic content hash `5211a8603a0555f7115556c93b1845b1fcf7157e242c2fc8f9a61868a37df012` for the current generated sample.

## Current files

- `engine-core/.../LdpetArchive.java` — bounded ZIP reader/writer.
- `engine-paper/.../PacketDisplayRenderer.java` — virtual spawn/metadata/destroy packets only.
- `engine-paper/.../LeDatHPetPlugin.java` — `.ldpet` model directory, commands and lifecycle.
- `studio/src/main.ts` — actual Three.js editor and ZIP exporter.
- `assets/archives/*.ldpet` — real generated sample archives.
- `docs/STUDIO.md`, `docs/SDK.md`, `docs/PACKET_PROTOCOL.md`, `docs/PERFORMANCE.md`, `docs/COMPATIBILITY.md`.

## Blockers and risks

1. No isolated Paper/Purpur 1.21.11 server and client pair was identified for this project. Live packet behavior and visual correctness remain BLOCKED.
2. PacketEvents is compile-tested only. Runtime plugin wiring, protocol serializer behavior and client compatibility need a real server.
3. The renderer sends static bind-pose metadata at spawn. Per-viewer LOD and animation pose packets are pending.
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
