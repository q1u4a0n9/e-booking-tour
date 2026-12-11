// ContactController (CLS-04): đăng ký nhận tin ở footer mọi trang khách (UC08).
const contactService = require("../../services/contact.service");

// POST /contact/create – body { email } đã qua Joi (validates/contact.validate.js).
module.exports.subscribe = async (req, res) => {
  await contactService.subscribe(req.body.email);
  res.json({ code: "success", message: "Đăng ký nhận tin thành công" });
};
