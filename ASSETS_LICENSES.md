# ASSETS_LICENSES.md — Nguồn gốc & Giấy phép Tài sản 3D (`van-phong-3d`)

> Mọi tài sản 3D, HDRI, texture và thư viện trong repo này đều **miễn phí (ngân sách 0)**, có giấy phép mở rõ ràng cho phép sử dụng, chỉnh sửa và phân phối lại (CC0 1.0 Universal, VRM Public License 1.0, MIT, Apache 2.0). **Không** dùng nhân vật hay thương hiệu từ trò chơi/phim có bản quyền.
> Metadata giấy phép của từng `.vrm` gốc đã được đọc và xác minh trực tiếp từ block JSON nhúng trong binary glTF/VRM trước khi tối ưu nén WebP + Meshopt/Draco.

---

## 1. 10 Nhân vật 3D (Rigged Humanoid GLB — `assets/models/chars/` & chân dung `assets/avatars/`)

Tất cả 10 file `.glb` được tối ưu từ `.vrm` gốc bằng `@gltf-transform` (rút gọn morph thừa, giữ 4 biểu cảm `blink`/`happy`/`relaxed`/`sad`, giữ nguyên 100% độ chi tiết mesh khuôn mặt, **gộp primitive theo vật liệu** và **đóng gói texture atlas cho thân + tóc** ở 4 nhân vật khu mẫu M0b giúp hạ từ `68` xuống `50` primitive, nén WebP + `EXT_meshopt_compression`). Kèm 4 bản `*_lod.glb` (mobile LOD1 tự nạp trên Android/iOS, giảm ~35–40% tam giác, giữ đủ `3` skin & `22` xương humanoid).

| Agent ID | Tên hiển thị | Tệp đích (`KB`) | Triangles (gốc → nén / LOD1) | Primitives | Mẫu gốc | Tác giả | Giấy phép (xác minh từ header VRM) | Nguồn |
| :--- | :--- | :--- | ---: | ---: | :--- | :--- | :--- | :--- |
| `Bep` | Chị Bẹp | `bep.glb` (503 KB) · `bep_lod.glb` (311 KB) | 33,758 → 11,670 / 7,212 | 12 | `Darkness_Shibu.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Darkness_Shibu.vrm) · [VRoid License](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use-) |
| `U` | Ú | `u.glb` (478 KB) · `u_lod.glb` (308 KB) | 26,130 → 10,746 / 6,762 | 13 | `Vita.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vita.vrm) |
| `Vit` | Vịt Búp | `vit.glb` (471 KB) · `vit_lod.glb` (323 KB) | 25,834 → 11,620 / 8,454 | 12 | `Vivi.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vivi.vrm) |
| `Bup` | Búp | `bup.glb` (406 KB) | 28,928 → 10,864 | 17 | `Victoria_Rubin.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Victoria_Rubin.vrm) |
| `Lumi` | Lumi | `lumi.glb` (361 KB) | 27,068 → 10,784 | 15 | `HairSample_Female.vrm` *(chỉnh tông tóc đồng & áo xanh ngọc)* | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/HairSample_Female.vrm) |
| `Aria` | Aria | `aria.glb` (401 KB) | 34,395 → 11,667 | 18 | `Sendagaya_Shibu.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm) |
| `QA` | QA | `qa.glb` (446 KB) · `qa_lod.glb` (300 KB) | 31,211 → 10,889 / 7,011 | 13 | `Sendagaya_Shino.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `AntiHome` | Anti Home | `antihome.glb` (411 KB) | 39,548 → 12,868 | 18 | `Sakurada_Fumiriya.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sakurada_Fumiriya.vrm) |
| `AntiWork` | Anti Work | `antiwork.glb` (362 KB) | 24,858 → 10,764 | 15 | `HairSample_Male.vrm` *(chỉnh tông tóc xanh đen & áo lam)* | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/HairSample_Male.vrm) |
| `Mate20X` | Mate 20X | `mate20x.glb` (465 KB) | 45,058 → 20,685 | 15 | `Seed-san.vrm` *(gỡ mesh `robo_arm` vướng bàn)* | **VirtualCast, Inc.** | **VRM Public License 1.0** (`commercial: corporation`, `allowRedistribution: true`, `allowModificationRedistribution`, **ghi công bắt buộc**) | [vrm-c/vrm-specification](https://github.com/vrm-c/vrm-specification/tree/master/samples/Seed-san) · [VRM License 1.0](https://vrm.dev/en/licenses/1.0/index) |

> **Ghi công (Attribution):** Mô hình `Seed-san` (`assets/models/chars/mate20x.glb` và `assets/avatars/Mate20X.webp`) thuộc bản quyền **VirtualCast, Inc.**, sử dụng, tối ưu và phân phối lại theo **VRM Public License 1.0** (`https://vrm.dev/en/licenses/1.0/index`).
>
> **Thẩm định ứng viên khác theo `D3_ART_DIRECTION.md` §3:** Đã kiểm tra [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) (**MIT License**, `~4.11 GB` repo, định dạng `.fbx` cũ). Do dung lượng nặng, phong cách mô phỏng thực cũ và phản hồi M0 giữ bộ nhân vật VRoid xinh đồng bộ thẩm mỹ bán thực ấm áp, M0b **không đóng gói** Rocketbox và giữ 4 mẫu VRoid Studio Beta **CC0 1.0 Universal** (`Bep`, `U`, `Vit`, `QA`).

