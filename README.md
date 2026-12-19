# LeDatHPet · LDPet Studio ✨

![Ember Fox](docs/images/emberfox.svg)

LeDatHPet là ecosystem tạo pet 3D animated cho IS7MC. V2 dùng **`.ldpet` ZIP + JSON**, renderer Java **100% PacketEvents virtual Display Entity**, và một Studio/SDK/plugin tích hợp cùng contract.

> ⚠️ Repository đang ở integrated vertical slice. Các gate cần Minecraft server/client thật được đánh dấu minh bạch trong [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md).

## 🧭 Kiến trúc

![Architecture](docs/images/architecture.svg)

- `engine-api` — contract vector, quaternion, transform, model, animation
- `engine-core` — compiler, FK math, clip player, ZIP+JSON archive validator
- `engine-paper` — plugin LeDatHPet và PacketEvents virtual renderer
- `engine-tools` — CLI validate, inspect, pack
- `studio` — Three.js local editor và `.ldpet` exporter

## 🚀 Build

### Java

```powershell
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-21'
.\gradlew.bat clean test
.\gradlew.bat :engine-paper:build
```

### Studio

```powershell
npm install --prefix studio
npm run build --prefix studio
npm run dev --prefix studio
```

## 📦 Asset `.ldpet`

Archive bắt buộc có:

```text
manifest.json
model.json
```

.\engine-tools\build\install\engine-tools\bin\engine-tools.bat validate assets\archives\jade_dragon.ldpet

```powershell
.\gradlew.bat :engine-tools:installDist
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat pack assets\models\emberfox.json assets\archives\emberfox.ldpet
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat validate assets\archives\emberfox.ldpet
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat validate assets\archives\sky_dragon.ldpet
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat validate assets\archives\jade_dragon.ldpet
```

Archive loader chặn path traversal, duplicate entry, file mở rộng quá giới hạn, entry ngoài JSON và zip expansion vượt 16 MiB.

## 🎨 Studio

Mở Studio bằng `npm run dev --prefix studio`. Editor có hierarchy bone → part, import/export `.ldpet`, Three.js transform gizmo, camera preset Front/Side/Top/Iso, timeline playback và rotation keyframe cơ bản. File Studio export được dùng trực tiếp với CLI và plugin, không cần sửa Java hay build lại JAR.

### Ảnh chụp thật từ Studio

Các ảnh dưới đây được tải trực tiếp từ nút **PNG** trong viewport Three.js sau khi mở các sample `.ldpet`.

#### Concept trước khi dựng model

Sky Dragon được bắt đầu bằng một ảnh concept để khóa silhouette. Các điểm nối bắt buộc phải chồng mép gồm cổ → đầu, vai → cánh, thân → chân và thân → đuôi. Quả cầu sáng là hiệu ứng bay quanh pet, không phải bộ phận cơ thể.

![Concept Sky Dragon liền khối](docs/images/sky-dragon-concept.png)

#### Jade Dragon block-display sample

![Jade Dragon concept sheet](docs/images/jade-dragon-concept-sheet.png)

Jade Dragon được dựng theo sheet tham chiếu với thân rồng nhiều đốt, đầu sừng và râu, bốn chân, bụng sáng, đuôi vàng và palette vanilla emerald, green concrete, oxidized copper, smooth sandstone, gold, bone, black concrete và ochre froglight. Archive có 29 bones, 116 parts và hai clip idle/glide.

| Jade Dragon trong Studio | Jade Dragon side view |
|---|---|
| ![Jade Dragon Iso](docs/images/jade-dragon-studio-iso.png) | ![Jade Dragon side](docs/images/jade-dragon-studio-side.png) |

#### Kết quả Studio sau khi bám concept

Ảnh dưới đây là preview thật từ Studio sau khi import archive đã chỉnh. Thân và các khớp được thu gọn để không còn khoảng hở giữa các đoạn.

![Sky Dragon cohesive preview trong LDPet Studio](docs/images/sky-dragon-studio-cohesive.png)

Studio hiện dùng texture block vanilla Minecraft 1.21.11 cho blockState trong sample, gồm concrete, bone block, froglight, sea lantern và polished blackstone. Texture được lọc nearest để giữ đúng pixel art.

![Sky Dragon với texture block Minecraft trong LDPet Studio](docs/images/sky-dragon-studio-textured.png)

| Góc Iso | Góc Front |
|---|---|
| ![Ember Fox trong LDPet Studio, góc Iso](docs/images/emberfox-studio-iso.png) | ![Ember Fox trong LDPet Studio, góc Front](docs/images/emberfox-studio-front.png) |

| Sky Dragon, góc Iso | Sky Dragon, góc Front |
|---|---|
| ![Sky Dragon trong LDPet Studio, góc Iso](docs/images/sky-dragon-studio-iso.png) | ![Sky Dragon trong LDPet Studio, góc Front](docs/images/sky-dragon-studio-front.png) |

Tài liệu chi tiết nằm ở [`docs/STUDIO.md`](docs/STUDIO.md), [`docs/SDK.md`](docs/SDK.md) và [`docs/FORMAT.md`](docs/FORMAT.md).

## 🛰️ Packet-only plugin

Plugin yêu cầu PacketEvents 2.11.2 khi chạy. Copy JAR vào `plugins/LeDatHPet/`, đặt `.ldpet` vào `plugins/LeDatHPet/model/`, rồi dùng:

```text
/ldpet reload
/ldpet list
/ldpet spawn is7mc:emberfox
/ldpet stats
/ldpet remove <uuid>
```

Renderer chỉ gửi virtual spawn, metadata và destroy packet cho viewer. Source không gọi `World.spawnEntity`, không tạo Bukkit Display entity và không có real-entity fallback khi PacketEvents thiếu.

## ✅ Kiểm thử hiện tại

```text
:engine-core:test                 PASS
:engine-paper:compileJava         PASS
:npm run build --prefix studio    PASS
CLI pack + inspect .ldpet          PASS
```

Visual proof trên Minecraft Java 1.21.11, per-viewer LOD, packet ordering live, performance B0–B8, Folia, Purpur, Geyser và Bedrock hiện `BLOCKED` hoặc `NOT RUN` do môi trường chưa có server/client staging. Không coi compile là bằng chứng rendering.

## 📚 Tài liệu

- [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md)
- [`docs/PACKET_PROTOCOL.md`](docs/PACKET_PROTOCOL.md)
- [`docs/ANIMATION.md`](docs/ANIMATION.md)
- [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md)
- [`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md)
- [`plan.md`](plan.md)

## 📄 License

Chưa chốt license pháp lý. Asset mẫu trong repo là nội dung nguyên bản.
