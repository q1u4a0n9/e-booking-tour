# Quy trình CI/CD của E-Booking Tour

Tóm tắt pipeline đã dựng ngày 09/12/2026 theo Phần 9 tài liệu "Xây dựng quy trình CI/CD với GitHub Actions".

## Sơ đồ

```
Nhánh feature ──push──► CI (ci.yml): cài thư viện → ESLint → Jest
      │
      └── Pull Request vào main ──► CI chạy trên PR
                                    Branch protection: CI chưa xanh thì nút Merge bị khóa
                                          │ merge
                                          ▼
main ──push──► CD (cd.yml): job "ci" (gọi lại ci.yml) ──needs──► build image ──► Docker Hub
                                                                  ngph0809/e-booking-tour:latest
                                                                  ngph0809/e-booking-tour:<mã commit>
                                                                        │ needs
                                                                        ▼
                                              deploy: gọi Deploy Hook của Render với image <mã commit>
                                                      → chờ /health trả về đúng <mã commit>
                                                      → Render (Singapore) + MongoDB Atlas
```

## Các thành phần và lý do

| Thành phần | Làm gì | Vì sao |
|---|---|---|
| `Dockerfile` | Đóng gói app: `node:22-alpine`, `yarn install --frozen-lockfile --production`, chạy bằng user `node` | Máy nào cũng chạy giống nhau; image nhỏ (65 MB), không có thư viện dev, không chạy bằng root |
| `.dockerignore` | Không chép `node_modules`, `.env`, `.git`, `tests` vào image | Không lộ bí mật khi image công khai trên Docker Hub; image gọn |
| `docker-compose.yml` | Chạy `app` + `mongo` bằng một lệnh; Mongo chạy replica set `rs0`, có healthcheck | Thiết kế giữ chỗ dùng transaction, MongoDB chỉ cho transaction khi chạy replica set; app chỉ khởi động khi CSDL đã sẵn sàng |
| `eslint.config.js` | Luật kiểm tra code tĩnh (recommended + `eqeqeq`, `no-var`, `prefer-const`) | Bắt lỗi mà không cần chạy code |
| `tests/unit/` | 24 unit test Jest, mẫu AAA, tên `TenHam_DieuKien_KetQua`, `test.each` cho trường hợp biên, `jest.mock` thay CSDL | Kiểm tra quy tắc nghiệp vụ R15 (cọc 70%), R17 (phí hủy), số chỗ (em bé không chiếm chỗ) và controller `/health` |
| `.github/workflows/ci.yml` | Chạy trên mọi push và Pull Request: `yarn install --frozen-lockfile`, `yarn lint`, `yarn test --ci --coverage` | Phát hiện lỗi ngay khi code thay đổi |
| `.github/workflows/cd.yml` | Chỉ chạy trên `main`; job `ci` gọi lại `ci.yml`, job `build-and-push` có `needs: ci`, đăng nhập bằng Secrets rồi build và đẩy image | Image trên Docker Hub luôn là bản đã qua lint và test; tag theo mã commit để biết image từ commit nào và quay lại bản cũ được |
| GitHub Secrets `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN` | Lưu tài khoản và Access Token Docker Hub | Token không nằm trong code công khai, bị che `***` trong log |
| Branch protection cho `main` | Bắt buộc Pull Request và check "Lint + Unit test" phải xanh trước khi merge | Không ai đưa được code lỗi vào `main` |
| Badge trong `README.md` | Hiện trạng thái CI, CD mới nhất | Thầy và người xem repo thấy ngay pipeline đang xanh hay đỏ |
| Render (Web Service từ image Docker Hub, vùng Singapore, gói Free) + MongoDB Atlas | Chạy đúng image do CD build; biến `DATABASE` nhập trên Render, health check path `/health` | Bản chạy thật chính là image đã qua CI; Atlas là replica set nên dùng được transaction; Render chỉ chuyển truy cập sang bản mới khi `/health` của nó trả 200 (deploy không gián đoạn) |
| Job `deploy` trong `cd.yml` | `needs: build-and-push`; gọi Deploy Hook (Secret `RENDER_DEPLOY_HOOK_URL`) kèm `imgURL` là image của đúng commit; rồi gọi `/health` (biến `RENDER_URL`) tới khi `version` bằng mã commit | Deploy tự động sau khi có image; pipeline tự xác nhận bản mới đã chạy thật, không chỉ "đã gửi lệnh deploy" |
| `GIT_SHA` (Dockerfile `ARG`, `build-args` trong CD) và trường `version` của `/health` | Ghi mã commit vào image | Biết server đang chạy bản nào; dùng cho bước kiểm tra sau deploy |
| Tự gọi `/health` 10 phút một lần (`index.js`, chỉ khi có `RENDER_EXTERNAL_URL`) | Giữ service không bị ngủ | Gói Free cho service ngủ sau 15 phút không có truy cập, lúc ngủ job chạy nền dừng và lần mở sau phải chờ khoảng 1 phút |

## Chạy trên máy

```powershell
Copy-Item .env.example .env
docker compose up --build      # app ở http://localhost:3000, kiểm tra http://localhost:3000/health
yarn install
yarn lint
yarn test
yarn test:coverage
```

Luồng làm việc khi thêm chức năng:

