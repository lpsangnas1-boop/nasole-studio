# Mô hình SOLE

Năm mẫu được dựng bằng Three.js theo thiết kế minh họa của SOLE. Mỗi mẫu có một file GLB ở màu mặc định. Toàn bộ hình học, bản đồ bề mặt và vân đế được tạo bằng mã nguồn của dự án. Không sử dụng mô hình giày tải từ bên ngoài.

| Tệp | Chi tiết chính | Màu mặc định |
| --- | --- | --- |
| `velocity-x.glb` | Thân lưới, cầu đỡ ở eo giày, đế cong có các miếng cao su rời | Bone White |
| `court-01.glb` | Cổ cao, da có vân, họa tiết lỗ thoáng và rãnh xoay tròn dưới mũi | Crimson |
| `street-90.glb` | Mũi bọc da lộn, cổ thấp, đường may quanh đế và các khối cao su hình thoi | Chalk |
| `drift.glb` | Quai có gân, lòng dép nâng vòm chân, hõm gót và rãnh bám ngang | Obsidian |
| `terrain.glb` | Dây tròn, đai khoen, cổ đệm đôi, mũi bọc cao su và các khối bám sâu | Sandstone |

## Mở và chỉnh sửa

Trong Blender, chọn **File → Import → glTF 2.0** rồi chọn một tệp GLB. Các tệp đã nhúng vật liệu và kết cấu. Trục Y hướng lên theo quy ước glTF. Chiều dài phom tham chiếu khoảng 30 cm. Đây là mô hình dùng để trưng bày, không phải rập sản xuất hay kích thước theo từng cỡ chân.

Các nhóm chính gồm `Upper` (thân), `Insole` (lót), `Midsole` (đế giữa) và `Outsole` (đế ngoài). Bốn mẫu giày kín có thêm `Shank` và `Core`. Hai nhóm này nằm bên trong đế và hiện ra khi tách lớp trong showroom. Trong phần mềm 3D, bạn có thể ẩn từng nhóm hoặc di chuyển theo phương thẳng đứng.

## Mã nguồn và xuất lại

Trong gói dự án, các file GLB nằm ở `exports/`. Showroom tự dựng hình từ `src/world/ProceduralFootwear.ts`, dùng `Lacing.ts`, `Footbed.ts`, `Tread.ts`, `InnerLayers.ts` và `Surfaces.ts`. Các mẫu ở xa dùng chung dữ liệu đỉnh và chuyển sang tập chỉ số rút gọn. Khi đưa mẫu ra trước, bộ chỉ số đầy đủ được khôi phục. Các file GLB chỉ chứa mức chi tiết cao. Chúng nằm ngoài `dist/` để khách xem trang không phải tải thêm.

Sau khi cài Node.js 22.18 trở lên, chạy các lệnh sau từ thư mục dự án để tạo lại GLB trong `exports/`. Lệnh xuất sẽ ghi lại năm tệp cùng tên. Nếu đã chỉnh riêng trong Blender, hãy lưu các bản đó ở thư mục khác.

```sh
npm ci
npx playwright install chromium
npm run export:models
```

Có thể dùng biến môi trường `CHROMIUM` để chỉ định trình duyệt có sẵn, hoặc truyền đường dẫn sau `npm run export:models --` để đổi thư mục đích. Chạy `npm run test:models` để kiểm tra hai mức chi tiết, đổi màu và tách lớp. Hướng dẫn dùng tệp GLB đã sửa làm nguồn thay thế nằm trong README.md.
