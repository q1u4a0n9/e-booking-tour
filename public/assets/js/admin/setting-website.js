// A17 Thông tin website (UC26): FilePond cho logo, favicon; JustValidate kiểm nhanh rồi gửi FormData.
// Server kiểm lại bằng Joi (validates/setting.validate.js) và chỉ cho người có setting-edit lưu.
(function () {
  const form = document.getElementById("website-form");
  if (!form || form.dataset.readonly === "1") {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js
  const kit = window.FormKit; // form-kit.js
  const button = form.querySelector("button[type=submit]");
  const logoInput = document.getElementById("s-logo");
  const faviconInput = document.getElementById("s-favicon");
  const logo = kit.image(logoInput, { defaults: [logoInput.dataset.default] });
  const favicon = kit.image(faviconInput, {
    defaults: [faviconInput.dataset.default],
    types: ["image/png", "image/x-icon", "image/vnd.microsoft.icon", "image/jpeg", "image/webp"]
  });
  const value = (name) => form.elements[name].value.trim();

  // Cùng quy tắc với validates/setting.validate.js.
  const validation = new JustValidate("#website-form");
  validation
    .addField("#s-name", [
      { rule: "required", errorMessage: "Vui lòng nhập tên website!" },
      { rule: "minLength", value: 2, errorMessage: "Tên website phải có ít nhất 2 ký tự!" }
    ])
    .addField("#s-phone", [
      { validator: (v) => /^[0-9 .+()-]*$/.test(v.trim()), errorMessage: "Số điện thoại chỉ gồm chữ số, dấu cách, dấu chấm!" }
    ])
    .addField("#s-email", [
      // Được để trống; có nhập thì phải đúng dạng email.
      { validator: (v) => /^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()), errorMessage: "Email không đúng định dạng!" }
    ])
    // Nhập số tài khoản hoặc chủ tài khoản thì phải chọn ngân hàng; đủ cả ba hay chưa do server kiểm.
    // Ô này cũng phải đăng ký thì showErrors mới hiện được lỗi của server.
    .addField("#s-bank", [
      { validator: (v) => v !== "" || (!value("bankAccount") && !value("bankOwner")), errorMessage: "Vui lòng chọn ngân hàng!" }
    ])
    .addField("#s-account", [
      { validator: (v) => /^(\d{6,20})?$/.test(v.trim()), errorMessage: "Số tài khoản gồm 6–20 chữ số!" }
    ])
    .addField("#s-owner", [
      {
        validator: (v) => /^[A-Za-z ]*$/.test(v.trim()),
        errorMessage: "Chủ tài khoản viết chữ in hoa không dấu, ví dụ CONG TY TRAVELXHUNTER!"
      }
    ])
    .onSuccess(async () => {
      const body = {
        websiteName: value("websiteName"),
        phone: value("phone"),
        email: value("email"),
        officeHours: value("officeHours"),
        address: value("address"),
        bankName: value("bankName"),
        bankAccount: value("bankAccount"),
        bankOwner: value("bankOwner").toUpperCase(),
        logo: logo.value(),
        favicon: favicon.value()
      };
      button.disabled = true;
      const data = await ui.sendForm("PATCH", "/admin/setting/website-info", body, (formData) => {
        logo.append(formData, "logo");
        favicon.append(formData, "favicon");
      });
      button.disabled = false;
      if (data.code === "success") {
        // Tải lại để tên, favicon mới hiện ngay trên trang quản trị.
        ui.flash(data.message);
        window.location.reload();
        return;
      }
      const fieldOf = [
        [/Tên website/, "#s-name"], [/Số điện thoại/, "#s-phone"], [/Email/, "#s-email"],
        [/Số tài khoản/, "#s-account"], [/Chủ tài khoản/, "#s-owner"], [/ngân hàng/, "#s-bank"]
      ].find(([pattern]) => pattern.test(data.message));
      if (fieldOf) {
        validation.showErrors({ [fieldOf[1]]: data.message });
      } else {
        ui.toast(data.message, "error");
      }
    });
})();
