const mongoose = require("mongoose");

// Kết nối MongoDB. Chuỗi kết nối lấy từ biến môi trường DATABASE
// (file .env khi chạy trên máy, hoặc docker-compose.yml khi chạy bằng Docker).
module.exports.connect = async () => {
  await mongoose.connect(process.env.DATABASE);
  console.log("Kết nối DB thành công!");
};

// true khi Mongoose đang kết nối tới CSDL (readyState 1 = connected).
module.exports.isConnected = () => mongoose.connection.readyState === 1;
