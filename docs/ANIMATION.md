# Animation

Animation JSON dùng `schemaVersion: 1`, seconds, absolute local channel values, loop flag, tracks và typed events. Core dùng shortest-path quaternion slerp và deterministic clip clock. Packet renderer hiện đang gửi bind pose metadata mỗi update. Full mixer/state machine/procedural layers là phase 2+ và chưa được claim hoàn tất.
