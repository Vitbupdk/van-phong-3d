# ASSETS_LICENSES.md — Nguồn gốc & Giấy phép Tài sản 3D (`van-phong-3d`)

> Mọi tài sản 3D, HDRI, texture và thư viện trong repo này đều **miễn phí (ngân sách 0)**, có giấy phép mở rõ ràng cho phép sử dụng, chỉnh sửa và phân phối lại (CC0 1.0 Universal, VRM Public License 1.0, MIT, Apache 2.0). **Không** dùng nhân vật hay thương hiệu từ trò chơi/phim có bản quyền.
> Metadata giấy phép của từng `.vrm` gốc đã được đọc và xác minh trực tiếp từ block JSON nhúng trong binary glTF/VRM trước khi tối ưu nén WebP + Meshopt/Draco.

---

## 1. 10 Nhân vật 3D (Rigged Humanoid GLB — `assets/models/chars/` & chân dung `assets/avatars/`)

Tất cả 10 file `.glb` được tối ưu từ `.vrm` gốc bằng `@gltf-transform` (rút gọn morph thừa, giữ 4 biểu cảm `blink`/`happy`/`relaxed`/`sad`, **đóng gói texture atlas cho thân (`Body`), tóc (`Hair`) và nhóm `OPAQUE` khuôn mặt** — giữ nguyên `BLEND` lông mày/mi/mắt sáng & morph — giúp giảm từ **`827` gốc → `166` (M0) → `92` primitives (M1, -89%)**, nén WebP + `EXT_meshopt_compression`). Đủ **10 bản `*_lod.glb`** (`2.54 MB` tổng, `80.0k` tris, tự nạp trên mobile và nhân vật xa trên PC, giữ đủ `skins` & `22` xương humanoid).

| Agent ID | Tên hiển thị | Tệp đích (`KB`) | Triangles (gốc → nén / LOD1) | Primitives | Mẫu gốc | Tác giả | Giấy phép (xác minh từ header VRM) | Nguồn |
| :--- | :--- | :--- | ---: | ---: | :--- | :--- | :--- | :--- |
| `Bep` | Chị Bẹp | `bep.glb` (449 KB) · `bep_lod.glb` (257 KB) | 33,758 → 11,670 / 6,966 | 9 | `Darkness_Shibu.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Darkness_Shibu.vrm) · [VRoid License](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use-) |
| `U` | Ú | `u.glb` (428 KB) · `u_lod.glb` (257 KB) | 26,130 → 10,746 / 6,546 | 10 | `Vita.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vita.vrm) |
| `Vit` | Vịt Búp | `vit.glb` (420 KB) · `vit_lod.glb` (271 KB) | 25,834 → 11,620 / 8,280 | 9 | `Vivi.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vivi.vrm) |
| `Bup` | Búp | `bup.glb` (414 KB) · `bup_lod.glb` (248 KB) | 28,928 → 10,864 / 6,688 | 10 | `Victoria_Rubin.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Victoria_Rubin.vrm) |
| `Lumi` | Lumi | `lumi.glb` (346 KB) · `lumi_lod.glb` (231 KB) | 27,068 → 10,784 / 7,470 | 10 | `HairSample_Female.vrm` *(chỉnh tông tóc đồng & áo xanh ngọc)* | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/HairSample_Female.vrm) |
| `Aria` | Aria | `aria.glb` (400 KB) · `aria_lod.glb` (246 KB) | 34,395 → 11,667 / 7,121 | 9 | `Sendagaya_Shibu.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm) |
| `QA` | QA | `qa.glb` (400 KB) · `qa_lod.glb` (249 KB) | 31,211 → 10,889 / 6,797 | 10 | `Sendagaya_Shino.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `AntiHome` | Anti Home | `antihome.glb` (408 KB) · `antihome_lod.glb` (247 KB) | 39,548 → 12,868 / 7,480 | 9 | `Sakurada_Fumiriya.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sakurada_Fumiriya.vrm) |
| `AntiWork` | Anti Work | `antiwork.glb` (352 KB) · `antiwork_lod.glb` (225 KB) | 24,858 → 10,764 / 6,928 | 9 | `HairSample_Male.vrm` *(chỉnh tông tóc xanh đen & áo lam)* | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/HairSample_Male.vrm) |
| `Mate20X` | Mate 20X | `mate20x.glb` (484 KB) · `mate20x_lod.glb` (308 KB) | 45,058 → 20,685 / 15,709 | 7 | `Seed-san.vrm` *(gỡ mesh `robo_arm` vướng bàn)* | **VirtualCast, Inc.** | **VRM Public License 1.0** (`commercial: corporation`, `allowRedistribution: true`, `allowModificationRedistribution`, **ghi công bắt buộc**) | [vrm-c/vrm-specification](https://github.com/vrm-c/vrm-specification/tree/master/samples/Seed-san) · [VRM License 1.0](https://vrm.dev/en/licenses/1.0/index) |

*(Ghi chú thẩm định M1: đã kiểm tra header VRM và tài liệu chính thức của `AvatarSample_A/B/C` trong `vroid/stable` — không phải CC0 (`licenseName: Other`), nên không thay thế `Seed-san` và giữ nguyên bộ **9 VRoid Beta CC0 1.0 + 1 `Seed-san` VRM Public License 1.0** đã xác minh đầy đủ, khác biệt rõ kiểu dáng.)*

> **Ghi công (Attribution):** Mô hình `Seed-san` (`assets/models/chars/mate20x.glb` và `assets/avatars/Mate20X.webp`) thuộc bản quyền **VirtualCast, Inc.**, sử dụng, tối ưu và phân phối lại theo **VRM Public License 1.0** (`https://vrm.dev/en/licenses/1.0/index`).
>
> **Thẩm định ứng viên khác theo `D3_ART_DIRECTION.md` §3:** Đã kiểm tra [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) (**MIT License**, `~4.11 GB` repo, định dạng `.fbx` cũ). Do dung lượng nặng, phong cách mô phỏng thực cũ và phản hồi M0 giữ bộ nhân vật VRoid xinh đồng bộ thẩm mỹ bán thực ấm áp, M0b **không đóng gói** Rocketbox và giữ 4 mẫu VRoid Studio Beta **CC0 1.0 Universal** (`Bep`, `U`, `Vit`, `QA`).

