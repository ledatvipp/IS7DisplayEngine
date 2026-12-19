# LDPet Studio

LDPet Studio là editor local-first dùng Three.js, cùng model contract với Java compiler và plugin. Chạy từ repo:

```powershell
npm install --prefix studio
npm run dev --prefix studio
```

Mở URL local Vite hiển thị. Studio hiện có viewport orbit, hierarchy part, transform inspector, timeline scrub control và export ZIP+JSON `.ldpet`. Nút **Export .ldpet** tải archive có `manifest.json` và `model.json`. Đây là vertical slice thực tế, còn timeline keyframe editor đầy đủ, LOD panel và undo/redo đang nằm trong phase sau.
