# IMPLEMENTATION STATUS — LeDatHPet V2

## Wave 2 · Engine V2, Studio Generator SDK & LeDatHPet Smoothness · 2026-12-26

- **PASS** · **Java Engine + CLI + Paper (`D:\AiModelGenerator`)**:
  - Added 3-tier LOD (`full` / `base` / `far`, `CompiledModel.computeBindBounds()`), `AnimationClip.Interpolation` (`LINEAR`, `SMOOTHSTEP`, `CATMULLROM` Fritsch-Carlson monotone cubic Hermite with zero plateau overshoot, `EASE_IN_OUT`, `STEP`), quintic smootherstep `ClipPlayer.blendPoses()`, loop-safe `advanceWithEvents()`, `canonicalClipAlias()`, hardened `LdpetArchive` (v1+v2 manifests, PNG magic+512 KiB validation, 120x zip-bomb guard, case-collision rejection, atomic `.tmp` writes), `ModelQualityValidator` (canonical OBB/coplanar/seam/static-bone/0..100 quality scoring), upgraded `DisplayCli` (`validate [--strict] [--json]`, `inspect --json`, `pack`), and balanced `try..finally` `WrapperPlayServerBundle` + `PlayerQuitEvent`/`PlayerChangedWorldEvent` cleanup in `engine-paper`.
  - Command: `.\gradlew.bat test :engine-paper:build :engine-tools:installDist --no-daemon --max-workers=2` → **PASS (`21/21` JUnit 5 tests, 0 failures, 0 errors, 0 skipped)** across `ClipPlayerEasingAndEventsTest` (4), `ClipPlayerTest` (3), `CompanionMotionTest` (1), `LdpetArchiveSecurityTest` (5), `LdpetArchiveTest` (1), `LodThreeTierTest` (1), `ModelQualityValidatorTest` (2), `TransformTest` (4).
- **PASS** · **Parametric Creature Generator SDK & LDPet Studio (`studio/`)**:
  - Added `studio/tools/creature-generator.mjs` (CLI/SDK with 6 archetypes, 8 palettes, automatic coplanar face resolution, 3-tier LODs, 32-keyframe quintic 4-beat `idle`/`glide`/`roar` clips) and browser-safe `studio/src/generator.ts` integrated into `studio/src/main.ts` alongside 3-tier `FULL/BASE/FAR` LOD toggle, monotone Hermite + quintic crossfade preview, and upgraded `studio/src/qa.ts` (coplanar z-fighting detector + 0..100 score).
  - Generated & strictly verified showcase `.ldpet` archives:
    - `assets/archives/astral_kirin.ldpet` (`is7mc:astral_kirin`, 25 bones, `147/86/30` parts, 3 clips, `check-ldpet.mjs` 75/75 frames PASS, `engine-tools validate --strict --json` **score=100**, `0` static, `0` seam, `0` coplanar, `0/0` detached, contentHash `9c4ee5698fab29cdff71e4dbe6c673e606726efdb654fcdb70e709adf509adde`).
    - `assets/archives/obsidian_wyvern.ldpet` (`is7mc:obsidian_wyvern`, 17 bones, `98/53/22` parts, 3 clips, `check-ldpet.mjs` 75/75 frames PASS, `engine-tools validate --strict --json` **score=100**, `0` static, `0` seam, `0` coplanar, `0/0` detached, contentHash `ae084000f468c451238a44a7bb93da4866c25f5e7ff47bab3bd8e99213debbbc`).
  - Commands: `npm run test --prefix studio` (`tsc --noEmit`) PASS; `npm run build --prefix studio` (`tsc -b && vite build`) PASS; `engine-tools validate assets/archives` PASS across all 51 archives.
- **PASS** · **LeDatHPet Runtime & 27 Model Pack Sync**:
  - Synced all 27 upgraded 32-keyframe quintic `.ldpet` models from `LeDatHPet-Platform/tools/ldpet-v4/` (27/27 `check.py` PASS) to `assets/archives/`.
  - Upgraded `LeDatHPet-Platform` (`LeDatHPet-4.17.1-runtime-api.jar`, SHA-256 `b0079c057c2ff72c25838770a9f260e0cac7dcf3ef9725f1cd546dc7e2bf3480`, `71/71` targeted Gradle tests + `verifyProductionJar` PASS) with Fritsch-Carlson monotone cubic Hermite translation/scale, Shoemake SQUAD quaternion splines, quintic smootherstep crossfades, adaptive blend timings, blend-preserving `switchLod()`, curiosity head-roll gaze, and exception-safe `cancelBundle()`.
