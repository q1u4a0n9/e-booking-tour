// A4 Thêm / sửa danh mục (UC14): FilePond cho ảnh, TinyMCE cho mô tả, JustValidate kiểm nhanh
// ở trình duyệt rồi gửi FormData. Server kiểm lại bằng Joi và CatalogService (trùng đường dẫn,
// danh mục cha không là chính nó hay con cháu của nó).
(function () {
  const form = document.getElementById("category-form");
  if (!form) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js
  const kit = window.FormKit; // form-kit.js
  const button = form.querySelector("button[type=submit]");
  const avatarInput = document.getElementById("c-avatar");
  const avatar = kit.image(avatarInput, { defaults: [avatarInput.dataset.default] });
  const description = document.getElementById("c-desc");
  kit.editor(description, { height: 280 });

  // Cùng quy tắc với validates/category.validate.js.
  const validation = new JustValidate("#category-form");
  validation
    .addField("#c-name", [
      { rule: "required", errorMessage: "Vui lòng nhập tên danh mục!" },
      { rule: "minLength", value: 2, errorMessage: "Tên danh mục phải có ít nhất 2 ký tự!" },
      { rule: "maxLength", value: 100, errorMessage: "Tên danh mục không quá 100 ký tự!" }
    ])
    .addField("#c-pos", [
      { validator: (value) => /^\d*$/.test(value.trim()), errorMessage: "Vị trí phải là số nguyên không âm!" }
    ])
    // Không có quy tắc kiểm ở trình duyệt, nhưng phải đăng ký thì showErrors mới hiện được lỗi của server dưới ô này.
    .addField("#c-parent", [{ validator: () => true }])
    .onSuccess(async () => {
      button.disabled = true;
      if (!(await kit.imagesReady())) {
        button.disabled = false;
        ui.toast("Có ảnh trong nội dung chưa tải lên được, vui lòng chèn lại ảnh rồi lưu.", "error");
        return;
      }
      const data = await ui.sendForm(form.dataset.method, form.dataset.action, {
        name: form.elements.name.value.trim(),
        parentId: form.elements.parentId.value,
        status: form.elements.status.value,
        position: form.elements.position.value.trim(),
        description: kit.html(description),
        avatar: avatar.value()
      }, (formData) => avatar.append(formData, "avatar"));
      button.disabled = false;

      if (data.code === "success") {
        ui.flash(data.message);
        window.location.href = data.redirect;
        return;
      }
      // Lỗi của một ô báo ngay dưới ô đó, lỗi khác hiện thông báo nổi.
      if (/tên|đường dẫn/i.test(data.message)) {
        validation.showErrors({ "#c-name": data.message });
      } else if (/cha/.test(data.message)) {
        validation.showErrors({ "#c-parent": data.message });
      } else if (/Vị trí/.test(data.message)) {
        validation.showErrors({ "#c-pos": data.message });
      } else {
        ui.toast(data.message, "error");
      }
    });
})();
