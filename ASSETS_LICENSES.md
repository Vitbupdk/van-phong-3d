# ASSETS_LICENSES.md — Nguồn gốc & Giấy phép Tài sản 3D (`van-phong-3d`)

> Mọi tài sản 3D, HDRI, texture và thư viện trong repo này đều **miễn phí (ngân sách 0)**, có giấy phép mở rõ ràng cho phép sử dụng, chỉnh sửa và phân phối lại (**100% CC0 1.0 Universal** cho toàn bộ 9 nhân vật 3D & nội thất/HDRI, MIT, Apache 2.0). **Không** dùng nhân vật hay thương hiệu từ trò chơi/phim có bản quyền.
> Metadata giấy phép của từng `.vrm` gốc đã được đọc và xác minh trực tiếp từ block JSON nhúng trong binary glTF/VRM trước khi tối ưu nén WebP + Meshopt/Draco.

---

## 1. 9 Nhân vật nữ 3D (16–22 tuổi) & Thiết bị Mate 20X (`assets/models/chars/` & `assets/avatars/`)

> **Quy định M2b của Operator (05/12/2026):** Toàn bộ **9 nhân vật con người** (`Bep`, `U`, `Vit`, `Bup`, `Lumi`, `Aria`, `QA`, `AntiHome`, `AntiWork`) đều là **NỮ, 16–22 tuổi**, khớp avatar gốc của Operator (`AVATAR/Muse/*.jpg`: tóc, màu mắt, trang phục, màu chủ đạo, phụ kiện). **`Mate 20X`** không phải nhân vật — chỉ hiển thị bằng **mô hình/biểu tượng 3D điện thoại thông minh trên giá sạc** tại Phòng máy (`server`) và icon điện thoại `assets/avatars/Mate20X.webp` (đã gỡ bỏ `mate20x.glb` / `Seed-san.vrm` khỏi repo).

Tất cả **9 file `.glb` + 9 `*_lod.glb`** (`1,895 KB` tổng LOD1, `78,231` tris — giảm `295 KB` so với M2b nhờ gộp `Face.baked_fop_mat` về `8` primitive & dọn `14` texture thừa/mô hình) được dẫn xuất **100% từ 4 mẫu nữ VRoid Studio Beta CC0 1.0 Universal** (`pixiv Inc.`). Từ **M2c**, mỗi nhân vật được **điêu khắc hình học 3D khuôn mặt riêng (`Face.baked` diffeomorphism + đồng bộ morph target `blink`/`happy`/`relaxed`/`sad`)** về độ rộng hàm, độ thon cằm, độ đầy má, tỉ lệ/độ xếch/khoảng cách mắt, sống mũi, độ rộng miệng, dáng mày, kết hợp vẽ trang điểm riêng (undertone da, phấn mắt, bọng mắt, khối mũi, dáng/bóng môi, viền mống mắt, nốt ruồi Aria) bằng `sharp` + `@gltf-transform` (ép `OPAQUE`/`MASK` chống mờ bóng ma), giữ nguyên **phụ kiện 3D procedural** trên xương `head` (kính gọng tròn/cầu đôi, búi tóc cao, đuôi ngựa thấp/lệch, mũ hoodie nỉ xám + dây tai nghe trắng, choker đen + dây chuyền vàng/bạc, khuyên chữ thập bạc, trâm hoa bướm cổ phong + giọt ngọc) & nén `EXT_meshopt_compression` + WebP.

