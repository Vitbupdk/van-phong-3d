# ASSETS_LICENSES.md — Nguồn gốc & Giấy phép Tài sản 3D (`van-phong-3d`)

> Mọi tài sản 3D, HDRI, texture và thư viện trong repo này đều **miễn phí (ngân sách 0)**, có giấy phép mở rõ ràng cho phép sử dụng, chỉnh sửa và phân phối lại (**100% CC0 1.0 Universal** cho toàn bộ 9 nhân vật 3D & nội thất/HDRI, MIT, Apache 2.0). **Không** dùng nhân vật hay thương hiệu từ trò chơi/phim có bản quyền.
> Metadata giấy phép của từng `.vrm` gốc đã được đọc và xác minh trực tiếp từ block JSON nhúng trong binary glTF/VRM trước khi tối ưu nén WebP + Meshopt/Draco.

---

## 1. 9 Nhân vật nữ 3D (16–22 tuổi) & Thiết bị Mate 20X (`assets/models/chars/` & `assets/avatars/`)

> **Quy định M2b của Operator (05/12/2026):** Toàn bộ **9 nhân vật con người** (`Bep`, `U`, `Vit`, `Bup`, `Lumi`, `Aria`, `QA`, `AntiHome`, `AntiWork`) đều là **NỮ, 16–22 tuổi**, khớp avatar gốc của Operator (`AVATAR/Muse/*.jpg`: tóc, màu mắt, trang phục, màu chủ đạo, phụ kiện). **`Mate 20X`** không phải nhân vật — chỉ hiển thị bằng **mô hình/biểu tượng 3D điện thoại thông minh trên giá sạc** tại Phòng máy (`server`) và icon điện thoại `assets/avatars/Mate20X.webp` (đã gỡ bỏ `mate20x.glb` / `Seed-san.vrm` khỏi repo).

Tất cả **9 file `.glb` + 9 `*_lod.glb`** (`2,190 KB` tổng LOD1, `78,231` tris — giảm `300 KB` & `8,066` tris so với M2) được dẫn xuất **100% từ 4 mẫu nữ VRoid Studio Beta CC0 1.0 Universal** (`pixiv Inc.`), tô lại texture tóc/mắt/da/trang phục chính xác bằng `sharp` + `@gltf-transform` (ép `OPAQUE`/`MASK` chống mờ bóng ma), gắn **phụ kiện 3D tự dựng procedural** trực tiếp lên xương `head`/`neck` (1 palette primitive/xương: kính gọng tròn/cầu đôi, búi tóc cao, đuôi ngựa thấp/lệch, mũ hoodie nỉ xám trùm đầu + dây tai nghe trắng, choker đen + dây chuyền vàng/bạc, khuyên chữ thập bạc, trâm hoa bướm cổ phong + giọt ngọc), giữ 4 biểu cảm `blink`/`happy`/`relaxed`/`sad` & nén `EXT_meshopt_compression` + WebP.

