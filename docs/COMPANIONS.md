# 🐾 Bộ 22 pet và hai linh thú Giáng sinh

Mở một file trong [assets/archives](../assets/archives) bằng nút **Mở asset** trong Studio. Mỗi pet có ba clip. `idle` và `glide` lặp liên tục, `roar` là động tác riêng của từng loài. Clip cuối chỉ chạy một lần rồi plugin đưa pet về `idle`. Tên `roar` dùng chung cho lệnh và không tự phát âm thanh.

### Thử trên Paper 1.21.11

1. Đặt JAR engine và PacketEvents 2.11.2 trong thư mục `plugins/` của **server thử riêng**. Chép file `.ldpet` muốn xem vào `plugins/LeDatHPet/model/`.
2. Khởi động server hoặc dùng `/ldpet reload` khi chỉ thêm file model. Người thử cần quyền `ldpet.admin`.
3. Đứng ở vị trí muốn đặt pet. Gõ `/ldpet spawn is7mc:sun_tiger full`, lùi ra vài block rồi nhìn lại. Pet đứng tại điểm vừa tạo. Chỉ người xem được chọn nhận gói tin.
4. Lấy UUID trả về hoặc dùng gợi ý Tab. Thay `<uuid>` trong các lệnh bên dưới.

```text
/ldpet clip <uuid> glide
/ldpet clip <uuid> roar
/ldpet clip <uuid> idle
/ldpet stats
/ldpet remove <uuid>
```

Để so sánh hai mức chi tiết, xóa mẫu cũ rồi chạy lại lệnh spawn với `base` thay cho `full`. Đây là lựa chọn lúc tạo pet. Khoảng cách chưa tự thay đổi mức chi tiết. Từ console có thể dùng `ldpet spawn is7mc:jade_dragon full JadeQA` khi người chơi thử có tên JadeQA đang online.

## Dựng và kiểm thử

Nguồn tạo mẫu là [companion-collection.mjs](../studio/tools/companion-collection.mjs). Mỗi archive chứa cả JSON có thể chỉnh sửa và các clip. Sao lưu bản chỉnh tay trước khi tạo lại 24 file.

```powershell
npm ci --prefix studio
$names = node studio/tools/companion-collection.mjs | ForEach-Object { $_.Split(' ')[0] }
$files = $names | ForEach-Object { "assets/archives/$_.ldpet" }
node studio/tools/check-display-motion.mjs assets/archives/jade_dragon.ldpet assets/archives/jade_classic.ldpet @files
.\gradlew.bat :engine-core:test :engine-paper:build :engine-tools:installDist
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat validate assets/archives/jade_dragon.ldpet
```

Kiểm tra chuyển động lấy đích mới mỗi 100 ms và 200 ms theo nhịp 20 TPS. Giữa hai đích, script nội suy vị trí góc khối, tỉ lệ và quaternion, sau đó kiểm tra nhóm khối có còn nối với nhau. Riêng rồng còn kiểm tra từng dải đốt. Phép thử có thể bỏ sót khe sáng ở mép ngoài khi hai hộp vẫn giao nhau ở giữa. Xem video hoặc xoay camera kiểm tra thêm ở góc thấp.

Phần chuyển clip kiểm tra từng cặp động tác ở 4 thời điểm bắt đầu, trên cả hai nhịp cập nhật. Script còn đo biên độ cánh chim ruồi tại các thời điểm client nhận được tư thế mới để phát hiện trường hợp cánh đập nhưng mẫu lấy được gần như đứng yên.

## Tạo lại ảnh README

Dùng Python 3 và Pillow. Từ thư mục gốc, chuẩn bị các tệp sau trong `build/refine/`.

- `names.txt` lưu đầu ra UTF-8 của `node studio/tools/companion-collection.mjs`. Thứ tự dòng là thứ tự hiển thị.
- `game/<id>.png` là 24 ảnh từ client 1280 × 720, nền trời ban ngày, tắt HUD và giữ toàn bộ pet trong khung hình. Dùng ID không có tiền tố `is7mc:`.
- `angles/jade_classic-iso.png`, `angles/sun_tiger-front.png`, `angles/sun_tiger-side.png` và `angles/sun_tiger-top.png` lấy từ nút **PNG** của Studio.

```powershell
python studio/tools/readme-images.py build/refine C:/Windows/Fonts
```

Script đọc tên và số khối từ archive, tạo `cover.png`, `proportions.png` và `companions.png` trong `docs/images/`. Ảnh giao diện `studio-workspace.png` là ảnh chụp riêng ở 1600 × 960. Kiểm tra lại mép cánh, sừng và đuôi sau khi cắt.

