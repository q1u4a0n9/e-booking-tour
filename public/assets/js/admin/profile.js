// A19 Thông tin cá nhân, đổi mật khẩu (UC13): kiểm nhanh ở trình duyệt rồi gửi bằng fetch.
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

  profileForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const name = profileForm.elements.fullName;
    const phone = profileForm.elements.phone;
    const nameError = name.value.trim().length >= 2 ? "" : "Nhập họ tên (ít nhất 2 ký tự)";
    const phoneError = /^(0\d{9})?$/.test(phone.value.trim()) ? "" : "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0!";
    ui.fieldError(name, nameError);
    ui.fieldError(phone, phoneError);
    if (nameError || phoneError) {
      return;
    }

    const data = await submit(profileForm, "/admin/profile/edit", { fullName: name.value.trim(), phone: phone.value.trim() });
    if (data.code === "success") {
      // Tải lại để tên trên header đổi theo; thông báo hiện ở trang tải lại.
      ui.flash(data.message);
      window.location.reload();
      return;
    }
    ui.toast(data.message, "error");
  });

  passwordForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const current = passwordForm.elements.currentPassword;
    const next = passwordForm.elements.newPassword;
    const confirm = passwordForm.elements.confirmPassword;
    const errors = [
      [current, current.value ? "" : "Vui lòng nhập mật khẩu hiện tại!"],
      [next, next.value.length >= 6 ? "" : "Mật khẩu ít nhất 6 ký tự!"],
      [confirm, confirm.value === next.value ? "" : "Hai mật khẩu chưa khớp!"]
    ];
    errors.forEach(([input, message]) => ui.fieldError(input, message));
    if (errors.some(([, message]) => message)) {
      return;
    }

    const data = await submit(passwordForm, "/admin/profile/change-password", {
      currentPassword: current.value,
      newPassword: next.value,
      confirmPassword: confirm.value
    });
    if (data.code === "success") {
      passwordForm.reset();
      ui.toast(data.message);
      return;
    }
    // Sai mật khẩu hiện tại báo ngay dưới ô đó.
    if (/hiện tại/.test(data.message)) {
      ui.fieldError(current, data.message);
    } else {
      ui.toast(data.message, "error");
    }
  });
})();
