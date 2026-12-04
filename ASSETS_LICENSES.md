# ASSETS_LICENSES.md — Nguồn gốc & Giấy phép Tài sản 3D (`van-phong-3d`)

> Mọi tài sản 3D, HDRI, texture và thư viện trong repo này đều **miễn phí (ngân sách 0)**, có giấy phép mở rõ ràng cho phép sử dụng, chỉnh sửa và phân phối lại (CC0 1.0 Universal, VRM Public License 1.0, MIT, Apache 2.0). **Không** dùng nhân vật hay thương hiệu từ trò chơi/phim có bản quyền.
> Metadata giấy phép của từng `.vrm` gốc đã được đọc và xác minh trực tiếp từ block JSON nhúng trong binary glTF/VRM trước khi tối ưu nén WebP + Meshopt/Draco.

---

## 1. 10 Nhân vật 3D (Rigged Humanoid GLB — `assets/models/chars/` & chân dung `assets/avatars/`)

Tất cả 10 file `.glb` được tối ưu từ `.vrm` gốc bằng `@gltf-transform` (rút gọn morph thừa, giữ 4 biểu cảm `blink`/`happy`/`relaxed`/`sad`, giữ nguyên 100% độ chi tiết mesh khuôn mặt, **gộp primitive theo vật liệu** giảm từ `827` xuống `166` primitive, nén texture 512px/384px WebP, nén hình học `EXT_meshopt_compression`). Tổng dung lượng 10 nhân vật: **`162 MB` → `4.05 MB`** (~40× nhỏ hơn).

| Agent ID | Tên hiển thị | Tệp đích (`KB`) | Triangles (gốc → nén) | Primitives | Mẫu gốc | Tác giả | Giấy phép (xác minh từ header VRM) | Nguồn |
| :--- | :--- | :--- | ---: | ---: | :--- | :--- | :--- | :--- |
| `Bep` | Chị Bẹp | `bep.glb` (424 KB) | 33,758 → 11,670 | 16 | `Darkness_Shibu.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Darkness_Shibu.vrm) · [VRoid License](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use-) |
| `U` | Ú | `u.glb` (410 KB) | 26,130 → 10,746 | 17 | `Vita.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vita.vrm) |
| `Vit` | Vịt Búp | `vit.glb` (408 KB) | 25,834 → 11,620 | 17 | `Vivi.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vivi.vrm) |
| `Bup` | Búp | `bup.glb` (406 KB) | 28,928 → 10,864 | 17 | `Victoria_Rubin.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Victoria_Rubin.vrm) |
| `Lumi` | Lumi | `lumi.glb` (361 KB) | 27,068 → 10,784 | 15 | `HairSample_Female.vrm` *(chỉnh tông tóc đồng & áo xanh ngọc)* | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/HairSample_Female.vrm) |
| `Aria` | Aria | `aria.glb` (401 KB) | 34,395 → 11,667 | 18 | `Sendagaya_Shibu.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm) |
| `QA` | QA | `qa.glb` (404 KB) | 31,211 → 10,889 | 18 | `Sendagaya_Shino.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `AntiHome` | Anti Home | `antihome.glb` (411 KB) | 39,548 → 12,868 | 18 | `Sakurada_Fumiriya.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sakurada_Fumiriya.vrm) |
| `AntiWork` | Anti Work | `antiwork.glb` (362 KB) | 24,858 → 10,764 | 15 | `HairSample_Male.vrm` *(chỉnh tông tóc xanh đen & áo lam)* | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/HairSample_Male.vrm) |
| `Mate20X` | Mate 20X | `mate20x.glb` (465 KB) | 45,058 → 20,685 | 15 | `Seed-san.vrm` *(gỡ mesh `robo_arm` vướng bàn)* | **VirtualCast, Inc.** | **VRM Public License 1.0** (`commercial: corporation`, `allowRedistribution: true`, `allowModificationRedistribution`, **ghi công bắt buộc**) | [vrm-c/vrm-specification](https://github.com/vrm-c/vrm-specification/tree/master/samples/Seed-san) · [VRM License 1.0](https://vrm.dev/en/licenses/1.0/index) |

> **Ghi công (Attribution):** Mô hình `Seed-san` (`assets/models/chars/mate20x.glb` và `assets/avatars/Mate20X.webp`) thuộc bản quyền **VirtualCast, Inc.**, sử dụng, tối ưu và phân phối lại theo **VRM Public License 1.0** (`https://vrm.dev/en/licenses/1.0/index`).

---

## 2. Nội thất & Cây xanh 3D (`assets/models/props/`) — Poly Haven CC0

Tất cả được tải từ API chính thức **Poly Haven** (`api.polyhaven.com`), đơn giản hoá lưới bằng `meshoptimizer`, nén texture 256/512px WebP và nén hình học **Draco** (`KHR_draco_mesh_compression`).