---

## 1b. Khu mẫu M0b Cycles Baked (`assets/models/m0b/`) — Tự dựng + Lightmap Cycles

Toàn bộ kiến trúc và nội thất tĩnh khu mẫu (sàn gỗ sồi sáng pha `herringbone_parquet` CC0, tường cắt góc nhà búp bê, khung cửa sổ 4×2, thảm pastel viền mềm, bàn điều phối hồng vỏ sò của Chị Bẹp, 2 bàn maker gỗ sồi, ghế xoay công thái học, quầy pantry có máy pha cà phê & bình nước, kệ sách, 3 tranh tường procedural, khung nhôm phòng kính QA, 5 chậu gốm, 3 đèn thả trần, đệm mèo) được **tự dựng procedural** bởi [`scripts/blender/bake_m0b_showcase.py`](./scripts/blender/bake_m0b_showcase.py), bake ánh sáng ngày & đêm bằng **Blender 3.6.23 LTS Cycles CPU + OpenImageDenoise** (`1280×1280`, 36 adaptive samples, Filmic `Medium High Contrast`), rồi gộp thành **1 primitive duy nhất (`1` draw call)**.

| Tệp | Kích thước | Thông số | Giấy phép |
| :--- | ---: | :--- | :--- |
| `assets/models/m0b/room_baked.glb` | 441.4 KB (`451,992 B`) | `29,072` tris, `1` primitive (`EXT_meshopt_compression`) | Tự dựng procedural (thuộc repo; tex sàn gốc Poly Haven CC0) |
| `assets/models/m0b/bake_day.webp` | 178.6 KB (`182,916 B`) | `1280×1280` WebP q=90 (Cycles ngày + nắng xiên + AO) | Sản phẩm bake tự dựng (dùng Blender 3.6 LTS — GPL-3.0 chỉ áp dụng cho phần mềm, không áp lên file xuất) |
| `assets/models/m0b/bake_night.webp` | 141.9 KB (`145,298 B`) | `1280×1280` WebP q=90 (Cycles đêm + đèn thả ấm + AO) | Sản phẩm bake tự dựng |

*(Tổng gói khu mẫu bake: **`761.9 KB`**. Lưu ý: gói portable Blender 3.6.23 LTS nằm trong `tmp/` bị `.gitignore` chặn, không commit vào repo.)*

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

*(Vách kính QA động, dải LED trạng thái, bầu trời ngày/đêm ngoài cửa sổ, nắng xiên cộng hưởng, 4 màn hình code cuộn gộp atlas, bảng trắng kế hoạch Chị Bẹp, biển `MUSE NEXT · STUDIO 3D`, hạt bụi nắng/khói cà phê/pháo giấy, bóng chat, 4 nhãn khu mở rộng mục 3b gộp atlas, mèo văn phòng `Miu`, kính lúp, cốc nước và icon trạng thái được **tự dựng procedural** trong `src/showcase-m0b.js` và `src/avatar-rig.js`.)*

---

## 4. Thư viện & Bộ giải mã nhúng cục bộ (`vendor/three/`)

| Thành phần | Phiên bản | Giấy phép |
| :--- | :--- | :--- |
| `three` (`three.module.js`, `three.core.js`, `three-addons.module.js`) | `0.187.0` | MIT License |
| Google Draco glTF WASM decoder (`vendor/three/draco/`) | bundled in `three@0.187.0` | Apache License 2.0 |
| `meshoptimizer` JS decoder (bundled in `three-addons.module.js`) | bundled in `three@0.187.0` | MIT License |
| `esbuild` (devDependency build-time only) | `^0.25.0` | MIT License |
| `Blender LTS` (công cụ bake ngoại tuyến trong `tmp/`, không commit) | `3.6.23` | GPL-3.0 (đầu ra `.glb`/`.webp` không ràng buộc GPL) |
| `@gltf-transform/*`, `sharp`, `meshoptimizer`, `draco3dgltf` (script tối ưu ngoại tuyến) | build-time scratch | MIT / Apache-2.0 |