- **NOT RUN** · Live multi-client Paper 1.21.11 FPS/MSPT stress test on updated Wave 2 artifacts (no live staging client attached during headless build; all visuals verified via MC 1.21.11 software rasterizer multi-angle proof sheets and animated GIFs).

## Boss Tinh Long bằng Display · 2026-12-22

[Thông số và lệnh](docs/TINH_LONG.md) · [Ảnh preview](docs/images/tinh_long/showcase.png)

Bản dựng lại thứ hai: dáng, cánh, chân IK và toàn bộ chiêu đều mới.

- **PASS** · `engine-tools validate` đạt: 116 xương, 559 khối, 8 clip, seam 0.
- **PASS** · Engine Java (`ClipPlayer` + `evaluateDisplays`) tính mọi tư thế 10 Hz của 8 clip, khớp trình preview trong 6e-6 block.
- **PASS** · `check-display-motion.mjs` trên bản chỉ có thân (bỏ 72 khối hiệu ứng), cả `full` và `base`: `idle`, `glide`, `roar`, `breath`, `meteor`, `nova`, `array` và chuyển tiếp giữa mỗi chiêu với `idle`/`glide`.
- **FAIL** · Cùng phép thử khi chuyển `idle` → `spawn`: vài mảnh viền cánh tách ra vì thân bị kéo xuống 10 block trong 0,35 giây. Riêng clip `spawn` đạt ở 5 và 10 Hz. Cách dùng: chạy `spawn` ngay khi tạo boss.
- **NOT RUN** · Paper, client Java, FPS, nhiều người xem, chuyển trực tiếp giữa hai chiêu. Ảnh và video là preview three.js, không phải ảnh trong game.
- **Lưu ý** · 559 khối vượt ngân sách mặc định 256; khoảng 5.000–5.300 gói metadata/giây mỗi người xem ở `full`.

## Ba pet thủy sinh · 2026-12-22

[Kế hoạch](plans/261222-1351-aquatic-pets/plan.md) · [Ảnh trước và sau trong Minecraft](docs/images/aquatic.png) · [Thông số và lệnh kiểm tra](docs/COMPANIONS.md)

- **PASS** · Ba vòng dựng hình và xem lại. `model_craft_check.py --kind pet --target 1.21.11` chạy trên dữ liệu khối, xương và keyframe quy đổi, không kiểm tra ZIP trực tiếp. Không có mục FIX. Các mục LOOK gồm số khối cao, góc xoay và thiếu mặt phẳng trong suốt. Ba mẫu dùng block vanilla có độ dày dương.
- **PASS** · `node studio/tools/check-display-motion.mjs` kiểm tra 4.340 mẫu chuyển động của ba pet ở cả hai mức chi tiết. Đã sửa lỗi rời gốc vây cá xiêm ở mức base. Java 21 chạy lại 9 test với `gradlew.bat :engine-core:test --offline --rerun-tasks`. CLI validate đạt trên cả ba archive.
- **PASS** · Một client Java vanilla 1.21.11, Paper 132, PacketEvents 2.11.2. Chụp bản cũ, base mới và full mới từ cùng vị trí. Quay 10 giây mỗi mẫu full. Chỉnh lại góc phô đuôi và độ cao đèn mồi sau lượt đầu, sau đó quay lại. Cả hai lần kết thúc với 0 instance, 0 display ảo và không thấy BlockDisplay hay ItemDisplay thật.
- **NOT RUN** · Tải nhiều người, FPS và kiểm tra fallback trên hệ thống gameplay. Tổng số display của ba mẫu tăng từ 321 lên 332 ở full và từ 155 lên 171 ở base.

## Tinh chỉnh 24 pet · 2026-12-21