| Tệp (`KB`) | Triangles (gốc → nén) | Tài sản Poly Haven | Giấy phép | Nguồn |
| :--- | ---: | :--- | :--- | :--- |
| `potted_plant_01.glb` (173 KB) | 176,226 → 8,236 | `potted_plant_01` | **CC0 1.0 Universal** | [polyhaven.com/a/potted_plant_01](https://polyhaven.com/a/potted_plant_01) |
| `potted_plant_02.glb` (111 KB) | 69,806 → 3,508 | `potted_plant_02` | **CC0 1.0 Universal** | [polyhaven.com/a/potted_plant_02](https://polyhaven.com/a/potted_plant_02) |
| `potted_plant_04.glb` (80 KB) | 8,929 → 3,120 | `potted_plant_04` | **CC0 1.0 Universal** | [polyhaven.com/a/potted_plant_04](https://polyhaven.com/a/potted_plant_04) |
| `sofa_03.glb` (55 KB) | 8,004 → 2,401 | `sofa_03` | **CC0 1.0 Universal** | [polyhaven.com/a/sofa_03](https://polyhaven.com/a/sofa_03) |
| `modern_arm_chair_01.glb` (47 KB) | 8,916 → 2,673 | `modern_arm_chair_01` | **CC0 1.0 Universal** | [polyhaven.com/a/modern_arm_chair_01](https://polyhaven.com/a/modern_arm_chair_01) |
| `modern_coffee_table_01.glb` (33 KB) | 4,504 → 2,026 | `modern_coffee_table_01` | **CC0 1.0 Universal** | [polyhaven.com/a/modern_coffee_table_01](https://polyhaven.com/a/modern_coffee_table_01) |
| `desk_lamp_arm_01.glb` (67 KB) | 24,102 → 3,422 | `desk_lamp_arm_01` | **CC0 1.0 Universal** | [polyhaven.com/a/desk_lamp_arm_01](https://polyhaven.com/a/desk_lamp_arm_01) |
| `classic_laptop.glb` (75 KB) | 14,450 → 3,411 | `classic_laptop` | **CC0 1.0 Universal** | [polyhaven.com/a/classic_laptop](https://polyhaven.com/a/classic_laptop) |

---

## 3. Môi trường HDRI & PBR Texture (`assets/env/`, `assets/textures/`) — Poly Haven CC0

| Tệp | Kích thước | Tài sản Poly Haven | Giấy phép | Nguồn |
| :--- | ---: | :--- | :--- | :--- |
| `assets/env/day.hdr` | 370 KB (`512×256` RGBE) | `lebombo` (1k downsampled) | **CC0 1.0 Universal** | [polyhaven.com/a/lebombo](https://polyhaven.com/a/lebombo) |
| `assets/env/night.hdr` | 417 KB (`512×256` RGBE) | `modern_buildings_night` (1k downsampled) | **CC0 1.0 Universal** | [polyhaven.com/a/modern_buildings_night](https://polyhaven.com/a/modern_buildings_night) |
| `assets/textures/wood_albedo.webp`, `wood_rough.webp` | 41 KB + 7 KB (`512×512`) | `herringbone_parquet` | **CC0 1.0 Universal** | [polyhaven.com/a/herringbone_parquet](https://polyhaven.com/a/herringbone_parquet) |
| `assets/textures/oak_albedo.webp`, `oak_rough.webp` | 25 KB + 49 KB (`512×512`) | `oak_veneer_01` | **CC0 1.0 Universal** | [polyhaven.com/a/oak_veneer_01](https://polyhaven.com/a/oak_veneer_01) |

*(Kiến trúc tường, lam gỗ, vách kính QA, bàn làm việc, ghế xoay, tủ server, giá sạc Mate 20X, quầy cà phê, đèn thả, bảng trắng/bảng thông báo Canvas, tranh tường, khung cảnh thành phố ngày/đêm, kính lúp, hồ sơ bay và icon trạng thái được **tự dựng procedural** trong `src/office-build.js` và `src/avatar-rig.js`.)*

---

## 4. Thư viện & Bộ giải mã nhúng cục bộ (`vendor/three/`)

| Thành phần | Phiên bản | Giấy phép |
| :--- | :--- | :--- |
| `three` (`three.module.js`, `three.core.js`, `three-addons.module.js`) | `0.187.0` | MIT License |
| Google Draco glTF WASM decoder (`vendor/three/draco/`) | bundled in `three@0.187.0` | Apache License 2.0 |
| `meshoptimizer` JS decoder (bundled in `three-addons.module.js`) | bundled in `three@0.187.0` | MIT License |
| `esbuild` (devDependency build-time only) | `^0.25.0` | MIT License |
