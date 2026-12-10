// A16 Thêm / sửa nhóm quyền (UC25): tích cả nhóm, gửi form bằng fetch.
// JustValidate kiểm ở trình duyệt chỉ để báo nhanh; server kiểm lại bằng Joi và AccountService.
(function () {
  const form = document.getElementById("role-form");
  if (!form) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js
  const button = form.querySelector("button[type=submit]");
  const groupBoxes = form.querySelectorAll("[data-group]");
  const itemsOf = (group) => form.querySelectorAll(`[data-in="${CSS.escape(group)}"]`);

  // Ô tích của nhóm: tích hết khi mọi quyền trong nhóm được tích, gạch ngang khi tích một phần.
  const sync = () => {
    groupBoxes.forEach((box) => {
      const items = itemsOf(box.dataset.group);
      const checked = [...items].filter((i) => i.checked).length;
      box.checked = checked === items.length;
      box.indeterminate = checked > 0 && checked < items.length;
    });
  };

  form.addEventListener("change", (event) => {
    if (event.target.dataset.group) {
      itemsOf(event.target.dataset.group).forEach((i) => {
        i.checked = event.target.checked;
      });
    }
    sync();
  });
  sync();

  const validation = new JustValidate("#role-form");
  validation
    .addField("#r-name", [
      { rule: "required", errorMessage: "Vui lòng nhập tên nhóm!" },
      { rule: "minLength", value: 2, errorMessage: "Tên nhóm phải có ít nhất 2 ký tự!" }
    ])
    .onSuccess(async () => {
      const permissions = [...form.querySelectorAll("input[name=permissions]:checked")].map((i) => i.value);
      button.disabled = true;
      const data = await ui.sendJson(form.dataset.method, form.dataset.action, {
        name: form.elements.name.value.trim(),
        description: form.elements.description.value.trim(),
        permissions: permissions
      });
      button.disabled = false;

      if (data.code === "success") {
        ui.flash(data.message);
        window.location.href = data.redirect;
        return;
      }
      // Lỗi trùng tên báo ngay dưới ô tên, lỗi khác hiện thông báo nổi.
      if (/Tên nhóm/.test(data.message)) {
        validation.showErrors({ "#r-name": data.message });
      } else {
        ui.toast(data.message, "error");
      }
    });
})();