| Agent ID | Tên hiển thị | Tệp đích (`KB`) | Triangles (chính / LOD1) | Primitives | Khung nữ CC0 gốc & đặc điểm M2c | Tác giả mẫu gốc | Giấy phép | Nguồn |
| :--- | :--- | :--- | ---: | ---: | :--- | :--- | :--- | :--- |
| `Bep` | Chị Bẹp (nữ) | `bep.glb` (308 KB) · `bep_lod.glb` (209 KB) | 12,992 / 9,084 | 8 | `Darkness_Shibu.vrm` · mặt oval ấm, mắt nâu dịu, nâu búi cao, kính tròn cầu đôi, len kem | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Darkness_Shibu.vrm) |
| `U` | Ú (nữ) | `u.glb` (282 KB) · `u_lod.glb` (203 KB) | 10,967 / 7,693 | 8 | `Sendagaya_Shino.vrm` *(thay `Vita`)* · V-line sắc lạnh, mắt hạnh nhân xám khói, tóc xám ombré, khoác denim xanh thép, dây bạc | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `Vit` | Vịt Búp (nữ) | `vit.glb` (284 KB) · `vit_lod.glb` (203 KB) | 11,821 / 8,121 | 8 | `Sendagaya_Shibu.vrm` · mặt trái tim V nắng ấm, mắt mèo hazel, nâu tro đuôi ngựa thấp, tank-top than + váy be cát | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm) |
| `Bup` | Búp (nữ) | `bup.glb` (280 KB) · `bup_lod.glb` (200 KB) | 11,625 / 7,925 | 8 | `Sendagaya_Shibu.vrm` · oval tròn búp bê, mắt to rủ trà sữa, má hồng đào, bob nâu sô-cô-la, áo hai dây trắng + khoác nâu | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm) |
| `Lumi` | Lumi (nữ) | `lumi.glb` (294 KB) · `lumi_lod.glb` (215 KB) | 12,519 / 9,245 | 8 | `Sendagaya_Shino.vrm` · oval gọn, mắt gần xám tro dịu, hoodie nỉ xám bạc trùm đầu, kính tròn đen, tai nghe dây trắng | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `Aria` | Aria (nữ) | `aria.glb` (289 KB) · `aria_lod.glb` (209 KB) | 12,777 / 9,077 | 8 | `Sendagaya_Shibu.vrm` · V-sắc sứ, mắt mèo hổ phách + phấn hồng đỏ, nốt ruồi dưới mắt, môi anh đào, kính tròn, khuyên chữ thập bạc | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shibu.vrm) |
| `QA` | QA (nữ) | `qa.glb` (292 KB) · `qa_lod.glb` (213 KB) | 11,895 / 8,621 | 8 | `Sendagaya_Shino.vrm` · oval-V quyến rũ, mày cong caramel, môi san hô bóng đầy, sóng nâu mật ong, kính tròn vàng, choker + mặt vàng | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `AntiHome` | Anti Home (nữ) | `antihome.glb` (288 KB) · `antihome_lod.glb` (209 KB) | 11,407 / 8,133 | 8 | `Sendagaya_Shino.vrm` *(đổi từ nam `Sakurada_Fumiriya`)* · V-dài thanh lạnh, mắt sapphire mơ + phấn tím lilac, tóc lavender pastel, kính bạc | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Sendagaya_Shino.vrm) |
| `AntiWork` | Anti Work (nữ) | `antiwork.glb` (302 KB) · `antiwork_lod.glb` (234 KB) | 12,846 / 10,262 | 8 | `Vivi.vrm` *(đổi từ nam `HairSample_Male`)* · tròn mềm cổ trang sứ sáng, mắt xanh trời, bob 2 búi nhỏ, trâm hoa bướm + giọt ngọc, váy lụa pastel | pixiv Inc. (VRoid Studio Beta) | **CC0 1.0 Universal** | [madjin/vrm-samples](https://github.com/madjin/vrm-samples/blob/master/vroid/beta/Vivi.vrm) |
| `Mate20X` | Mate 20X *(thiết bị)* | Procedural Three.js *(không có `.glb`)* | ~240 tris | 4 | **Điện thoại thông minh 3D trên giá sạc** tại Phòng máy (`src/avatar-rig.js`) + icon `Mate20X.webp` (`4.9 KB`) | Tự dựng trong repo | Thuộc repo (tự tạo) | `src/avatar-rig.js` |

*(Ghi chú giấy phép VRoid Studio Beta: [pixiv VRoid License FAQ](https://vroid.pixiv.help/hc/en-us/articles/4402614652569-Do-VRoid-Studio-s-sample-models-come-with-conditions-of-use-) xác nhận bộ mẫu beta trên là **CC0 1.0 Universal**, `commercial: Allow`, cho phép chỉnh sửa & phân phối lại. Phụ kiện 3D trên `head`/`neck` là hình học procedural tự viết trong repo. `Sakurada_Fumiriya.vrm`, `HairSample_Male.vrm`, `Vita.vrm`, và `Seed-san.vrm` đã được loại bỏ khỏi gói phát hành từ M2b.)*

> **Thẩm định ứng viên khác theo `D3_ART_DIRECTION.md` §3:** Đã kiểm tra [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox) (**MIT License**, `~4.11 GB` repo, định dạng `.fbx` cũ) — không đóng gói do dung lượng nặng và lệch thẩm mỹ; `AvatarSample_A/B/C` (`vroid/stable`) có `licenseName: Other` (không phải CC0) nên không sử dụng.

---

## 1b. Toàn văn phòng M2c Cycles Baked (`assets/models/m1/`) — Bảng màu trung tính hiện đại, 9 khu + §3b

Toàn bộ kiến trúc và nội thất tĩnh **`12.4 m × 8.8 m`** đã được **bake lại trong M2c theo bảng màu trung tính hiện đại** (thay thế phong cách rực rỡ M1): tường thạch cao trắng ngà ấm (`#e4e1da`), sàn gỗ sồi sáng giảm bão hòa (`#d5cfc4`, `herringbone_parquet` + `oak_veneer_01` CC0), rèm vải lanh kem (`#dcd9d1`), 7 thảm linen đơn sắc dệt mịn, 3 tranh tối giản Scandinavia, 9 ghế xoay đồng bộ đen than/xám ấm (đã gỡ ghế thừa `ch_Mate20X` để đặt mô hình điện thoại 3D), bàn điều phối xám đá Chị Bẹp, 5 bàn maker, phòng kỹ sư R4 3 màn hình, phòng máy 2 tủ server, bàn làm từ xa laptop cạnh cửa sổ 6×2, pantry tối giản (bỏ kệ sách cầu vồng, bỏ dây đèn tiệc tùng, bỏ cụm hoa neon, tinh giản cốc/sách), ban công gỗ, góc thể dục, giường ngủ trưa xám-yến mạch, sofa vải lanh xám đá (`#8a8881`) + 1 màu nhấn duy nhất **xanh rêu xám nhạt (`#6b8072` / `#6f8476`)** tiết chế ở cây, 1 gối sofa, 1 tranh lá, thảm yoga, viền tủ máy và bàn bóng bàn xám-rêu mờ (`#586a61`), 5 đèn thả đen mờ + 9 đèn bàn ấm (`2900 K`). Tự dựng procedural bởi [`scripts/blender/bake_m1_office.py`](./scripts/blender/bake_m1_office.py), bake bằng **Blender 3.6.23 LTS Cycles CPU + OpenImageDenoise** (`1536×1536`, ngày 26 / đêm 14 adaptive samples, Filmic `Medium High Contrast`), gộp thành **1 primitive duy nhất (`1` draw call)**.

| Tệp | Kích thước | Thông số | Giấy phép |
| :--- | ---: | :--- | :--- |
| `assets/models/m1/room_baked.glb` | 437.6 KB | `22,660` tris (`-3,124` vs M1), `1` primitive (`EXT_meshopt_compression`) | Tự dựng procedural (thuộc repo; tex gỗ gốc Poly Haven CC0) |
| `assets/models/m1/bake_day.webp` | 267.5 KB | `1536×1536` WebP q=90 (Cycles ngày ánh sáng tự nhiên trung tính ấm + AO) | Sản phẩm bake tự dựng (Blender GPL-3.0 không áp lên file xuất) |
| `assets/models/m1/bake_night.webp` | 140.5 KB | `1536×1536` WebP q=90 (Cycles đêm 9 đèn bàn ấm `2900 K` + 6 đèn thả dịu + AO) | Sản phẩm bake tự dựng |

*(Tổng gói toàn văn phòng bake: **`845.6 KB` / `0.83 MB`** — giảm `396 KB` / `32%` so với M1.)*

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

*(Vách kính QA & lan can kính ban công động trung tính, đèn beacon trạng thái QA xanh rêu/đỏ dịu, LED tủ server tiết chế, bầu trời ngày/đêm 6×2 giảm bão hòa, nắng xiên mềm, 14 màn hình code/TV tông xám-rêu gộp atlas, bảng trắng kế hoạch & bảng thông báo treo sát tường trung tính, biển `MUSE NEXT · STUDIO 3D` than mờ, 12 nhãn khu dán sàn đồng bộ, bóng bàn trắng ngà nảy, tập hồ sơ giấy kem bay maker→QA, hạt bụi nắng/khói cà phê/pháo giấy rêu-kem, mèo `Miu` lông cát-kem đi dạo — đã gỡ hạt đèn dây tiệc tùng để giảm nhiễu & `-1` draw call — **tự dựng procedural** trong `src/office-m1.js`, `src/life-fsm.js` và `src/avatar-rig.js`.)*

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
