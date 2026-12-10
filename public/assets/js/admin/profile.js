// A19 Thông tin cá nhân, đổi mật khẩu (UC13): JustValidate kiểm nhanh ở trình duyệt rồi gửi bằng fetch.
// Server kiểm lại bằng Joi, đổi mật khẩu còn so mật khẩu hiện tại (AccountService.changePassword).
(function () {
  const ui = window.AdminUI; // hàm dùng chung trong layout.js
  const profileForm = document.getElementById("profile-form");
  const passwordForm = document.getElementById("password-form");
  if (!profileForm || !passwordForm) {
    return;
  }

  // Gửi form: khóa nút trong lúc chờ, trả về dữ liệu server.
  const submit = async (form, url, body) => {
    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    const data = await ui.sendJson("PATCH", url, body);
    button.disabled = false;
    return data;
  };

  new JustValidate("#profile-form")
    .addField("#pf-name", [
      { rule: "required", errorMessage: "Vui lòng nhập họ tên!" },
      { rule: "minLength", value: 2, errorMessage: "Họ tên phải có ít nhất 2 ký tự!" }
    ])
    .addField("#pf-phone", [
      // Được để trống; có nhập thì phải 10 số bắt đầu bằng 0.
      { validator: (value) => /^(0\d{9})?$/.test(value.trim()), errorMessage: "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0!" }
    ])
    .onSuccess(async () => {
      const data = await submit(profileForm, "/admin/profile/edit", {
        fullName: profileForm.elements.fullName.value.trim(),
        phone: profileForm.elements.phone.value.trim()
      });
      if (data.code === "success") {
        // Tải lại để tên trên header đổi theo; thông báo hiện ở trang tải lại.
        ui.flash(data.message);
        window.location.reload();
        return;
      }
      ui.toast(data.message, "error");
    });

  const passwordValidation = new JustValidate("#password-form");
  passwordValidation
    .addField("#pw-old", [
      { rule: "required", errorMessage: "Vui lòng nhập mật khẩu hiện tại!" }
    ])
    .addField("#pw-new", [
      { rule: "required", errorMessage: "Vui lòng nhập mật khẩu mới!" },
      { rule: "minLength", value: 6, errorMessage: "Mật khẩu ít nhất 6 ký tự!" }
    ])
    .addField("#pw-new2", [
      { rule: "required", errorMessage: "Vui lòng nhập lại mật khẩu!" },
      {
        validator: (value, fields) => value === fields["#pw-new"].elem.value,
        errorMessage: "Hai mật khẩu chưa khớp!"
      }
    ])
    .onSuccess(async () => {
      const data = await submit(passwordForm, "/admin/profile/change-password", {
        currentPassword: passwordForm.elements.currentPassword.value,
        newPassword: passwordForm.elements.newPassword.value,
        confirmPassword: passwordForm.elements.confirmPassword.value
      });
      if (data.code === "success") {
        // Xóa ô đã nhập và bỏ viền xanh/đỏ của lần kiểm trước.
        passwordForm.reset();
        passwordValidation.refresh();
        ui.toast(data.message);
        return;
      }
      // Sai mật khẩu hiện tại báo ngay dưới ô đó.
      if (/hiện tại/.test(data.message)) {
        passwordValidation.showErrors({ "#pw-old": data.message });
      } else {
        ui.toast(data.message, "error");
      }
    });
})();
