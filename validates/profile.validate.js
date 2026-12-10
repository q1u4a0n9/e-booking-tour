// Joi schema hồ sơ cá nhân, đổi mật khẩu (UC13).
// validate() dùng stripUnknown: request gửi kèm role, status, email... bị bỏ đi (UC13 luồng 3b).
const Joi = require("joi");
const { rules } = require("./account.validate");
const { newPasswordRule, confirmRule } = require("./auth.validate");

module.exports.edit = Joi.object({
  fullName: rules.fullName.required(),
  phone: rules.phone.default("")
});

module.exports.changePassword = Joi.object({
  currentPassword: Joi.string().max(100).required()
    .messages({
      "string.base": "Vui lòng nhập mật khẩu hiện tại!",
      "string.empty": "Vui lòng nhập mật khẩu hiện tại!",
      "string.max": "Mật khẩu hiện tại không đúng",
      "any.required": "Vui lòng nhập mật khẩu hiện tại!"
    }),
  newPassword: newPasswordRule,
  confirmPassword: confirmRule("newPassword")
});
