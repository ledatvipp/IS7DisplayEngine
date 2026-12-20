# Animation

Animation JSON dùng `schemaVersion: 1`, thời gian theo giây và giá trị tuyệt đối trong hệ tọa độ của xương cha. Core nội suy quaternion theo cung ngắn nhất. Studio và plugin đọc các clip nhúng trong cùng archive.

Khi tạo pet, plugin phát `idle` nếu có. Dùng `/ldpet clip <uuid> glide` để đổi clip. Trong 0,35 giây, renderer trộn từ tư thế đang phát sang clip đích bằng smoothstep. Lệnh đổi clip giữa chừng lấy tư thế vừa tính làm điểm đầu. Clip chạy một lần như `roar` kết thúc sẽ chuyển về `idle` nếu có.

Mỗi hai tick, engine tính tư thế xương, biến đổi theo cây cha con và đổi từ tâm sang góc BlockDisplay trước khi gửi. Client nội suy trong hai tick kế tiếp. Nhịp này tương ứng 10 lần cập nhật mỗi giây ở 20 TPS. Server chậm sẽ kéo dài chuyển động theo thời gian thực. Tâm pet vẫn ở vị trí spawn. Xem [cách thử và giới hạn của phép đo khớp](COMPANIONS.md).
