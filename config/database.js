const mongoose = require("mongoose");

// Kết nối MongoDB. Chuỗi kết nối lấy từ biến môi trường DATABASE
// (file .env khi chạy trên máy, hoặc docker-compose.yml khi chạy bằng Docker).
module.exports.connect = async () => {
  await mongoose.connect(process.env.DATABASE);
  console.log("Kết nối DB thành công!");
};

// Sửa index trong CSDL cho khớp với schema. Mongoose chỉ tự TẠO index còn thiếu, không tự sửa index đã có:
// CSDL nào từng chạy bản trước (máy Quân, Atlas) vẫn giữ index cũ. Lỗi thì ghi log, web vẫn chạy.
module.exports.syncIndexes = async (models) => {
  for (const model of models) {
    try {
      const dropped = await model.syncIndexes();
      if (dropped.length) {
        console.log(`Đã cập nhật index của ${model.modelName}: ${dropped.join(", ")}`);
      }
    } catch (error) {
      console.error(`Không cập nhật được index của ${model.modelName}:`, error.message);
    }
  }
};

// true khi Mongoose đang kết nối tới CSDL (readyState 1 = connected).
module.exports.isConnected = () => mongoose.connection.readyState === 1;
