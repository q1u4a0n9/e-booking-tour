// Kiểm tra dữ liệu gửi lên bằng Joi trước khi vào controller.
// Dùng: router.post("/login", validate(authValidate.login), authController.login)
// - Sai thì trả 400 { code: "error", message } với câu tiếng Việt đầu tiên.
// - Đúng thì THAY req.body bằng giá trị Joi đã làm sạch: bỏ trường thừa (stripUnknown),
//   cắt khoảng trắng, đổi kiểu. Nhờ vậy object kiểu { "$ne": "" } không lọt vào
//   câu truy vấn Mongo (chống NoSQL injection, Y4) và không gán thừa trường.
module.exports.validate = (schema) => (req, res, next) => {
  const { error, value } = schema.validate(req.body || {}, {
    abortEarly: true,
    stripUnknown: true,
    convert: true
  });

  if (error) {
    return res.status(400).json({ code: "error", message: error.details[0].message });
  }

  req.body = value;
  next();
};
