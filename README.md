# LeDatHPet · LDPet Studio

![Thanh Long Jade Classic trong LDPet Studio, dựng từ 154 BlockDisplay](docs/images/cover.png)

Tạo pet từ các khối Minecraft, chỉnh chuyển động trong trình duyệt rồi đưa cùng tệp `.ldpet` lên Paper. Plugin dùng PacketEvents để gửi từng khối đến người xem. Người chơi Java có thể dùng client vanilla, không cần cài mod hay gói tài nguyên riêng.

**[Mở bộ mẫu](assets/archives) · [Tra ID và động tác](docs/COMPANIONS.md) · [Xem kết quả thử nghiệm](IMPLEMENTATION_STATUS.md)**

## 🎨 Mở pet đầu tiên trong Studio

Bạn chỉ cần Node.js và npm để thử trên máy. Mở PowerShell ở thư mục gốc của repo rồi chạy hai lệnh sau.

```powershell
npm ci --prefix studio
npm run dev --prefix studio
```

1. Mở địa chỉ local do Vite in ra. Nhấn **Mở asset** và chọn [Jade Classic](assets/archives/jade_classic.ldpet) trong thư mục `assets/archives/`.
2. Chọn **Iso** để xem toàn thân. Trong **Animation**, chọn clip có đuôi `_glide` rồi nhấn **▶**.
3. Dừng ở tư thế muốn sửa. Chọn xương trong **Hierarchy**, chỉnh góc xoay rồi nhấn **＋ Key** để lưu tư thế tại thời điểm đó.
4. Nhấn **Export .ldpet**, lưu thành bản riêng và mở lại để kiểm tra. Dùng **PNG** nếu bạn muốn lấy ảnh từ đúng góc camera hiện tại.

![Giao diện Studio với cây xương bên trái, Thanh Long ở giữa và timeline phía dưới](docs/images/studio-workspace.png)

*Ảnh chụp Studio khi mở Jade Classic. Mẫu này có 27 xương và 154 khối. [Jade Dragon](assets/archives/jade_dragon.ldpet) là bản cuộn mình với 32 xương và 190 khối.*

## 📐 Chỉnh dáng và kiểm tra khớp

![Hổ Thái Dương trong Studio ở ba góc chính diện, ngang và từ trên xuống](docs/images/proportions.png)

| Góc nhìn | Điều cần kiểm tra |
|---|---|
| **Front** | Vai có rộng hơn hông đúng ý không? Hai chân có nằm dưới vai không? |
| **Side** | So chiều dài mõm, thân và đuôi. Kéo timeline đến lúc chân vươn xa nhất để xem khớp gối. |
| **Top** | Kiểm tra độ thuôn từ ngực đến đuôi, độ mở hai cánh và phần giao giữa các đốt. |
| **Rear / Bottom** | Tìm khe sáng dưới bụng, sau gáy và ở gốc đuôi khi pet đổi hướng. |

Đặt điểm xoay ngay tại khớp. Nếu hai phần tách khi xoay, hãy chỉnh điểm nối hoặc kéo dài đầu khối vào khớp một chút. Sau đó kiểm tra cả `base` và `full` trong game. Một chi tiết trang trí có thể che khe hở ở mức `full`.

[Hướng dẫn Studio](docs/STUDIO.md) · [Trục và điểm xoay](docs/COORDINATES.md) · [Cách hoạt động của clip](docs/ANIMATION.md)

## 🐾 24 linh thú trong Minecraft

Ảnh chụp từng mẫu ở mức `full` bằng client Java 1.21.11 trên Paper 132. Số màu vàng là số BlockDisplay của mẫu. Ảnh được cắt và căn riêng để dễ xem, nên kích thước giữa các ô không cùng tỷ lệ.

![Bộ 24 pet trong Minecraft, từ Hổ Thái Dương đến Tuần Lộc Thiên Quang](docs/images/companions.png)

Mỗi mẫu có hai clip lặp là `idle` và `glide`. Lệnh `roar` phát động tác riêng một lần rồi trở về `idle`. Tên lệnh dùng chung cho mọi loài, kể cả chim và cá.