```powershell
git switch -c feature/ten-chuc-nang
# sửa code, chạy yarn lint và yarn test
git add .
git commit -m "Mô tả thay đổi"
git push -u origin feature/ten-chuc-nang
# mở Pull Request trên GitHub, chờ CI xanh rồi merge
git switch main
git pull
```

## Link và ảnh chụp cho báo cáo

Link:
- Repo: https://github.com/q1u4a0n9/e-booking-tour
- Tab Actions: https://github.com/q1u4a0n9/e-booking-tour/actions
- Lần CI xanh đầu tiên (commit 8192180): https://github.com/q1u4a0n9/e-booking-tour/actions/runs/48349365448
- Lần CD đầu tiên (commit 92b1415): https://github.com/q1u4a0n9/e-booking-tour/actions/runs/48352776197
- Image trên Docker Hub: https://hub.docker.com/r/ngph0809/e-booking-tour/tags
- Pull Request thử luồng hoàn chỉnh: https://github.com/q1u4a0n9/e-booking-tour/pull/1 (có lần CI đỏ cố ý: https://github.com/q1u4a0n9/e-booking-tour/actions/runs/48358327489)
- Trang chạy thật trên Render: https://e-booking-tour.onrender.com (kiểm tra: https://e-booking-tour.onrender.com/health)
- Pull Request thêm bước deploy: https://github.com/q1u4a0n9/e-booking-tour/pull/2
- Lần CD đầu tiên có deploy lên Render (commit 51a892a, chạy lại lần 2 sau khi sửa biến `RENDER_URL`): https://github.com/q1u4a0n9/e-booking-tour/actions/runs/48370161953

Ảnh chụp nên có:
1. `docker compose ps` với hai container `(healthy)` và trang `/health` trả `{"status":"ok","db":"connected"}`.
2. `yarn test` với `Tests: 24 passed`, và ảnh test đỏ khi cố ý đổi mức cọc thành 30%.
3. Tab Actions với CI xanh; log bước "Chạy unit test (Jest)".
4. Sơ đồ của workflow CD: `CI → Build và push image` (thể hiện `needs`).
5. Trang Tags trên Docker Hub (tag `latest` và tag mã commit).
6. Màn hình Settings → Branches với quy tắc bảo vệ `main`.
7. Pull Request: lúc CI đỏ (Merge bị khóa) và lúc CI xanh (được merge).
8. README có badge CI, CD.
9. Sơ đồ CD đủ 3 job `CI → Build và push image → Deploy lên Render` và log bước "Kiểm tra bản mới qua /health" (dòng "Bản mới đã chạy trên Render.").
10. Trang Render: mục Events có lần deploy do Deploy Hook gọi; trang web thật mở `/health` thấy `version` là mã commit.
11. Mục Deployments của repo GitHub (môi trường `production` kèm link).

## Sự cố gặp khi triển khai và cách xử lý

| Sự cố | Nguyên nhân | Cách xử lý |
|---|---|---|
| `git status` báo *dubious ownership* | Thư mục `.git` thuộc nhóm Administrators (tạo bằng PowerShell chạy quyền quản trị) | `git config --global --add safe.directory <thư mục>`; lần sau mở PowerShell thường |
| Render: `SRV URI does not support directConnection`, app thoát mã 1 | Chuỗi `DATABASE` kiểu Atlas (`mongodb+srv://`) còn sót `directConnection=true` của MongoDB trong Docker | Xóa tham số đó trong biến `DATABASE` trên Render. App không kết nối được CSDL thì thoát, `/health` không qua nên Render không đưa bản lỗi vào chạy |
| Job deploy: `Cannot GET //health` | Biến `RENDER_URL` thừa dấu `/` ở cuối nên ghép thành `//health` | Sửa biến rồi chạy lại job (Re-run failed jobs); sau đó sửa `cd.yml` tự bỏ dấu `/` thừa |

## Vì sao chọn Render mà không chọn Vercel

Đã cân nhắc Vercel (10/12/2026). Vercel chạy Express dưới dạng serverless function nên: không chạy image Docker (tự build lại từ mã nguồn); gói Hobby chỉ cho cron một lần mỗi ngày nên không chạy được job trả chỗ quá hạn mỗi phút trong thiết kế; bộ nhớ không dùng chung giữa các lần chạy (session lưu trong RAM không ổn định); request tối đa 4,5 MB. Render chạy đúng image do CD build và là một tiến trình chạy liên tục, nên giữ nguyên thiết kế.

## Hạn chế và hướng phát triển

- Render gói Free: ngủ sau 15 phút không có truy cập (đã tự gọi `/health` để giữ thức); 750 giờ miễn phí mỗi tháng tính chung cho cả workspace (một service chạy 24/7 dùng khoảng 744 giờ, nên phải tắt các service Free khác); Render có thể khởi động lại service bất kỳ lúc nào; chỉ một instance, không có shell.
- Render gói Free chặn kết nối ra cổng 465 và 587, nên gửi email qua Gmail SMTP sẽ không chạy trên server; chức năng gửi email cần dùng dịch vụ gửi mail qua HTTPS (API).
- Mới có unit test; test API (Supertest + mongodb-memory-server gọi vào `app.js`) sẽ thêm khi có chức năng.
- Push vào `main` thì CI chạy hai lần: một lần của `ci.yml` (dùng cho badge), một lần trong `cd.yml` (để `needs` chặn build).