[Kế hoạch](plans/261221-0949-companion-polish/plan.md) · [24 ảnh trong game](docs/images/companions.png) · [Tái lập phép thử](docs/COMPANIONS.md)

- **PASS** · Giữ nguyên ID, số khối và xương. Chỉnh tỷ lệ thân, chân, sải cánh và đuôi. Giảm tốc ở đầu và cuối động tác một lần. Đổi chu kỳ chim ruồi để tránh lấy mẫu trùng pha. Kiểm tra nhịp cánh ở 5 và 10 Hz.
- **PASS** · [Kết quả theo mẫu](docs/images/minecraft-1.21.11/refined-motion.txt) gồm ID, số xương, full, base, số clip, số tư thế 10 Hz, chuyển clip cả hai nhịp và tư thế 5 Hz. Tổng 32.210 mẫu cho 24 pet, 34.790 khi tính thêm hai bản Thanh Long. Mỗi lần kiểm tra cả hai mức chi tiết. Chuyển clip dùng thời gian trộn 0,35 giây trong phép mô phỏng.
- **PASS** · Java 21, `gradlew.bat :engine-core:test --offline --rerun-tasks`, `:engine-paper:build`, `:engine-tools:installDist`. Studio từ bản công khai chạy `npm ci` và `npm run build` thành công sau khi tải gói Vite thiếu trong cache. Vite cảnh báo gói JavaScript vượt 500 kB.
- **PASS** · 5 góc Studio cho mỗi pet và Jade Classic. Chụp 24 mẫu full trên Paper 1.21.11 build 132, PacketEvents 2.11.2 và một client vanilla. Chụp lại Hươu Lá Thu để giữ trọn sừng. Bốn video mới dài 11 giây, 1280 × 720. Kết thúc còn 0 instance, 0 display ảo, truy vấn thế giới không thấy BlockDisplay hay ItemDisplay.
- **NOT RUN** · Đo FPS, tải nhiều người, kiểm tra thị giác mọi chuyển tiếp và triển khai máy chủ đang vận hành. Các ảnh ở các mục trước đây ghi lại phiên bản tương ứng.

## Tạo hình riêng và bộ Giáng sinh · 2026-12-21

[Kế hoạch](plans/261221-0615-pet-rigs/plan.md) · [Ảnh Java 1.21.11](docs/images/minecraft-1.21.11/winter.png) · [Thông số](docs/COMPANIONS.md)

- **PASS** · 22 mẫu được sửa hình học và động tác. Mỗi mẫu có ba clip. Hai mẫu mùa đông có 42 và 169 khối ở mức full.
- **PASS** · Java 21, `gradlew.bat test :engine-paper:build --max-workers=1 --offline --rerun-tasks` chạy lại 9 test, 0 lỗi. Lần đầu thiếu Jackson trong cache, đã tải qua Gradle rồi chạy lại ngoại tuyến.
- **PASS** · `node studio/tools/check-display-motion.mjs` trên hai bộ ở 10 Hz và 5 Hz. Bản đầu bị hở gốc ria gấu mèo ở 5 Hz. Sau chỉnh sửa, cả hai mức chi tiết đều qua kiểm tra. Các cột cuối là số mẫu trong clip 10 Hz, chuyển clip trên rồng và trong clip 5 Hz.
- **PASS** · Đã chụp 47 mẫu riêng biệt trên Paper 132 với một client Java vanilla và plugin thử nghiệm. Hai clip mùa đông 11 giây mỗi clip. Sau khi xóa còn 0 display ảo và truy vấn thế giới không thấy BlockDisplay hay ItemDisplay. Ảnh gấu mèo có trước lần sửa ria cuối.
- **NOT RUN** · FPS client, tải đông người, kích hoạt bản chờ cập nhật và cấp pet trên máy chủ thật. Các ảnh dưới mục lịch sử là phiên bản trước.

> Cập nhật 2026-12-21. AGENTS.md và plan.md V2 đã được đọc đầy đủ. Đây là báo cáo của bản tích hợp đang phát triển.

## Animation trong game và bộ pet · 2026-12-20

