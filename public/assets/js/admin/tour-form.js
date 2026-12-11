// A6 Thêm / sửa tour (UC15): FilePond cho ảnh đại diện và album, TinyMCE cho thông tin tour và
// từng ngày lịch trình (kéo thả đổi thứ tự), JustValidate kiểm nhanh rồi gửi FormData.
// Server kiểm lại bằng Joi và CatalogService (mã tour trùng, danh mục, điểm khởi hành có thật).
(function () {
  const form = document.getElementById("tour-form");
  if (!form) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js
  const kit = window.FormKit; // form-kit.js
  const button = form.querySelector("button[type=submit]");
  const isCreate = form.dataset.method === "POST";

  const avatarInput = document.getElementById("t-avatar");
  const imagesInput = document.getElementById("t-images");
  const avatar = kit.image(avatarInput, { defaults: [avatarInput.dataset.default] });
  const images = kit.image(imagesInput, { multi: true, max: 10, defaults: JSON.parse(imagesInput.dataset.default || "[]") });
  const information = document.getElementById("t-info");
  kit.editor(information, { height: 340 });
  const schedBox = document.getElementById("t-sched");
  const schedule = kit.schedule(schedBox, JSON.parse(schedBox.dataset.schedules || "[]"));

  // Cùng quy tắc với validates/tour.validate.js.
  const validation = new JustValidate("#tour-form");
  validation
    .addField("#t-name", [
      { rule: "required", errorMessage: "Vui lòng nhập tên tour!" },
      { rule: "minLength", value: 2, errorMessage: "Tên tour phải có ít nhất 2 ký tự!" }
    ])
    .addField("#t-cat", [{ rule: "required", errorMessage: "Vui lòng chọn danh mục!" }])
    .addField("#t-pos", [
      { validator: (value) => /^\d*$/.test(value.trim()), errorMessage: "Vị trí phải là số nguyên không âm!" }
    ])
    .addRequiredGroup("#t-locs", "Chọn ít nhất một điểm khởi hành!");
  if (isCreate) {
    validation.addField("#t-code", [
      { rule: "required", errorMessage: "Vui lòng nhập mã tour!" },
      { validator: (value) => /^[A-Za-z0-9]{3,10}$/.test(value.trim()), errorMessage: "Mã tour gồm 3–10 chữ in hoa hoặc số!" }
    ]);
  }

  validation.onSuccess(async () => {
    button.disabled = true;
    const ready = await kit.imagesReady();
    button.disabled = false;
    if (!ready) {
      ui.toast("Có ảnh trong nội dung chưa tải lên được, vui lòng chèn lại ảnh rồi lưu.", "error");
      return;
    }
    // UC15 bước 2: ít nhất một ngày lịch trình, mỗi ngày phải có tiêu đề.
    const schedules = schedule.get();
    const missing = schedules.findIndex((day) => !day.title);
    if (missing > -1) {
      ui.toast(`Ngày thứ ${missing + 1} của lịch trình chưa có tiêu đề.`, "error");
      schedBox.querySelectorAll("[data-title]")[missing].focus();
      return;
    }

    const body = {
      name: form.elements.name.value.trim(),
      categoryId: form.elements.categoryId.value,
      status: form.elements.status.value,
      position: form.elements.position.value.trim(),
      locations: [...form.querySelectorAll("input[name=locations]:checked")].map((box) => box.value),
      destination: form.elements.destination.value.trim(),
      time: form.elements.time.value.trim(),
      vehicle: form.elements.vehicle.value.trim(),
      domestic: form.querySelector("input[name=domestic]:checked").value === "1",
      information: kit.html(information),
      schedules: schedules,
      avatar: avatar.value(),
      images: images.value()
    };
    if (isCreate) {
      body.code = form.elements.code.value.trim().toUpperCase();
    }

    button.disabled = true;
    const data = await ui.sendForm(form.dataset.method, form.dataset.action, body, (formData) => {
      avatar.append(formData, "avatar");
      images.append(formData, "images");
    });
    button.disabled = false;

    if (data.code === "success") {
      ui.flash(data.message);
      window.location.href = data.redirect;
      return;
    }
    // Lỗi của một ô báo ngay dưới ô đó, lỗi khác hiện thông báo nổi.
    if (/Mã tour/.test(data.message)) {
      validation.showErrors({ "#t-code": data.message });
    } else if (/tên tour/i.test(data.message)) {
      validation.showErrors({ "#t-name": data.message });
    } else if (/Danh mục/.test(data.message)) {
      validation.showErrors({ "#t-cat": data.message });
    } else {
      ui.toast(data.message, "error");
    }
  });
})();
