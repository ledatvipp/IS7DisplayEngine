# LDPet Studio

LDPet Studio là editor local-first dùng Three.js, cùng model contract với Java compiler và plugin. Chạy từ repo:

```powershell
npm install --prefix studio
npm run dev --prefix studio
```

Mở URL local Vite hiển thị. Studio có viewport Three.js với orbit camera, các góc Front/Side/Top/Iso, nút **PNG** để tải ảnh preview, Transform gizmo cho move/rotate/scale, hierarchy bone → part, inspector 9 trường transform, import `.ldpet` và export ZIP+JSON.

## Animation workflow

- Chọn bone trong hierarchy hoặc chọn part để tác động lên bone của part đó.
- Chọn clip ở timeline, scrub thanh thời gian, rồi bấm **＋ Key** để ghi rotation keyframe cho bone.
- Nút **▶** phát clip theo `durationSeconds` và tôn trọng `loop`.
- Clip có sẵn trong archive được đọc từ các JSON entry bổ sung. Nếu model chỉ chứa animation ID mà archive chưa kèm JSON, Studio giữ ID dưới dạng `reference` để không làm mất contract khi export.

## Asset workflow

- **Mở asset** đọc `manifest.json` và `model.json` từ `.ldpet`, sau đó dựng bone hierarchy thật trong viewport.
- **Export .ldpet** giữ `manifest.json`, `model.json`, animation references và các clip Studio đã chỉnh dưới `animations/*.json`.
- Renderer dùng texture block vanilla Minecraft 1.21.11 theo `blockState`, với side/top texture riêng cho bone block và ochre froglight. Texture được lọc nearest để giữ pixel art. Những block chưa có texture bundle vẫn dùng màu fallback để không làm hỏng layout.
- Sample `jade_dragon.ldpet` dùng rig 29 bones, 116 block parts, palette texture vanilla 1.21.11 và hai clip `is7mc:jade_dragon_idle` / `is7mc:jade_dragon_glide`. Đây là asset dài nhiều đốt theo sheet Jade Dragon, có đầu, sừng, râu, bốn chân và đuôi vàng.

- Sample `sky_dragon.ldpet` được dựng sau concept `docs/images/sky-dragon-concept.png`. Các đoạn thân, cổ, vai cánh, chân và đuôi overlap có chủ đích để tạo một silhouette liền khối. Ảnh kiểm chứng hiện tại là `docs/images/sky-dragon-studio-cohesive.png`. Cánh có bone tip riêng và archive kèm animation idle/flight để kiểm tra pet nhiều khớp.

Studio vẫn chưa có undo/redo, LOD inspector, item model preview hay live Minecraft capture. Các mục đó cần contract và acceptance gate riêng.
