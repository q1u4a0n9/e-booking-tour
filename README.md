# E-Booking Tour

Website đặt tour du lịch: khách đặt không cần tài khoản, giữ chỗ nguyên tử, thanh toán VNPay/ZaloPay (sandbox), trang quản trị phân quyền theo vai trò nhân viên.

Đồ án môn Chuyên đề tổng hợp – Trường Đại học Xây dựng Hà Nội. Sinh viên: Thái Anh Quân (68PM4). Giảng viên hướng dẫn: TS. Phạm Hữu Tùng.

Công nghệ: Node.js 22, Express, MongoDB (Mongoose), Docker, GitHub Actions.

## Chạy bằng Docker (khuyên dùng)

Cần Docker Desktop đang chạy.

```powershell
Copy-Item .env.example .env
docker compose up --build
```

Mở http://localhost:3000 (trang chào) và http://localhost:3000/health (kiểm tra sức khỏe).

## Chạy trực tiếp trên máy

Cần Node.js 22 và Yarn 1.

```powershell
yarn install
docker compose up -d mongo
yarn dev
```
