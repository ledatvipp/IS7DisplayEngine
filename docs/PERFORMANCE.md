# Performance

Hiện chưa có benchmark Minecraft thật. Các giới hạn hiện tại là guardrails, không phải capacity claim.

- Một scheduler chung cập nhật virtual instances.
- Archive bị giới hạn 16 MiB compressed/expanded và 128 entries.
- Model JSON riêng bị giới hạn 2 MiB.
- Packet renderer chưa có dirty metadata, spatial culling, viewer LOD hoặc adaptive cadence.
- B0–B8 chưa chạy vì thiếu server/client staging.

Khi có staging, ghi MSPT percentile, packet count per viewer, heap/queue stability, real virtual entity count và client FPS theo cùng workload trước khi chọn default caps.
