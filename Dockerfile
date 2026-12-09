# Dockerfile = "công thức" đóng gói app thành một image (ảnh).
# Mỗi lệnh bên dưới tạo ra một lớp (layer); Docker lưu cache từng lớp,
# lớp nào không đổi thì lần build sau dùng lại, không chạy lại.

# 1. Ảnh nền: Node.js 22 chạy trên Alpine Linux (bản Linux rất nhỏ, ~50 MB).
#    Khớp với "engines": { "node": "22.x" } trong package.json.
FROM node:22-alpine

# 2. Thư mục làm việc bên trong container; các lệnh sau đều chạy ở đây.
WORKDIR /app

# 3. Chép RIÊNG hai file khai báo thư viện trước, chưa chép code.
#    Lý do: sửa code thường xuyên nhưng ít khi đổi thư viện. Tách ra thì
#    lớp "yarn install" bên dưới được cache, build lại chỉ mất vài giây.
COPY package.json yarn.lock ./

# 4. Cài thư viện:
#    --frozen-lockfile: cài đúng phiên bản ghi trong yarn.lock, nếu lock lệch
#                       với package.json thì báo lỗi thay vì tự sửa.
#    --production:      bỏ devDependencies (jest, eslint) vì app chạy không cần.
#    yarn cache clean:  xóa cache tải về để image nhỏ hơn.
RUN yarn install --frozen-lockfile --production && yarn cache clean

# 5. Chép phần code còn lại (trừ những thứ liệt kê trong .dockerignore).
COPY . .

# 6. Báo cho Express và thư viện biết đây là môi trường chạy thật.
ENV NODE_ENV=production

# 7. Ghi mã commit vào image. CD truyền vào qua build-args (GIT_SHA=mã commit),
#    /health trả về giá trị này để biết bản nào đang chạy trên server.
#    Đặt sau bước cài thư viện để không làm mất cache của các lớp phía trên.
ARG GIT_SHA=dev
ENV GIT_SHA=$GIT_SHA

# 8. Không chạy bằng root: image node có sẵn user "node" ít quyền hơn,
#    nếu app bị tấn công thì kẻ tấn công cũng không có quyền root.
USER node

# 9. Ghi chú app lắng nghe cổng 3000 (index.js: process.env.PORT || 3000).
EXPOSE 3000

# 10. Lệnh chạy khi container khởi động (giống script "start").
CMD ["node", "index.js"]
