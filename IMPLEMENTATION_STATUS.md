# IMPLEMENTATION STATUS — LeDatHPet V2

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
