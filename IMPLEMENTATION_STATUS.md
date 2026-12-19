# IMPLEMENTATION STATUS

> Cập nhật lần cuối: 2026-12-19. Repo bắt đầu từ `plan.md`, không có `AGENTS.md` hay mã nguồn sẵn trong thư mục làm việc.

## Môi trường đã xác minh

- Java 21: `C:\Program Files\Java\jdk-21` — dùng để build.
- Gradle 8.10.2 — tải từ Gradle distribution và chạy thành công.
- Paper API `io.papermc.paper:paper-api:1.21.11-R0.1-SNAPSHOT` — compile thành công.
- Git repo: **NOT RUN / chưa khởi tạo**.
- Paper server 1.21.11 và Java client: **BLOCKED**. API endpoint Paper distribution cho `1.21.11` trả HTTP 404 trong môi trường này, và không có client Minecraft để chụp ảnh hoặc ghi video.

## Phase checklist

| Phase | Trạng thái | Bằng chứng |
|---|---|---|
| 0 — Discovery/baseline | PARTIAL | `plan.md` đã đọc. Build scaffold, dependency và plugin metadata có. Thiếu server/client thật. |
| 1 — Model + Bukkit vertical slice | PASS (build/core), BLOCKED (in-game) | `:engine-core:test`, `:engine-paper:build`; source `DisplayEnginePlugin`. |
| 2 — Animation + Ember Fox | PARTIAL | `ClipPlayerTest` PASS, asset Ember Fox 43 parts/14 bones + idle/walk JSON. Chưa có ảnh game/transition capture. |
| 3 — AI pipeline + preview | PARTIAL | CLI `validate`, schema khởi đầu và examples đã có. Chưa có Three.js renderer/editor. |
| 4 — Full editor/IK | NOT STARTED | Chưa triển khai. |
| 5 — Optimization/PacketEvents | NOT STARTED | Chưa triển khai, chưa benchmark. |
| 6 — Compatibility/release hardening | NOT STARTED | Chưa test Folia, Geyser, Bedrock, Purpur matrix. |

## Những gì đã chạy

```text
:engine-core:test
  ClipPlayerTest > loopsAndInterpolatesRotation() PASSED
  TransformTest > cycleIsRejected() PASSED
  TransformTest > parentRotationMovesChild() PASSED
  TransformTest > oppositeQuaternionSlerpDoesNotFlip() PASSED

:engine-paper:build
  BUILD SUCCESSFUL
```

JAR SHA-256 cần chạy lại sau mọi thay đổi:

```powershell
Get-FileHash engine-paper/build/libs/IS7DisplayEngine-0.1.0.jar -Algorithm SHA256
```

## Vertical slice hiện có

- `engine-api` chứa contract bất biến cho vector, quaternion, transform, model và animation.
- `engine-core` parse JSON, giới hạn file 2 MiB, kiểm tra schema version, duplicate/cycle/missing parent, compile skeleton theo topological order, FK pose và clip loop.
- `engine-paper` spawn BlockDisplay/ItemDisplay, đặt `persistent=false`, cập nhật transform mỗi tick, dùng một scheduler chung, reload model/animation và cleanup toàn bộ entity khi disable/remove.
- `/is7display spawn is7mc:emberfox` chọn idle clip đầu tiên được khai báo trong model.
- Asset Ember Fox là thiết kế nguyên bản, không dùng model Marketplace hay server khác.

## Rủi ro và giới hạn trung thực

1. **Chưa có in-game evidence.** Không được coi README SVG là screenshot Minecraft.
2. **Renderer còn đơn giản.** Chưa có culling/LOD, packet backend, view-per-viewer, dirty tracking, socket, variant, bounds culling hay metrics.
3. **Validation chưa strict hoàn toàn.** JSON Schema là tài liệu khởi đầu, loader còn cho phép unknown fields.
4. **Không có plugin integration với LeDatPlatform.** Repo mới này là engine độc lập theo plan, chưa bịa API platform.
5. **Không claim Folia/Geyser/Bedrock.** Cần server/client thật và kiểm tra version riêng.

## Lệnh tái lập

```powershell
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-21'
.\gradlew.bat clean test
.\gradlew.bat :engine-paper:build
.\gradlew.bat :engine-tools:installDist
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat validate assets\models\emberfox.json
```

## Bước tiếp theo có điều kiện

- Có Paper/Purpur 1.21.11 server staging và Java client → spawn arm + Ember Fox, chụp sáu góc, quay idle/walk, kiểm tra entity cleanup.
- Sau visual gate → thêm state machine/follow anchor, LOD/visibility, benchmark B0–B6.
- Sau core contract ổn định → bắt đầu Three.js editor và Blockbench subset importer.


JAR SHA-256 (last full build): 4CCA2814449A2124CE2F30071DAD36F880AF9922FE1401BA21984351D44B59D7.
