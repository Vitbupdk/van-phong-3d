# Space S8 — snippet nhúng classic `<script>` (van-phong-3d)

Space S8 chỉ cho phép **classic script** (không `type="module"`, không `importmap`, không khung nhúng).
Mọi bundle dưới đây là IIFE do `npm run build` tạo ra và được host tại `https://van-phong-3d.pages.dev/dist/`.

> View Key là khoá **public** chỉ đọc (`board-public`). Không bao giờ dán Boss PIN vào Space.
> Ở chế độ Space, ANDON / Chờ duyệt chỉ hiện tóm tắt + hướng dẫn mở khoá Boss PIN hoặc mở Telegram.

## 1. Bước 0b — micro-probe 3D

```html
<div id="vp3d-probe"></div>
<script>
  window.__VP3D_PROBE_CONFIG__ = { publicKey: 'YOUR_VIEW_KEY' }; // bỏ dòng này => boardScript: 'skipped-no-key'
</script>
<script src="https://van-phong-3d.pages.dev/dist/probe-3d-s8.bundle.js"></script>
```

Kết quả nằm ở `window.__VP3D_PROBE_RESULT__`:

```js
{ ok, webgl: 'webgl2' | 'webgl1' | 'none', boardScript: 'ok' | 'error' | 'timeout' | 'skipped-no-key',
  loadToFirstFrameMs, fps, threeVersion: '0.187.0' }
```

Trang thử độc lập: `https://van-phong-3d.pages.dev/probe-3d-s8.html?demo=1` (hoặc `?k=YOUR_VIEW_KEY`).

## 2. Văn phòng 3D đầy đủ (auto-mount)

```html
<div id="vp3d-space" style="max-width:100%"></div>
<script>
  window.__VP3D_SPACE_CONFIG__ = {
    target: '#vp3d-space',
    publicKey: 'YOUR_VIEW_KEY', // bỏ trống hoặc demo: true => dữ liệu DEMO
    view: '3d',                 // '3d' | '2d' | 'text'
    perf: false                 // true => bật Perf HUD
  };
</script>
<script src="https://van-phong-3d.pages.dev/dist/vp3d-space.bundle.js"></script>
```

Dữ liệu lấy qua `GET /api/v2/board-public.js?k=<key>&b=<bucket>` (classic script đặt
`window.__MUSE_V2_BOARD__`), bucket = `floor(now / 300000)`, poll 5 phút, dừng khi tab ẩn.

## 3. Mount thủ công

```html
<div id="office"></div>
<script src="https://van-phong-3d.pages.dev/dist/vp3d-space.bundle.js"></script>
<script>
  const vp = window.MuseVP3D.mount('#office', { publicKey: 'YOUR_VIEW_KEY' });
  // vp.refresh(); vp.setView('2d'); vp.togglePerf(true); vp.getMetrics(); vp.destroy();
</script>
```

## PWA (Boss)

`https://van-phong-3d.pages.dev/` — mở khoá bằng nút 🔒: View Key (public) và/hoặc Boss PIN nhập tay,
chỉ lưu trong `localStorage`. Boss mode gọi `GET /api/v2/board-lite` với header `X-Boss-Pin`, poll 60 giây,
và chỉ ở Boss mode mới có link `https://t.me/c/<group>/<msg>` cho mục “Cần Anh quyết” / ANDON.

Tham số URL: `?demo=1`, `?perf=1`, `?mode=3d|2d|text`, `?k=<view key>` (được lưu rồi xoá khỏi thanh địa chỉ).
