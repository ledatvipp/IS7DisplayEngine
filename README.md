# IS7 Display Engine — Engine hiển thị 3D cho Minecraft ✨

![IS7 Display Engine](docs/images/emberfox.svg)

**IS7 Display Engine** là engine mã nguồn mở dành cho các pet, crop, boss và vật thể hoạt ảnh trong hệ sinh thái Analytics / All Star của IS7MC. Engine ghép mô hình từ `BlockDisplay` và `ItemDisplay`, dùng asset JSON có version, skeleton xương, keyframe animation và renderer Bukkit. Không bắt buộc resource pack cho chế độ vanilla.

> 🎯 Mục tiêu của bản đầu tiên là một lõi nhỏ, kiểm chứng được và có thể mở rộng. Mọi claim về client thật, hiệu năng hay tương thích đều được đánh dấu bằng bằng chứng trong [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md).

## 🌟 Điểm nổi bật

- 🧱 **Mô hình data-driven** — tạo model mới bằng JSON, không cần viết Java class mới.
- 🦴 **Skeleton FK** — parent/child, pivot, quaternion, scale và transform theo cây.
- 🎞️ **Animation clip** — keyframe rotation/translation/scale, loop, nội suy quaternion slerp.
- 🪄 **Vanilla renderer** — BlockDisplay và ItemDisplay thật, `persistent=false`, cleanup khi plugin tắt.
- 🦊 **Asset mẫu Ember Fox** — 44 render parts, 14 bones, idle + walk clip nguyên bản.
- 🛡️ **Validation** — chặn file lớn, schema sai, cycle xương, parent thiếu, scale không hợp lệ.
- 🔧 **CLI local-first** — validate asset offline trước khi đưa vào server.

![Sơ đồ kiến trúc](docs/images/architecture.svg)

## 🚀 Cài đặt nhanh

### Yêu cầu

- Paper hoặc Purpur có API tương thích Minecraft Java `1.21.11`.
- Java 21 trở lên. Build đã được chạy bằng Java 21.
- Gradle Wrapper hoặc Gradle 8.10.2.

### Build

```powershell
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-21'
.\gradlew.bat clean build
```

JAR sau khi build nằm tại `engine-paper/build/libs/IS7DisplayEngine-0.1.0.jar`.

### Cài vào server staging

1. Tắt server staging.
2. Chép JAR vào thư mục `plugins/`.
3. Bật server và chờ log `IS7DisplayEngine enabled`.
4. Dùng quyền operator hoặc permission `is7display.admin`.
5. Chạy `/is7display list` rồi `/is7display spawn is7mc:emberfox`.
6. Xóa instance bằng `/is7display remove <uuid>`.

Plugin tự tạo `plugins/IS7DisplayEngine/models/` và `animations/` từ asset mẫu lần đầu bật. Chỉnh asset trong thư mục này rồi dùng `/is7display reload` để compile transaction đơn giản ở main thread. Bản hiện tại không tự xóa asset người dùng.

## 🎮 Lệnh và quyền

| Lệnh | Mục đích |
|---|---|
| `/is7display list` | Liệt kê model và instance đang quản lý |
| `/is7display spawn <model-id>` | Spawn model tại vị trí người chơi |
| `/is7display remove <uuid>` | Xóa toàn bộ display thuộc instance |
| `/is7display reload` | Đọc lại model và animation JSON |
| `/is7display help` | Hiện hướng dẫn ngắn |

Permission quản trị là `is7display.admin`, mặc định chỉ operator.

## 🧩 Asset JSON

Mô hình mẫu đầy đủ ở [`assets/models/emberfox.json`](assets/models/emberfox.json). Cấu trúc tối thiểu:

```json
{
  "schemaVersion": 1,
  "id": "is7mc:my_pet",
  "displayName": "My Pet",
  "units": "block",
  "basis": "engine_y_up_z_forward",
  "bones": [
    {"id":"root", "pivot":[0,0,0]},
    {"id":"head", "parent":"root", "pivot":[0,1,0]}
  ],
  "parts": [
    {"id":"body", "bone":"root", "type":"block",
     "blockState":"minecraft:orange_wool",
     "translation":[0,0,0], "scale":[0.5,0.5,0.8]},
    {"id":"eye", "bone":"head", "type":"item",
     "itemMaterial":"minecraft:amethyst_shard",
     "translation":[0,0,0.2], "scale":[0.2,0.2,0.2]}
  ]
}
```

### Quy ước transform

- Trục `+Y` hướng lên, `+Z` hướng trước, `+X` hướng phải.
- Quaternion dùng thứ tự `[x,y,z,w]` và được chuẩn hóa khi load.
- Pivot của bone là offset trong không gian local của parent.
- Part `CENTER` dùng origin `[-0.5,-0.5,-0.5]` để khớp khối đơn vị của BlockDisplay.
- Hệ số scale phải dương và hữu hạn.
- `type` hiện hỗ trợ `block`, `item`; `text` được giữ trong schema API và chưa render trong Bukkit adapter.

Animation dùng giây trong file, ví dụ [`assets/animations/emberfox_idle.json`](assets/animations/emberfox_idle.json). Key rotation nội suy bằng shortest-path quaternion slerp, không cộng dồn Euler.

## 🛠️ CLI validate

```powershell
.\gradlew.bat :engine-tools:installDist
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat validate assets\models\emberfox.json
```

Kết quả hợp lệ có dạng `PASS is7mc:emberfox bones=14 parts=44 animations=2`. Asset sai sẽ trả lỗi có đường dẫn field và dừng trước khi spawn.

## 🧪 Kiểm thử và bằng chứng

```powershell
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-21'
.\gradlew.bat :engine-core:test :engine-paper:build
```

Core hiện có test cho:

- parent rotation và parent-child composition;
- phát hiện cycle trong skeleton;
- quaternion `q` và `-q` khi slerp;
- clip loop và nội suy rotation.

Báo cáo phase, lệnh đã chạy, hash JAR và giới hạn môi trường nằm trong [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md). Ảnh SVG trong README là minh họa vector nguyên bản được tạo cho repo, không phải screenshot Minecraft.

## 🧱 Kiến trúc module

| Module | Vai trò |
|---|---|
| `engine-api` | Vec3, Quaternion, Transform, model/animation contracts |
| `engine-core` | JSON loader, semantic validation, compiler, matrix math, clip player |
| `engine-paper` | Plugin Paper, renderer Bukkit, commands, lifecycle cleanup |
| `engine-tools` | CLI validate offline |

## ⚡ Hiệu năng và giới hạn hiện tại

- Scheduler dùng **một task chung mỗi tick**, không tạo task riêng cho từng part.
- Mỗi part là một entity display nên số lượng part ảnh hưởng trực tiếp tới client/server.
- Bukkit renderer đang update transform mỗi tick cho instance đang sống. Chưa có packet renderer, LOD theo viewer, dirty tracking hay benchmark B0–B6.
- Chưa tuyên bố hỗ trợ Folia, Geyser/Bedrock, PacketEvents, Three.js editor hoặc IK.
- Không dùng display entity làm collision hoặc gameplay authority.

## 📁 Tài liệu

- [`plan.md`](plan.md) — master plan và acceptance gates.
- [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md) — trạng thái có bằng chứng.
- [`assets/schema/model.schema.json`](assets/schema/model.schema.json) — JSON Schema khởi đầu.
- [`docs/COORDINATES.md`](docs/COORDINATES.md) — quy ước tọa độ và origin.
- [`docs/FORMAT.md`](docs/FORMAT.md) — contract JSON và giới hạn an toàn.

## 📄 Giấy phép

Repo hiện chưa chốt license pháp lý. Hãy thêm license phù hợp trước khi phát hành công khai. Asset mẫu là nội dung nguyên bản của repo.