| Agent ID | Tên hiển thị | Tệp đích (`KB`) | Triangles (chính / LOD1) | Primitives | Khung nữ CC0 gốc & đặc điểm M2b | Tác giả mẫu gốc | Giấy phép | Nguồn |
| :--- | :--- | :--- | ---: | ---: | :--- | :--- | :--- | :--- |
| `Bep` | Chị Bẹp (nữ) | `bep.glb` (421 KB) · `bep_lod.glb` (248 KB) | 12,992 / 9,084 | 8 | `Darkness_Shibu.vrm` · nâu búi cao, kính tròn cầu đôi, len kem + váy hồng phấn | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Darkness_Shibu.vrm) |
| `U` | Ú (nữ) | `u.glb` (367 KB) · `u_lod.glb` (236 KB) | 10,967 / 7,693 | 8 | `Sendagaya_Shino.vrm` *(thay `Vita`)* · tóc dài xám khói ombré, mắt xám xanh, áo đen khoá kéo + khoác denim xanh thép, dây chuyền bạc | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `Vit` | Vịt Búp (nữ) | `vit.glb` (366 KB) · `vit_lod.glb` (234 KB) | 11,821 / 8,121 | 8 | `Sendagaya_Shibu.vrm` · nâu sáng tro buộc đuôi ngựa thấp, mắt hazel, tank-top than + váy be cát | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm) |
| `Bup` | Búp (nữ) | `bup.glb` (362 KB) · `bup_lod.glb` (231 KB) | 11,625 / 7,925 | 8 | `Sendagaya_Shibu.vrm` · bob nâu sô-cô-la ngang cằm, má hồng đào, áo hai dây trắng + khoác nâu hờ | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm) |
| `Lumi` | Lumi (nữ) | `lumi.glb` (375 KB) · `lumi_lod.glb` (245 KB) | 12,519 / 9,245 | 8 | `Sendagaya_Shino.vrm` · tóc dài xám than, hoodie nỉ xám bạc trùm đầu, kính tròn đen, tai nghe dây trắng | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `Aria` | Aria (nữ) | `aria.glb` (372 KB) · `aria_lod.glb` (242 KB) | 12,777 / 9,077 | 8 | `Sendagaya_Shibu.vrm` · tóc đen đuôi ngựa thấp lệch, nốt ruồi dưới mắt, kính tròn, khuyên chữ thập bạc, cổ lọ đen + khoác sọc trắng xám | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm) |
| `QA` | QA (nữ) | `qa.glb` (376 KB) · `qa_lod.glb` (244 KB) | 11,895 / 8,621 | 8 | `Sendagaya_Shino.vrm` · tóc dài sóng nâu mật ong, kính tròn vàng cầu đôi, choker đen + dây mặt tròn vàng, áo cổ V đen | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `AntiHome` | Anti Home (nữ) | `antihome.glb` (372 KB) · `antihome_lod.glb` (239 KB) | 11,407 / 8,133 | 8 | `Sendagaya_Shino.vrm` *(đổi từ nam `Sakurada_Fumiriya`)* · tóc dài tím oải hương pastel, mắt xanh sapphire, kính tròn bạc, top đen-tím than | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `AntiWork` | Anti Work (nữ) | `antiwork.glb` (405 KB) · `antiwork_lod.glb` (271 KB) | 12,846 / 10,262 | 8 | `Vivi.vrm` *(đổi từ nam `HairSample_Male`)* · bob đen nâu cổ phong 2 búi nhỏ, trâm hoa bướm xanh-trắng + giọt ngọc, mắt xanh xám, váy lụa xanh pastel | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vivi.vrm) |
| `Mate20X` | Mate 20X *(thiết bị)* | Procedural Three.js *(không có `.glb`)* | ~240 tris | 4 | **Điện thoại thông minh 3D trên giá sạc** tại Phòng máy (`src/avatar-rig.js`) + icon `Mate20X.webp` (`4.9 KB`) | Tự dựng trong repo | Thuộc repo (tự tạo) | `src/avatar-rig.js` |

*(Ghi chú giấy phép VRoid Studio Beta: [pixiv VRoid License FAQ](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use-) xác nhận bộ mẫu beta trên là **CC0 1.0 Universal**, `commercial: Allow`, cho phép chỉnh sửa & phân phối lại. Phụ kiện 3D trên `head`/`neck` là hình học procedural tự viết trong repo. `Sakurada_Fumiriya.vrm`, `HairSample_Male.vrm`, `Vita.vrm`, và `Seed-san.vrm` đã được loại bỏ khỏi gói phát hành từ M2b.)*

> **Thẩm định ứng viên khác theo `D3_ART_DIRECTION.md` §3:** Đã kiểm tra [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) (**MIT License**, `~4.11 GB` repo, định dạng `.fbx` cũ) — không đóng gói do dung lượng nặng và lệch thẩm mỹ; `AvatarSample_A/B/C` (`vroid/stable`) có `licenseName: Other` (không phải CC0) nên không sử dụng.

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

> **Ảnh đại diện (`assets/avatars/*.webp`, `256×256` WebP):** Từ M2b, **9 ảnh chân dung** (`Bep`, `U`, `Vit`, `Bup`, `Lumi`, `Aria`, `QA`, `AntiHome`, `AntiWork`, `6.1–14.9 KB`) nén trực tiếp từ **avatar gốc do Operator cung cấp** (chỉ cắt khung vuông cân mặt & nén WebP, **không sửa nội dung/màu sắc ảnh**, sử dụng nội bộ dự án của Operator). Riêng `Mate20X.webp` (`4.9 KB`) là **biểu tượng SVG điện thoại 24/7 tự dựng** trong repo (không phải nhân vật).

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
