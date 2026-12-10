// UploadService (CLS-05): đưa ảnh lên Cloudinary, trả về đường dẫn https của ảnh.
// Ảnh do multer giữ tạm trong bộ nhớ (middlewares/upload.middleware.js, đã giới hạn dung lượng
// và loại file); chỉ khi dữ liệu đã qua Joi và kiểm tra nghiệp vụ thì mới gọi upload().
// Code mẫu đẩy ảnh lên Cloudinary ngay lúc multer đọc request (CloudinaryStorage), nên form sai
// vẫn để lại ảnh "mồ côi" trên Cloudinary; ở đây đổi thứ tự: kiểm tra trước, tải ảnh sau.
const cloudinary = require("cloudinary").v2;
const AppError = require("../helpers/app-error.helper");

// Thư mục gốc trên Cloudinary, mỗi loại ảnh một thư mục con (avatars, categories, tours...).
const ROOT_FOLDER = "e-booking-tour";

// Đánh dấu một ảnh mới trong danh sách ảnh gửi lên (xem resolveImages).
const NEW_IMAGE = "new";

// Đọc 3 biến môi trường mỗi lần tải (giá trị nằm trong .env và trên Render, không viết trong code).
const configure = () => {
  const { CLOUDINARY_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new AppError("Chưa cấu hình Cloudinary (biến CLOUDINARY_*) nên chưa tải ảnh lên được.", 503);
  }
  cloudinary.config({
    cloud_name: CLOUDINARY_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true
  });
};

// Tải một file (multer memoryStorage: file.buffer) lên Cloudinary (CLS-05: upload(file): String).
// resource_type "image": Cloudinary đọc nội dung file, file không phải ảnh thật thì bị từ chối
// (kiểm tra thêm một lớp sau fileFilter của multer, vốn chỉ xem mimetype trình duyệt gửi).
module.exports.upload = (file, folder = "chung") => new Promise((resolve, reject) => {
  configure();
  const stream = cloudinary.uploader.upload_stream(
    { folder: `${ROOT_FOLDER}/${folder}`, resource_type: "image" },
    (error, result) => {
      if (error) {
        // Ghi lỗi gốc ra log server, người dùng chỉ thấy câu tiếng Việt.
        console.error("Cloudinary upload lỗi:", error.message);
        return reject(new AppError("Không tải được ảnh lên, vui lòng thử lại.", 502));
      }
      return resolve(result.secure_url);
    }
  );
  stream.end(file.buffer);
});

// Ảnh đơn (ảnh đại diện, logo...) sau khi sửa form:
// - có file mới: tải lên, dùng ảnh mới;
// - không gửi trường ảnh: giữ ảnh đang có;
// - gửi lại đúng đường dẫn ảnh đang có: giữ; gửi chuỗi rỗng (bấm xóa ảnh) hoặc đường dẫn lạ: bỏ ảnh.
// Không nhận đường dẫn ảnh lạ từ trình duyệt, để không ai gắn ảnh ở trang web khác vào hệ thống.
module.exports.resolveImage = async (file, keptUrl, currentUrl = "", folder = "chung") => {
  if (file) {
    return module.exports.upload(file, folder);
  }
  if (keptUrl === undefined) {
    return currentUrl || "";
  }
  return keptUrl && keptUrl === currentUrl ? currentUrl : "";
};

// Danh sách ảnh có thứ tự (album tour, kéo thả đổi chỗ được):
// list là danh sách theo thứ tự đang hiện ở trình duyệt, mỗi phần tử là đường dẫn ảnh cũ
// hoặc chữ "new" thay cho file mới; files là các file mới theo đúng thứ tự các chữ "new".
// Đường dẫn không có trong currentList bị bỏ qua (cùng lý do như resolveImage).
module.exports.resolveImages = async (files = [], list, currentList = [], folder = "chung") => {
  if (!Array.isArray(list)) {
    return [...currentList];
  }
  const newCount = list.filter((item) => item === NEW_IMAGE).length;
  if (newCount !== files.length) {
    throw new AppError("Danh sách ảnh gửi lên không khớp số file, vui lòng tải lại trang.", 400);
  }

  // Tải song song các ảnh mới rồi ghép lại đúng thứ tự.
  const uploaded = await Promise.all(files.map((file) => module.exports.upload(file, folder)));
  let next = 0;
  return list
    .map((item) => (item === NEW_IMAGE ? uploaded[next++] : item))
    .filter((url, index) => list[index] === NEW_IMAGE || currentList.includes(url));
};

module.exports.NEW_IMAGE = NEW_IMAGE;
