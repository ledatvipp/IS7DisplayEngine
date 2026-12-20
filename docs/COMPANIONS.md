# 🐾 Bộ 22 pet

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

Nguồn tạo mẫu là [companion-collection.mjs](../studio/tools/companion-collection.mjs). Mỗi archive chứa cả JSON có thể chỉnh sửa và các clip. Sao lưu bản chỉnh tay trước khi tạo lại 22 file.

```powershell
npm ci --prefix studio
$names = node studio/tools/companion-collection.mjs | ForEach-Object { $_.Split(' ')[0] }
$files = $names | ForEach-Object { "assets/archives/$_.ldpet" }
node studio/tools/check-display-motion.mjs assets/archives/jade_dragon.ldpet assets/archives/jade_classic.ldpet @files
.\gradlew.bat :engine-core:test :engine-paper:build :engine-tools:installDist
.\engine-tools\build\install\engine-tools\bin\engine-tools.bat validate assets/archives/jade_dragon.ldpet
```

Kiểm tra chuyển động lấy đích mới mỗi 100 ms theo nhịp 20 TPS. Giữa hai đích, script nội suy vị trí góc khối, tỉ lệ và quaternion, sau đó kiểm tra nhóm khối có còn nối với nhau. Riêng rồng còn kiểm tra từng dải đốt. Phép thử có thể bỏ sót khe sáng ở mép ngoài khi hai hộp vẫn giao nhau ở giữa. Xem video hoặc xoay camera kiểm tra thêm ở góc thấp.

## Danh sách model

| Pet | ID dùng với /ldpet spawn | Xương | Full | Base |
|---|---|---:|---:|---:|
| [Hổ Thái Dương](../assets/archives/sun_tiger.ldpet) | `is7mc:sun_tiger` | 17 | 89 | 50 |
| [Báo Tuyết](../assets/archives/cloud_leopard.ldpet) | `is7mc:cloud_leopard` | 16 | 100 | 49 |
| [Gấu Trúc](../assets/archives/bamboo_panda.ldpet) | `is7mc:bamboo_panda` | 12 | 70 | 48 |
| [Gấu Mèo Lá Phong](../assets/archives/maple_raccoon.ldpet) | `is7mc:maple_raccoon` | 16 | 90 | 51 |
| [Thỏ Ngọc](../assets/archives/moon_hare.ldpet) | `is7mc:moon_hare` | 12 | 84 | 48 |
| [Cừu Sấm](../assets/archives/storm_ram.ldpet) | `is7mc:storm_ram` | 12 | 94 | 61 |
| [Hươu Lá Thu](../assets/archives/autumn_stag.ldpet) | `is7mc:autumn_stag` | 12 | 105 | 55 |
| [Sóc Hạt Dẻ](../assets/archives/ember_squirrel.ldpet) | `is7mc:ember_squirrel` | 17 | 95 | 53 |
| [Vẹt Lam](../assets/archives/sapphire_macaw.ldpet) | `is7mc:sapphire_macaw` | 12 | 96 | 60 |
| [Hải Âu Băng](../assets/archives/frost_puffin.ldpet) | `is7mc:frost_puffin` | 12 | 91 | 55 |
| [Hồng Hạc](../assets/archives/dawn_flamingo.ldpet) | `is7mc:dawn_flamingo` | 12 | 94 | 58 |
| [Khổng Tước](../assets/archives/royal_peacock.ldpet) | `is7mc:royal_peacock` | 12 | 151 | 89 |
| [Chim Ruồi](../assets/archives/citrine_hummingbird.ldpet) | `is7mc:citrine_hummingbird` | 11 | 94 | 58 |
| [Ngài Trăng](../assets/archives/lunar_moth.ldpet) | `is7mc:lunar_moth` | 11 | 109 | 53 |
| [Dơi Hồng Ngọc](../assets/archives/garnet_bat.ldpet) | `is7mc:garnet_bat` | 11 | 97 | 55 |
| [Cá Voi Sát Thủ](../assets/archives/aurora_orca.ldpet) | `is7mc:aurora_orca` | 12 | 93 | 54 |
| [Kỳ Lân Biển](../assets/archives/glacier_narwhal.ldpet) | `is7mc:glacier_narwhal` | 12 | 94 | 55 |
| [Kỳ Giông San Hô](../assets/archives/coral_axolotl.ldpet) | `is7mc:coral_axolotl` | 16 | 97 | 54 |
| [Cá Đuối Nhật Thực](../assets/archives/eclipse_ray.ldpet) | `is7mc:eclipse_ray` | 15 | 76 | 46 |
| [Cá Mập Cưa](../assets/archives/sawtooth_shark.ldpet) | `is7mc:sawtooth_shark` | 12 | 128 | 69 |
| [Cá Xiêm Sen](../assets/archives/lotus_betta.ldpet) | `is7mc:lotus_betta` | 12 | 99 | 60 |
| [Cá Đèn Lồng](../assets/archives/lantern_angler.ldpet) | `is7mc:lantern_angler` | 13 | 111 | 52 |