| 🎬 Video trong game · 11 giây | Chi tiết nên xem |
|---|---|
| [Chim Ruồi](docs/images/minecraft-1.21.11/citrine_hummingbird.mp4) | Nhịp đập cánh và cú lao tới |
| [Cá Voi Sát Thủ](docs/images/minecraft-1.21.11/aurora_orca.mp4) | Sóng chuyển động dọc đuôi khi thân nghiêng |
| [Chim Cánh Cụt Đưa Thư](docs/images/minecraft-1.21.11/snow_postman.mp4) | Cánh vẫy chào và khăn choàng |
| [Tuần Lộc Thiên Quang](docs/images/minecraft-1.21.11/winter_monarch.mp4) | Hai chân trước co lại khi chồm lên |

**Xem thêm Thanh Long** · [Jade Dragon](docs/images/minecraft-1.21.11/coiled.mp4) · [Jade Classic](docs/images/minecraft-1.21.11/classic-motion.mp4). Đầu video Jade Dragon có khoảng 1,6 giây lặp hình.

## 🧪 Thử trên Paper 1.21.11

Dùng JDK 21 và một máy chủ thử nghiệm riêng. Từ thư mục gốc, chạy Gradle để kiểm thử, tạo JAR và cài CLI cục bộ.

```powershell
.\gradlew.bat :engine-core:test :engine-paper:build :engine-tools:installDist
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat validate assets\archives\sun_tiger.ldpet
```

1. Khi máy chủ đang tắt, đặt `engine-paper/build/libs/IS7DisplayEngine-0.1.0.jar` và PacketEvents 2.11.2 vào `plugins/`. Bỏ qua JAR có đuôi `-sources.jar`.
2. Tạo thư mục `plugins/LeDatHPet/model/` và chép [sun_tiger.ldpet](assets/archives/sun_tiger.ldpet) vào đó. Đây là đường dẫn của plugin thử nghiệm trong repo.
3. Khởi động Paper, vào game với quyền `ldpet.admin` và chạy hai lệnh dưới đây. Lùi lại vài block để thấy toàn thân.

```text
/ldpet list
/ldpet spawn is7mc:sun_tiger full
```

Thay `<uuid>` bằng mã trả về khi tạo pet. Chạy từng lệnh để quan sát chuyển động trước khi xóa.

```text
/ldpet clip <uuid> glide
/ldpet clip <uuid> roar
/ldpet stats
/ldpet remove <uuid>
```

Đổi `full` thành `base` ở lệnh tạo để thử ít khối hơn. Sau khi thay tệp model, dùng `/ldpet reload` rồi tạo lại pet. Nếu ID chưa xuất hiện, kiểm tra ID bên trong archive bằng lệnh `inspect` của [CLI](docs/SDK.md).

## 🧩 Từ Studio đến client

```mermaid
flowchart LR
  A[Studio · Three.js] --> B[.ldpet · ZIP + JSON]
  B --> C[CLI · kiểm tra]
  B --> D[Paper · nạp model]
  D --> E[PacketEvents]
  E --> F[Client Java · hiển thị]
```

Mỗi archive chứa `manifest.json`, `model.json` và các clip nhúng trong `animations/` nếu có. CLI và plugin dùng chung trình đọc Java. Khi đổi hình dáng hoặc clip, bạn chỉ cần xuất lại archive.

| Bạn muốn… | Xem tại |
|---|---|
| Viết công cụ tạo model | [Định dạng](docs/FORMAT.md) · [Ví dụ tạo 24 pet](studio/tools/companion-collection.mjs) |
| Kiểm tra packet và vòng đời display | [Giao thức](docs/PACKET_PROTOCOL.md) · [Mã plugin](engine-paper) |
| Đánh giá tải và chọn môi trường | [Hiệu năng](docs/PERFORMANCE.md) · [Tương thích](docs/COMPATIBILITY.md) |
| Chạy lại phép thử và tạo ảnh | [Quy trình và thông số](docs/COMPANIONS.md) · [Kết quả](IMPLEMENTATION_STATUS.md) |

### Phạm vi đã kiểm tra

Đã thử BlockDisplay với một client vanilla trên Paper 1.21.11 build 132 và PacketEvents 2.11.2. Studio dùng màu dự phòng khi thiếu texture. Hãy đối chiếu màu cuối trong game. Việc kiểm tra các hộp giao nhau không loại trừ mọi khe sáng hoặc hiện tượng xuyên khối.

Chưa xác nhận FPS khi đông người, tự đổi mức chi tiết theo khoảng cách, Purpur, Folia, Velocity hay Bedrock. Theo dõi [kế hoạch V2](plan.md) để biết các mốc còn lại. Repo chưa công bố giấy phép sử dụng.