---

## 1b. Toàn văn phòng M1 Cycles Baked (`assets/models/m1/`) — 9 khu + §3b

Toàn bộ kiến trúc và nội thất tĩnh **`12.4 m × 8.8 m`** (sàn gỗ sồi mật ong `herringbone_parquet` CC0, rèm cam đất xếp ly, 7 thảm hoa văn procedural `UVArt`, 6 tranh treo tường màu rực rỡ, 10 ghế xoay màu riêng từng Agent, bàn điều phối hồng vỏ sò Chị Bẹp, 5 bàn maker, phòng kỹ sư R4 3 màn hình, phòng máy 2 tủ server + giá sạc Mate 20X, bàn làm từ xa laptop cạnh cửa sổ 6×2, pantry + kệ sách cầu vồng, ban công gỗ teak trồng hoa, góc thể dục yoga/xe đạp/tạ, giường ngủ trưa, sofa cam đất + bàn cờ vua + tay cầm game, bàn bóng bàn xanh dương, 5 đèn thả màu & dây đèn ấm) được **tự dựng procedural** bởi [`scripts/blender/bake_m1_office.py`](./scripts/blender/bake_m1_office.py), bake ánh sáng ngày & đêm bằng **Blender 3.6.23 LTS Cycles CPU + OpenImageDenoise** (`1536×1536`, 30 adaptive samples, Filmic `Medium High Contrast`, `5m46s`), gộp thành **1 primitive duy nhất (`1` draw call)**.

| Tệp | Kích thước | Thông số | Giấy phép |
| :--- | ---: | :--- | :--- |
| `assets/models/m1/room_baked.glb` | 509.2 KB | `25,784` tris, `1` primitive (`EXT_meshopt_compression`) | Tự dựng procedural (thuộc repo; tex gỗ gốc Poly Haven CC0) |
| `assets/models/m1/bake_day.webp` | 405.2 KB | `1536×1536` WebP q=90 (Cycles ngày nắng ấm + AO + hoa văn thảm/tranh) | Sản phẩm bake tự dựng (Blender GPL-3.0 không áp lên file xuất) |
| `assets/models/m1/bake_night.webp` | 327.3 KB | `1536×1536` WebP q=90 (Cycles đêm đèn dây + 5 đèn thả ấm + AO) | Sản phẩm bake tự dựng |

*(Tổng gói toàn văn phòng bake: **`1.21 MB`**.)*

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

*(Vách kính QA & lan can kính ban công động, đèn beacon trạng thái QA nhỏ gọn, LED tủ server, bầu trời ngày/đêm 6×2, nắng xiên cộng hưởng, 14 màn hình code/TV gộp atlas, bảng trắng kế hoạch & bảng thông báo treo sát tường, biển `MUSE NEXT · STUDIO 3D`, 12 nhãn khu dán sàn trong phòng, bóng bàn cam nảy, tập hồ sơ bay maker→QA, hạt bụi nắng/đèn dây/khói cà phê/pháo giấy, mèo `Miu` đi dạo được **tự dựng procedural** trong `src/office-m1.js`, `src/life-fsm.js` và `src/avatar-rig.js`.)*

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
