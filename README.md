# E-Booking Tour

[![CI](https://github.com/q1u4a0n9/e-booking-tour/actions/workflows/ci.yml/badge.svg)](https://github.com/q1u4a0n9/e-booking-tour/actions/workflows/ci.yml)
[![CD](https://github.com/q1u4a0n9/e-booking-tour/actions/workflows/cd.yml/badge.svg)](https://github.com/q1u4a0n9/e-booking-tour/actions/workflows/cd.yml)

Image Docker: [ngph0809/e-booking-tour](https://hub.docker.com/r/ngph0809/e-booking-tour) (tự build và đẩy lên mỗi khi nhánh `main` có code mới và đã qua CI).

Bản chạy thật: https://e-booking-tour.onrender.com (Render, tự deploy sau mỗi lần merge vào `main`; gói Free nên lần đầu mở có thể phải chờ khoảng 1 phút).

Website đặt tour du lịch: khách đặt không cần tài khoản, giữ chỗ nguyên tử, thanh toán VNPay/ZaloPay (sandbox), trang quản trị phân quyền theo vai trò nhân viên.

Đồ án môn Chuyên đề tổng hợp – Trường Đại học Xây dựng Hà Nội. Sinh viên: Thái Anh Quân (68PM4). Giảng viên hướng dẫn: TS. Phạm Hữu Tùng.

Công nghệ: Node.js 22, Express, MongoDB (Mongoose), Docker, GitHub Actions.

## Tài liệu

| File | Nội dung |
|---|---|
| [docs/phan-tich-he-thong.md](docs/phan-tich-he-thong.md) | Bản Phân tích: quy tắc nghiệp vụ R01–R20, use case, activity, sequence (bản chụp 10/12/2026, bản gốc trên Claude Docs) |
| [docs/thiet-ke-he-thong.md](docs/thiet-ke-he-thong.md) | Bản Thiết kế: sơ đồ lớp, CSDL, kiến trúc, API, mã quyền (bản chụp 10/12/2026) |
| [docs/uml/](docs/uml/) | Ảnh và nguồn PlantUML của các sơ đồ |
| [docs/danh-gia-code-mau.md](docs/danh-gia-code-mau.md) | Đọc hiểu, đánh giá code mẫu và bảng giữ / sửa / bỏ |
| [docs/ci-cd.md](docs/ci-cd.md) | Quy trình CI/CD, Docker, deploy Render |
| [docs/phan-quyen-rbac.md](docs/phan-quyen-rbac.md) | Phân quyền RBAC: xác thực, 24 mã quyền, 5 nhóm, kiểm tra ở route, test |
| [docs/email-gmail-api.md](docs/email-gmail-api.md) | Gửi email qua Gmail API (HTTPS), biến `GMAIL_*`, thử bằng `yarn email:test` |
| [docs/de-xuat-sua-thiet-ke.md](docs/de-xuat-sua-thiet-ke.md) | Chỗ thiết kế cần sửa phát hiện khi viết code |
| [CLAUDE.md](CLAUDE.md) | Hướng dẫn ngắn cho mỗi phiên làm việc: lệnh, quy trình, quy ước, trạng thái |

## Chạy bằng Docker (khuyên dùng)

Cần Docker Desktop đang chạy.

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Mở http://localhost:3000 (trang chủ) và http://localhost:3000/health (kiểm tra sức khỏe).

Nạp dữ liệu ban đầu (thành phố, 5 nhóm quyền, tài khoản quản trị đầu tiên; thêm `--demo` để có tài khoản mẫu cho từng nhóm):

```powershell
docker compose exec app node scripts/seed.js --demo
```

Nạp tour mẫu để xem trang khách (10 danh mục, 12 tour lấy từ CSDL của code mẫu, 74 lịch khởi hành ở tương lai; không tạo tài khoản, chạy lại không tạo trùng; thêm `--xoa-tour-mau-cu` để xóa 9 tour mẫu của bản trước):

```powershell
docker compose exec app node scripts/seed-tours.js
```

## Chạy trực tiếp trên máy

Cần Node.js 22 và Yarn 1.

```powershell
yarn install
docker compose up -d mongo
yarn seed --demo
yarn seed:tours
yarn dev
```
