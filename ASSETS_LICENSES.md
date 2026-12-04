# ASSETS_LICENSES.md — Nguồn gốc & Giấy phép Tài sản 3D (`van-phong-3d`)

> Mọi tài sản 3D, HDRI, texture và thư viện trong repo này đều **miễn phí (ngân sách 0)**, có giấy phép mở rõ ràng cho phép sử dụng, chỉnh sửa và phân phối lại (CC0 1.0 Universal, VRM Public License 1.0, MIT, Apache 2.0). **Không** dùng nhân vật hay thương hiệu từ trò chơi/phim có bản quyền.
> Metadata giấy phép của từng `.vrm` gốc đã được đọc và xác minh trực tiếp từ block JSON nhúng trong binary glTF/VRM trước khi tối ưu nén WebP + Meshopt/Draco.

---

## 1. 10 Nhân vật 3D (Rigged Humanoid GLB — `assets/models/chars/` & chân dung `assets/avatars/`)

Tất cả 10 file `.glb` được tối ưu từ `.vrm` gốc bằng `@gltf-transform` (rút gọn morph thừa, giữ 4 biểu cảm `blink`/`happy`/`relaxed`/`sad`, **đóng gói texture atlas `Body` + `Hair` + `Face` (`OPAQUE`, `Eyeline+Brow`, `Highlight+Extra`) có nhân đúng `baseColorFactor` tuyến tính (`sRGB→linear→sRGB`) tách tile theo `(tex, color)` khớp 1:1 ảnh đại diện**, ép `OPAQUE`/`MASK` trên `Body`/`Hair` để chống mờ bóng ma, giảm từ **`827` gốc → `166` (M0) → `92` (M1) → `74` primitives (M1b, -91.1%)**, nén WebP + `EXT_meshopt_compression`). Đủ **10 bản `*_lod.glb`** (`2,489 KB` tổng, `86,297` tris, tự nạp trên mobile và nhân vật xa trên PC, giữ đủ `skins` & `22` xương humanoid).

| Agent ID | Tên hiển thị | Tệp đích (`KB`) | Triangles (gốc → nén / LOD1) | Primitives | Mẫu gốc | Tác giả | Giấy phép (xác minh từ header VRM) | Nguồn |
| :--- | :--- | :--- | ---: | ---: | :--- | :--- | :--- | :--- |
| `Bep` | Chị Bẹp | `bep.glb` (467 KB) · `bep_lod.glb` (250 KB) | 33,758 → 11,670 / 7,668 | 7 | `Darkness_Shibu.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Darkness_Shibu.vrm) · [VRoid License](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use-) |
| `U` | Ú | `u.glb` (428 KB) · `u_lod.glb` (250 KB) | 26,130 → 10,746 / 7,242 | 8 | `Vita.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vita.vrm) |
| `Vit` | Vịt Búp | `vit.glb` (416 KB) · `vit_lod.glb` (263 KB) | 25,834 → 11,620 / 8,982 | 7 | `Vivi.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vivi.vrm) |
| `Bup` | Búp | `bup.glb` (413 KB) · `bup_lod.glb` (241 KB) | 28,928 → 10,864 / 7,394 | 8 | `Victoria_Rubin.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Victoria_Rubin.vrm) |
| `Lumi` | Lumi | `lumi.glb` (338 KB) · `lumi_lod.glb` (224 KB) | 27,068 → 10,784 / 8,188 | 8 | `HairSample_Female.vrm` *(tóc đen tím khớp avatar & áo xanh ngọc)* | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/HairSample_Female.vrm) |
| `Aria` | Aria | `aria.glb` (388 KB) · `aria_lod.glb` (238 KB) | 34,395 → 11,667 / 7,873 | 7 | `Sendagaya_Shibu.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm) |
| `QA` | QA | `qa.glb` (392 KB) · `qa_lod.glb` (242 KB) | 31,211 → 10,889 / 7,537 | 8 | `Sendagaya_Shino.vrm` | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `AntiHome` | Anti Home | `antihome.glb` (391 KB) · `antihome_lod.glb` (241 KB) | 39,548 → 11,946 / 8,330 | 7 | `Sakurada_Fumiriya.vrm` *(tóc cam đồng thống nhất; cắt da chân khuất dưới quần dài)* | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sakurada_Fumiriya.vrm) |
| `AntiWork` | Anti Work | `antiwork.glb` (344 KB) · `antiwork_lod.glb` (217 KB) | 24,858 → 10,764 / 7,656 | 7 | `HairSample_Male.vrm` *(tóc xanh đen & áo lam rực)* | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** (`commercial: Allow`) | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/HairSample_Male.vrm) |
| `Mate20X` | Mate 20X | `mate20x.glb` (529 KB) · `mate20x_lod.glb` (323 KB) | 45,058 → 20,685 / 15,427 | 7 | `Seed-san.vrm` *(gỡ mesh `robo_arm` vướng bàn)* | **VirtualCast, Inc.** | **VRM Public License 1.0** (`commercial: corporation`, `allowRedistribution: true`, `allowModificationRedistribution`, **ghi công bắt buộc**) | [vrm-c/vrm-specification](https://github.com/vrm-c/vrm-specification/tree/master/samples/Seed-san) · [VRM License 1.0](https://vrm.dev/en/licenses/1.0/index) |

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

> **Ảnh đại diện (`assets/avatars/*.webp`, `256×256` WebP):** Từ M1c, toàn bộ **10 ảnh chân dung** được render trực tiếp từ chính 10 file `.glb` tối ưu ở bảng trên (cùng góc telephoto `26°`, nền gradient màu riêng từng agent, ánh sáng Phong/Lambert giống cảnh 3D), kế thừa nguyên vẹn giấy phép tương ứng (9 **CC0 1.0 Universal** + 1 `Mate20X.webp` từ `Seed-san` **VRM Public License 1.0** có ghi công **VirtualCast, Inc.**).

---

## 3b. Hoạt ảnh & Máy trạng thái hành vi (`src/avatar-rig.js`, `src/life-fsm.js`)

- **100% hoạt ảnh tự viết procedural (quaternion kinematic theo thời gian & quãng đường di chuyển)** ngay trong mã nguồn repo — **không sử dụng** clip BVH/FBX bên thứ ba (không dùng Mixamo hay tài sản hoạt ảnh độc quyền từ trò chơi/phim).
- Bao gồm: đứng tự nhiên (tay thả xuôi, thở nhẹ, đổi trọng tâm), phản hồi khi được chọn (vẫy tay + gật đầu + cười rạng rỡ), chớp mắt đơn/kép & cười nhẹ (`blink`/`happy`/`relaxed`/`sad` blendshape gốc của từng `.vrm`), đi bộ đồng bộ quãng đường (`walkDist` — nâng gối pha vung, đánh tay đối xứng, không trượt chân), ngồi gõ phím, uống nước/cà phê pantry, đánh bóng bàn qua lại đồng bộ bóng cam + vợt, yoga giãn cơ & đạp xe thể dục, ngồi sofa game/cờ, đọc sách, ngắm ban công, ngủ trưa trên giường, đập tay & vỗ tay QA ĐẠT, trao đổi QA FAIL, kiểm tra QA với kính lúp, đường đi BFS tránh vật cản (`buildWalkPath`) và FSM §3b (`createLifeFsm`).
- **Giấy phép:** mã nguồn gốc thuộc repository `Vitbupdk/van-phong-3d` (tự phát triển, ngân sách `0`, được phép sử dụng & phân phối tự do trong dự án).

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