Đã dựng thêm 22 mẫu riêng ngoài Jade Dragon và 19 mẫu có sẵn trong workspace. Paper 1.21.11 build 132 và PacketEvents 2.11.2 chạy trên loopback. Lần thử đầu **FAIL** ở client, dù server đếm được 190 ID ảo. Đã sửa kiểu tham số từ `Object` sang `PacketWrapper<?>` để chọn hàm mã hóa gói của PacketEvents. Đã sửa thêm trạng thái mặc định của bone_block và ochre_froglight sau khi client thiếu sừng, móng và mắt.

`node studio/tools/check-display-motion.mjs` mô phỏng nội suy giữa hai đích cách nhau hai tick. Kiểm tra kết nối bản đầy đủ và nhóm base ở hai đầu cùng ba thời điểm giữa mỗi khoảng. **PASS** cho 22 pet × 390 mẫu, Jade Dragon 190 khối × 370 mẫu và bản 154 khối × 390 mẫu. Hai khoảng liên tiếp có chung một điểm biên. Mô phỏng chưa tính độ trễ mạng và sai số làm tròn của client.

### Minecraft Java 1.21.11 · 20–21/12/2026

- **PASS** · `.\gradlew.bat --offline test :engine-paper:build :engine-tools:installDist --max-workers=1` với JDK 21, 9 test core. JAR SHA-256 bên dưới.
- **PASS** · [24 mẫu chụp trong game](docs/images/minecraft-1.21.11/showcase.png). Một client vanilla trên máy thử, lần lượt từng mẫu full. Mỗi pet mới có ba clip và 70–151 khối. Các loài cùng nhóm dùng chung cấu trúc xương. Chỉ xác nhận hình tĩnh trong game cho 22 pet mới.
- **PASS** · [Thanh Long 190 khối](docs/images/minecraft-1.21.11/coiled.mp4) · [Jade Classic 154 khối](docs/images/minecraft-1.21.11/classic-motion.mp4). Không thấy đốt thân tách rời trong các khung hình đã xem. Chưa loại trừ khe ở mép ngoài, góc khuất hoặc khi mạng trễ.
- **PASS** · [Kết quả mô phỏng](docs/images/minecraft-1.21.11/motion.txt) theo thứ tự ID, số xương, full, base, số clip, mẫu trong clip, mẫu đổi clip. Mỗi rồng thêm 480 mẫu từ 6 hướng đổi clip × 4 thời điểm × 4 khoảng × 5 mẫu. [Cách chạy](docs/COMPANIONS.md).
- **PASS** · [Trích log server](docs/images/minecraft-1.21.11/server-extract.txt). Chạy hai lệnh dưới đây khi có rồng ảo. Xóa các mẫu xong còn 0 instance và 0 display ảo.
- **FAIL** · Độ mượt liên tục suốt bản quay 190 khối. Mỗi file 1280×720, 780 frame trong 26 giây. Kiểm tra bản ghi gốc bằng `ffmpeg -i video.mp4 -vf scale=320:-1 -f framemd5 frames.txt`. Từ frame 23 có 48 frame liên tiếp trùng nhau. Classic có 780 frame liên tiếp khác nhau. Không suy ra FPS thật từ tốc độ mã hóa. TPS trung bình một phút sau hai lần quay là 19,8 và 19,4. Đã gặp timeout và cảnh báo watchdog trên máy thử, kể cả khi nạp client. Chưa xác định nguyên nhân từng lần khựng.
- **NOT RUN** · Benchmark B0–B8, nhiều người xem, tự đổi LOD, theo chân người chơi và so từng khung với Studio.

```text
execute unless entity @e[type=minecraft:block_display] run say QA_ZERO_BLOCK
execute unless entity @e[type=minecraft:item_display] run say QA_ZERO_ITEM
```

## Lịch sử · Jade Dragon 154 khối trước khi đổi ID thành jade_classic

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
| 0 Foundation | PARTIAL | Paper 132, Java 21, PacketEvents 2.11.2. |
| 1 Integrated packet slice | PARTIAL | Virtual blocks and zero real displays verified. Studio calibration export through live client pending. |
| 2 Animation/polished pet | PARTIAL | Jade playback and crossfade verified. Full state machine pending. |
| 3 Authoring/reload | PARTIAL | CLI pack/inspect/validate, Studio export, plugin transactional-safe archive read path started. Full invalid-reload regression and SDK atomic ops NOT RUN. |
| 4 Scale/LOD | PARTIAL | Manual base/full and dirty transforms. Culling and benchmarks pending. |
| 5 Compatibility | PARTIAL | One Paper + Java client pair only. |
| 6 Release | PARTIAL | Local test bundle with plugin and 24 assets. Full release pending. |

