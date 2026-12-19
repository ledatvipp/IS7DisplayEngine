# Packet protocol

Java renderer dùng PacketEvents 2.11.2 compile-only và yêu cầu plugin `packetevents` khi chạy. `PacketDisplayRenderer` chỉ gửi packet spawn, metadata và destroy cho viewer. Không có `World.spawnEntity`, `BlockDisplay`, `ItemDisplay`, NMS entity hay real render fallback trong source.

Virtual IDs được cấp từ namespace engine, mỗi instance sở hữu danh sách ID và destroy idempotent. Spawn gửi baseline trước metadata. Metadata Display dùng các index 1.21.x hiện tại cho translation, scale, rotations, view range và block state. Exact wire behavior vẫn cần client 1.21.11 thật để chuyển gate từ `UNVERIFIED` sang `PASS`.

Nếu PacketEvents thiếu hoặc không tương thích, plugin tự disable rendering và log lỗi. Nó không tạo entity thật để bù.
