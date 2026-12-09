# E-Booking Tour

[![CI](https://github.com/q1u4a0n9/e-booking-tour/actions/workflows/ci.yml/badge.svg)](https://github.com/q1u4a0n9/e-booking-tour/actions/workflows/ci.yml)
[![CD](https://github.com/q1u4a0n9/e-booking-tour/actions/workflows/cd.yml/badge.svg)](https://github.com/q1u4a0n9/e-booking-tour/actions/workflows/cd.yml)

Image Docker: [ngph0809/e-booking-tour](https://hub.docker.com/r/ngph0809/e-booking-tour) (tự build và đẩy lên mỗi khi nhánh `main` có code mới và đã qua CI).

Bản chạy thật: https://e-booking-tour.onrender.com (Render, tự deploy sau mỗi lần merge vào `main`; gói Free nên lần đầu mở có thể phải chờ khoảng 1 phút).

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