## Verified commands

```text
:engine-core:test                 PASS (9 tests)
:engine-paper:compileJava         PASS
:npm run build --prefix studio    PASS
CLI pack articulated_arm          PASS
CLI pack emberfox                 PASS
CLI inspect emberfox.ldpet        PASS
CLI validate sky_dragon.ldpet      PASS
CLI validate jade_dragon.ldpet      PASS
Studio browser smoke import/key/export PASS
```

Plugin JAR `engine-paper/build/libs/IS7DisplayEngine-0.1.0.jar` SHA-256 `6548DE94FD6823F7D56253C873E03B78FBAC3D0322B9B50318849A2116ADC07F`.

The archive inspection output verified `manifest.json`, `model.json`, model id `is7mc:emberfox`, and deterministic content hash `5211a8603a0555f7115556c93b1845b1fcf7157e242c2fc8f9a61868a37df012` for the current generated sample.

## Current files

- `engine-core/.../LdpetArchive.java` — bounded ZIP reader/writer.
- `engine-paper/.../PacketDisplayRenderer.java` — virtual spawn/metadata/destroy packets only.
- `engine-paper/.../LeDatHPetPlugin.java` — `.ldpet` model directory, commands and lifecycle.
- `studio/src/main.ts` — actual Three.js editor and ZIP exporter.
- `assets/archives/*.ldpet` — real generated sample archives.
- `docs/STUDIO.md`, `docs/SDK.md`, `docs/PACKET_PROTOCOL.md`, `docs/PERFORMANCE.md`, `docs/COMPATIBILITY.md`.

## Blockers and risks

1. Single viewer, local staging only.
2. ItemDisplay and interoperability with other packet plugins remain unverified.
3. Motion runs at a fixed root. Automatic LOD and packet budgets remain pending.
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

Repeat with Studio calibration export and multiple clients. Measure client frame times, packet rates and server tick percentiles under controlled load.

## TuTien · Sơn Hải Linh Đồ

- 20 linh thú từ `pet_07` tới `pet_26` giữ bộ xương và clip theo loài, có tạo hình pháp khí gắn theo xương. Ba bộ xương hình người mới dùng `pet_29`, `pet_30`, `pet_31`. Tạo lại 23 archive bằng `python studio/tools/tutien-relics.py`.
- PASS — `node studio/tools/check-ldpet.mjs assets/tutien/<model>.ldpet` trên 23 archive, 25 thời điểm cho mỗi clip idle/glide/roar, kiểm tra liên kết OBB ở base và full.
- PASS — TuTienCore candidate tìm đủ 31 ID, kiểm tra danh sách pet thường, huyết mạch, hai LOD và lấy pose từ renderer của TuTien qua 25 rig. Bài thử Java tại `build/tutien-relics/RelicsTest.java`.
- PASS — Paper 1.21.11 build 132 + vanilla client cùng phiên bản trên loopback, spawn 23 model bằng engine, remove và kiểm tra tổng số Display thật bằng 0. Ba hộ linh đã được chụp và quay lại sau khi sửa khớp cổ. [Ảnh trong game](docs/images/tutien-linh-do.jpg). Tạo lại bảng ảnh bằng `python studio/tools/tutien-showcase.py` từ các PNG client ở `build/tutien-relics/`.
- PASS — đọc lại qua SFTP TuTien tại `plugins/update/TuTienCore.jar`, SHA-256 `dc2262cbfe52180ef22fe9ccb427db098b6c2f5c717344eed57d35c404b6a8d7`. Bản chờ cũ ở `ldpet-tutien-relics-20261222-074459/TuTienCore-queued.jar`.
- NOT RUN — xác nhận trên production sau restart, đo FPS/MSPT khi có nhiều người chơi.
