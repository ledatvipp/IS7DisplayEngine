# LDPet Studio

LDPet Studio là editor local-first dùng Three.js, cùng model contract với Java compiler và plugin. Chạy từ repo:

```powershell
npm install --prefix studio
npm run dev --prefix studio
```

Mở URL local Vite hiển thị. Studio có viewport Three.js với orbit camera, các góc Front/Side/Rear/Top/Bottom/Iso, nút **PNG** để tải ảnh preview, Transform gizmo cho move/rotate/scale, hierarchy bone → part, inspector 9 trường transform, import `.ldpet` và export ZIP+JSON. Danh sách xương cuộn riêng. Chọn **Bottom** để xem mặt dưới mà không bị lưới che.

## Animation workflow

- Chọn bone trong hierarchy hoặc chọn part để tác động lên bone của part đó.
- Chọn clip ở timeline, scrub thanh thời gian, rồi bấm **＋ Key** để ghi rotation keyframe cho bone.
- Nút **▶** phát clip theo `durationSeconds` và tôn trọng `loop`.
- Clip có sẵn trong archive được đọc từ các JSON entry bổ sung. Nếu model chỉ chứa animation ID mà archive chưa kèm JSON, Studio giữ ID dưới dạng `reference` để không làm mất contract khi export.

## Asset workflow

- **Mở asset** đọc `manifest.json` và `model.json` từ `.ldpet`, sau đó dựng bone hierarchy thật trong viewport.
- **Export .ldpet** giữ `manifest.json`, `model.json`, animation references và các clip Studio đã chỉnh dưới `animations/*.json`.
- Renderer dùng texture block vanilla Minecraft 1.21.11 theo `blockState`, với side/top texture riêng cho bone block và ochre froglight. Texture được lọc nearest để giữ pixel art. Những block chưa có texture bundle vẫn dùng màu fallback để không làm hỏng layout.
- [Jade Dragon](../assets/archives/jade_dragon.ldpet) có 32 xương và 190 khối. [Jade Classic](../assets/archives/jade_classic.ldpet) có 27 xương và 154 khối. Chọn **Front**, **Rear**, **Top** hoặc **Side** để kiểm tra các phía. Hai clip đầu lặp, clip cuối phát một lần.

- [Sky Dragon](../assets/archives/sky_dragon.ldpet) có khớp riêng cho đầu cánh. Xem [bản phác thảo](images/sky-dragon-concept.png) và [bản dựng Studio](images/sky-dragon-studio-cohesive.png) để đối chiếu các điểm nối ở cổ, vai, chân và đuôi.

Studio vẫn chưa có undo/redo, LOD inspector, item model preview hay live Minecraft capture. Các mục đó cần contract và acceptance gate riêng.

## Dựng lại và kiểm tra Thanh Long

Sau khi cài các gói của Studio, chạy từ thư mục gốc. Lệnh đầu ghi lại JSON và archive mẫu, nên lưu bản chỉnh tay dưới tên riêng trước.

```powershell
node studio/tools/jade-dragon.mjs
node studio/tools/check-jade-dragon.mjs assets/archives/jade_dragon.ldpet
```

Có thể truyền đường dẫn file vừa **Export .ldpet** vào lệnh thứ hai để kiểm tra lại cùng rig. Phép kiểm tra lấy 97 tư thế mỗi clip, tính các hộp theo hướng xoay thực tế, kiểm tra từng cặp đốt lưng và bụng, rồi kiểm tra liên kết của cả 190 khối và riêng 125 khối nhóm `base`. Các hộp giao nhau vẫn có thể xuyên nhau quá sâu. Hãy xem thêm [video Studio của Jade Classic](images/jade-dragon-studio.mp4) và kiểm tra client trước khi dùng trên server.
