# Ảnh chân dung Muse (`assets/avatars/`)

Đợt 1 chưa có ảnh thật: UI dùng chân dung SVG sinh tại chỗ (`createCanvasPortraitDataUrl`) nên
**không có request mạng và không có lỗi 404**.

## Thêm ảnh (Đợt 2)

1. Đặt file WebP vuông (khuyến nghị 256×256, ≤ 20 KB) theo tên `agent_id`:
   `muse-main.webp`, `muse-1.webp` … `muse-6.webp`.
2. Khai báo trong `manifest.json` — chỉ ảnh có khai báo mới được tải:

```json
{ "avatars": { "muse-main": "assets/avatars/muse-main.webp" } }
```

`resolveAvatarSrc(agentId, manifest)` chỉ chấp nhận đường dẫn `assets/avatars/*.webp|png|jpg`;
mọi giá trị khác sẽ quay về chân dung SVG.
