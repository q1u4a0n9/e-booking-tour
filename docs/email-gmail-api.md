# Gửi email qua Gmail API

`services/email.service.js` (lớp `EmailService`, CLS-04/CLS-05) gửi mọi email của hệ thống: mã OTP quên mật khẩu (UC12), sau này là email đơn hàng (UC10).

## Vì sao không dùng SMTP như code mẫu

Code mẫu dùng nodemailer + Gmail SMTP (cổng 465/587). Render Free **chặn cổng ra 465/587**, nên trên server thư không đi được. Gmail API là một API web, gọi qua HTTPS cổng 443 như mở một trang web, nên không bị chặn (đề xuất #2 trong `docs/de-xuat-sua-thiet-ke.md`, Quân chọn 10/12/2026).

## Cách gửi một thư

1. **Đổi refresh token lấy access token**: POST `https://oauth2.googleapis.com/token` với `client_id`, `client_secret`, `refresh_token`. Access token sống khoảng 1 giờ, được nhớ lại để gửi các thư sau, đổi mới trước khi hết hạn 1 phút.
2. **Ghép thư MIME**: tiêu đề `From`, `To`, `Subject` (tiếng Việt mã hóa `=?UTF-8?B?...?=` theo RFC 2047), nội dung HTML mã base64.
3. **Gửi**: POST `https://gmail.googleapis.com/gmail/v1/users/me/messages/send` với `{ raw: <thư mã base64url> }` và header `Authorization: Bearer <access token>`.

Nội dung thư dựng bằng Pug trong `views/emails/` (`helpers/email-template.helper.js`), Pug tự escape dữ liệu.

## Biến môi trường

| Biến | Ý nghĩa |
| --- | --- |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` | OAuth client tạo ở Google Cloud Console (APIs & Services → Credentials), đã bật Gmail API |
| `GMAIL_REFRESH_TOKEN` | Lấy một lần khi cấp quyền `https://www.googleapis.com/auth/gmail.send` (ví dụ bằng OAuth 2.0 Playground, dùng client của mình) |
| `GMAIL_SENDER` | Địa chỉ Gmail đã cấp quyền; thư gửi đi đứng tên địa chỉ này |

Đặt trong `.env` ở máy và trong Environment của Render. Không commit, không in ra log.

## Thử cấu hình

```powershell
yarn email:test <email nhận>
```

Docker: `docker compose exec app node scripts/send-test-email.js <email nhận>`. Lệnh chỉ in "Đã gửi" hoặc câu lỗi.

| Lỗi | Nguyên nhân thường gặp |
| --- | --- |
| `Thiếu biến môi trường GMAIL_...` | Chưa điền biến trong `.env` (hoặc trên Render) |
| `invalid_grant` | Refresh token hết hạn hoặc bị thu hồi. Màn hình đồng ý OAuth để chế độ **Testing** thì token hết hạn sau **7 ngày**: chuyển sang **In production**, hoặc lấy token mới trước buổi chấm |
| `HTTP 403` khi gửi | Chưa bật Gmail API cho project, hoặc refresh token thiếu quyền `gmail.send` |
| `Không lấy được access token ... invalid_client` | Sai `GMAIL_CLIENT_ID` hoặc `GMAIL_CLIENT_SECRET` |

## Kiểm thử

`tests/unit/email.service.test.js` thay `fetch` bằng hàm giả (giống Moq), không gọi Google thật: kiểm tra ghép thư, mã hóa tiêu đề tiếng Việt, chặn chèn dòng `Bcc:` (header injection), dùng lại access token, đổi token khi sắp hết hạn, câu lỗi không lộ bí mật.
