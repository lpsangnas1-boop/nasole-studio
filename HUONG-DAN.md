# SOLE Studio

## Xem ngay bản đã dựng

Mở terminal trong thư mục `sole-showroom`. Nếu máy có Python 3, chạy lệnh sau rồi mở [http://127.0.0.1:8080](http://127.0.0.1:8080).

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Trên macOS hoặc Linux, có thể cần dùng `python3`. Trang sử dụng mô-đun JavaScript và tài nguyên theo đường dẫn gốc nên cần chạy qua HTTP.

## Chỉnh sửa mã nguồn

Dùng Node.js 22.18 trở lên và npm. Trong thư mục `sole-showroom`, chạy các lệnh sau rồi mở địa chỉ Vite hiển thị.

```sh
npm ci
npm run dev
```

Để kiểm thử và tạo lại bản phát hành, chạy `npm test` rồi `npm run build`. Hướng dẫn kiểm thử Chromium và thay mô hình GLB nằm trong `README.md`. Các thông số hiệu năng và giới hạn được ghi trong `VERIFICATION.md`.

## Thử các tính năng

- Chọn **Inspect** để xem mẫu đang xoay. Dùng hai mũi tên cạnh số thứ tự để đổi mẫu và giữ nguyên góc nhìn.
- Dùng phím 1–6 để chọn góc chụp, phím 0 để đặt lại và phím mũi tên để xoay.
- Chọn **Technology** để xem chi tiết từng bộ phận. Trong **Exploded view**, chọn một lớp để đọc mô tả vật liệu. Kéo về 0% để ráp lại.
- Chọn cỡ EU, US hoặc UK. Nếu cỡ đã hết ở màu đang xem, có thể chuyển sang màu còn hàng. Trên điện thoại, chạm **Size** ở thanh dưới để nhảy đến bảng cỡ.
- **Complete demo order** chỉ tạo phiếu minh họa và làm trống giỏ trên máy. Không có thanh toán hay giao hàng thật.
