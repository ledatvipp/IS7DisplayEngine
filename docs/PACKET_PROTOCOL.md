# Packet protocol

Java renderer dùng PacketEvents 2.11.2 compile-only và yêu cầu plugin `packetevents` khi chạy. `PacketDisplayRenderer` chỉ gửi packet spawn, metadata và destroy cho viewer. Không có `World.spawnEntity`, `BlockDisplay`, `ItemDisplay`, NMS entity hay real render fallback trong source.

Mỗi instance giữ danh sách ID do engine cấp. Chưa kiểm chứng xung đột ID với plugin khác. Sau spawn, renderer gửi một lần tư thế nghỉ theo [quy ước tâm khối](COORDINATES.md). Không gửi lại cùng tư thế mỗi hai tick. Vòng kiểm tra định kỳ bỏ các viewer đã ngắt kết nối.

Đã đối chiếu thứ tự đăng ký dữ liệu trong JAR client Java 1.21.11 với mapping cùng phiên bản. Sau tám trường Entity và ba trường nội suy, translation dùng 11, scale 12, hai quaternion 13–14, view range 17, nội dung 23 và item display context 24. Kiểm thử packet trên máy chủ và client thật vẫn **BLOCKED**.

Nếu PacketEvents thiếu hoặc không tương thích, plugin tự disable rendering và log lỗi. Nó không tạo entity thật để bù.
