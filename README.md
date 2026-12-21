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

Tải mẫu [Jade Dragon](assets/archives/jade_dragon.ldpet), [Sky Dragon](assets/archives/sky_dragon.ldpet) hoặc [Ember Fox](assets/archives/emberfox.ldpet). Chọn **Mở asset** trong Studio rồi chọn file `.ldpet`.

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

### 📸 Trong Minecraft Java 1.21.11

![22 pet và hai linh thú Giáng sinh chụp trong Minecraft](docs/images/minecraft-1.21.11/winter.png)

[Danh sách model và động tác](docs/COMPANIONS.md) · [Chim cánh cụt đưa thư](docs/images/minecraft-1.21.11/snow_postman.mp4) · [Tuần lộc Thiên Quang](docs/images/minecraft-1.21.11/winter_monarch.mp4)

Ảnh ghép từ client Java vanilla. Sau khi chụp, gốc ria gấu mèo được đưa sâu hơn vào mõm để giữ tiếp xúc ở 5 Hz.

**Xem video** · [Thanh Long 190 khối](docs/images/minecraft-1.21.11/coiled.mp4) · [Jade Classic 154 khối](docs/images/minecraft-1.21.11/classic-motion.mp4)

Mỗi video dài 26 giây. Xem góc ngang, dưới bụng và cận hàm. Đầu clip 190 khối có khoảng 1,6 giây lặp hình. [Kết quả kiểm tra](IMPLEMENTATION_STATUS.md) ghi rõ giới hạn khi đo.

#### 🐉 Jade Dragon · Thanh Long

[Thanh Long](assets/archives/jade_dragon.ldpet) có 32 xương, 190 khối và 22 đốt thân. [Bộ 22 pet](docs/COMPANIONS.md) kèm ID để thử trong game, số khối từng mức chi tiết và hướng dẫn kiểm tra chuyển động.

##### Jade Classic · phiên bản trong ảnh Studio

![Thanh Long trong Studio, góc ba phần tư](docs/images/jade-dragon-studio-iso.png)

[Mở ảnh mẫu](docs/images/jade-dragon-concept-sheet.png) · [Tải Jade Classic](assets/archives/jade_classic.ldpet) · [Xem ba chuyển động trong Studio](docs/images/jade-dragon-studio.mp4)

Thân uốn qua 17 đốt, bụng bằng sa thạch sáng, đầu có sừng phân nhánh, râu vàng và hàm chuyển động riêng. Mẫu dài khoảng **3,16 block**, cao **1,08 block** ở tư thế nghỉ. Bản chi tiết dùng 27 xương và 154 khối để giữ từng móng, răng và nhánh đuôi.

Chọn **Iso** để xem toàn thân hoặc **Side** để kiểm tra đường cong. Trong danh sách Animation, chọn clip có đuôi `_idle` (lơ lửng), `_glide` (lướt) hoặc `_roar` (gầm) rồi nhấn **▶**. Video trên được ghi từ timeline Studio.

![Đường cong của thân và đuôi nhìn ngang](docs/images/jade-dragon-studio-side.png)

[Chính diện](docs/images/jade-dragon-studio-front.png) · [Phía sau](docs/images/jade-dragon-studio-rear.png) · [Từ trên](docs/images/jade-dragon-studio-top.png) · [Dưới bụng](docs/images/jade-dragon-studio-bottom.png) · [Giao diện Studio](docs/images/jade-dragon-studio-editor.png)

#### Concept trước khi dựng Sky Dragon

Sky Dragon được bắt đầu bằng một ảnh concept để khóa silhouette. Các điểm nối bắt buộc phải chồng mép gồm cổ → đầu, vai → cánh, thân → chân và thân → đuôi. Quả cầu sáng là hiệu ứng bay quanh pet, không phải bộ phận cơ thể.

![Concept Sky Dragon liền khối](docs/images/sky-dragon-concept.png)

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

Đặt JAR engine và PacketEvents 2.11.2 trong `plugins/`, đặt `.ldpet` vào `plugins/LeDatHPet/model/` rồi khởi động server thử nghiệm. Dùng tài khoản có quyền `ldpet.admin`. Sau khi spawn, lùi ra vài block và thay `<uuid>` bằng mã vừa nhận. Lệnh `/ldpet reload` đọc lại thư mục model.

```text
/ldpet reload
/ldpet list
/ldpet spawn is7mc:jade_dragon full
/ldpet clip <uuid> glide
/ldpet clip <uuid> roar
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

Đã kiểm tra BlockDisplay trên Paper 1.21.11 build 132, PacketEvents 2.11.2 và một client Java vanilla. Chưa thử tự đổi LOD theo khoảng cách, tải B0–B8, Folia, Purpur, Geyser và Bedrock.

## 📚 Tài liệu

- [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md)
- [`docs/PACKET_PROTOCOL.md`](docs/PACKET_PROTOCOL.md)
- [`docs/ANIMATION.md`](docs/ANIMATION.md)
- [`docs/PERFORMANCE.md`](docs/PERFORMANCE.md)
- [`docs/COMPATIBILITY.md`](docs/COMPATIBILITY.md)
- [`plan.md`](plan.md)

## 📄 License

Chưa chốt license pháp lý. Asset mẫu trong repo là nội dung nguyên bản.
