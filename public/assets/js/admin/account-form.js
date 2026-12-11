// A15 Thêm / sửa tài khoản nhân viên (UC24): JustValidate kiểm nhanh ở trình duyệt rồi gửi bằng fetch.
// Server kiểm lại bằng Joi và AccountService (email trùng, nhóm quyền tồn tại, không tự đổi nhóm).
(function () {
  const form = document.getElementById("account-form");
  if (!form) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js
  const button = form.querySelector("button[type=submit]");
  const isCreate = form.dataset.method === "POST";
  const isSelf = form.dataset.self === "1";
  const field = (name) => form.elements[name];
  const avatarInput = document.getElementById("a-avatar");
  const avatar = window.FormKit.image(avatarInput, { defaults: [avatarInput.dataset.default] });

  // Cùng quy tắc với validates/account.validate.js.
  const validation = new JustValidate("#account-form");
  validation
    .addField("#a-name", [
      { rule: "required", errorMessage: "Vui lòng nhập họ tên!" },
      { rule: "minLength", value: 2, errorMessage: "Họ tên phải có ít nhất 2 ký tự!" }
    ])
    .addField("#a-email", [
      { rule: "required", errorMessage: "Vui lòng nhập email!" },
      { rule: "email", errorMessage: "Email không đúng định dạng!" }
    ])
    .addField("#a-phone", [
      // Được để trống; có nhập thì phải 10 số bắt đầu bằng 0.
      { validator: (value) => /^(0\d{9})?$/.test(value.trim()), errorMessage: "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0!" }
    ]);
  // Sửa chính mình: ô nhóm quyền bị khóa, không kiểm.
  if (!isSelf) {
    validation.addField("#a-role", [{ rule: "required", errorMessage: "Vui lòng chọn nhóm quyền!" }]);
  }
  if (isCreate) {
    validation.addField("#a-pass", [
      { rule: "required", errorMessage: "Vui lòng nhập mật khẩu ban đầu!" },
      { rule: "minLength", value: 6, errorMessage: "Mật khẩu phải có ít nhất 6 ký tự!" }
    ]);
  }

  validation.onSuccess(async () => {
    const body = {
      fullName: field("fullName").value.trim(),
      email: field("email").value.trim(),
      phone: field("phone").value.trim(),
      avatar: avatar.value() // ảnh cũ đang giữ; ảnh mới đi trong FormData ở ô "avatar"
    };
    // Sửa chính mình: không gửi nhóm quyền, trạng thái (ô bị khóa, server cũng chặn).
    if (!isSelf) {
      body.role = field("role").value;
      body.status = field("status").value;
    }
    if (isCreate) {
      body.password = field("password").value;
    }

    button.disabled = true;
    const data = await ui.sendForm(form.dataset.method, form.dataset.action, body, (formData) => avatar.append(formData, "avatar"));
    button.disabled = false;

    if (data.code === "success") {
      ui.flash(data.message);
      window.location.href = data.redirect;
      return;
    }
    // Lỗi email trùng báo ngay dưới ô email, lỗi khác hiện thông báo nổi.
    if (/Email/i.test(data.message)) {
      validation.showErrors({ "#a-email": data.message });
    } else {
      ui.toast(data.message, "error");
    }
  });
})();