## Danh sách model

| Pet | ID dùng với /ldpet spawn | Xương | Full | Base | Động tác riêng |
|---|---|---:|---:|---:|---|
| [Hổ Thái Dương](../assets/archives/sun_tiger.ldpet) | `is7mc:sun_tiger` | 21 | 101 | 38 | Vồ về trước |
| [Báo Tuyết](../assets/archives/cloud_leopard.ldpet) | `is7mc:cloud_leopard` | 20 | 113 | 38 | Rình mồi |
| [Gấu Trúc](../assets/archives/bamboo_panda.ldpet) | `is7mc:bamboo_panda` | 16 | 69 | 39 | Nhai tre |
| [Gấu Mèo Lá Phong](../assets/archives/maple_raccoon.ldpet) | `is7mc:maple_raccoon` | 20 | 100 | 40 | Vươn hai chân trước |
| [Thỏ Ngọc](../assets/archives/moon_hare.ldpet) | `is7mc:moon_hare` | 16 | 76 | 36 | Bật cao |
| [Cừu Sấm](../assets/archives/storm_ram.ldpet) | `is7mc:storm_ram` | 16 | 93 | 64 | Húc sừng |
| [Hươu Lá Thu](../assets/archives/autumn_stag.ldpet) | `is7mc:autumn_stag` | 16 | 102 | 46 | Cúi đầu |
| [Sóc Hạt Dẻ](../assets/archives/ember_squirrel.ldpet) | `is7mc:ember_squirrel` | 21 | 90 | 38 | Gặm hạt |
| [Vẹt Lam](../assets/archives/sapphire_macaw.ldpet) | `is7mc:sapphire_macaw` | 12 | 100 | 61 | Liệng nghiêng |
| [Hải Âu Băng](../assets/archives/frost_puffin.ldpet) | `is7mc:frost_puffin` | 12 | 97 | 58 | Lao xuống |
| [Hồng Hạc](../assets/archives/dawn_flamingo.ldpet) | `is7mc:dawn_flamingo` | 12 | 94 | 55 | Co một chân |
| [Khổng Tước](../assets/archives/royal_peacock.ldpet) | `is7mc:royal_peacock` | 12 | 151 | 81 | Xòe đuôi |
| [Chim Ruồi](../assets/archives/citrine_hummingbird.ldpet) | `is7mc:citrine_hummingbird` | 11 | 97 | 59 | Lao tới |
| [Ngài Trăng](../assets/archives/lunar_moth.ldpet) | `is7mc:lunar_moth` | 9 | 97 | 59 | Chao cánh |
| [Dơi Hồng Ngọc](../assets/archives/garnet_bat.ldpet) | `is7mc:garnet_bat` | 9 | 83 | 59 | Bổ nhào |
| [Cá Voi Sát Thủ](../assets/archives/aurora_orca.ldpet) | `is7mc:aurora_orca` | 13 | 101 | 57 | Vọt lên |
| [Kỳ Lân Biển](../assets/archives/glacier_narwhal.ldpet) | `is7mc:glacier_narwhal` | 13 | 98 | 56 | Xoay nghiêng |
| [Kỳ Giông San Hô](../assets/archives/coral_axolotl.ldpet) | `is7mc:coral_axolotl` | 17 | 107 | 54 | Quẫy bơi |
| [Cá Đuối Nhật Thực](../assets/archives/eclipse_ray.ldpet) | `is7mc:eclipse_ray` | 16 | 78 | 48 | Lướt sóng |
| [Cá Mập Cưa](../assets/archives/sawtooth_shark.ldpet) | `is7mc:sawtooth_shark` | 13 | 138 | 69 | Quét mõm cưa |
| [Cá Xiêm Sen](../assets/archives/lotus_betta.ldpet) | `is7mc:lotus_betta` | 11 | 119 | 56 | Phô vây |
| [Cá Đèn Lồng](../assets/archives/lantern_angler.ldpet) | `is7mc:lantern_angler` | 11 | 124 | 51 | Đớp mồi |
| [Chim Cánh Cụt Đưa Thư](../assets/archives/snow_postman.ldpet) | `is7mc:snow_postman` | 8 | 42 | 30 | Vẫy cánh chào |
| [Tuần Lộc Thiên Quang](../assets/archives/winter_monarch.ldpet) | `is7mc:winter_monarch` | 15 | 169 | 76 | Chồm lên và giương cánh |
