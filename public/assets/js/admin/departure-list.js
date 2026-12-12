// A8 Lịch khởi hành (UC15.1): hộp thoại thêm lịch (một ngày hoặc lặp lại mỗi tuần) và sửa lịch.
// JustValidate kiểm nhanh ở trình duyệt; server kiểm lại bằng Joi và DepartureService
// (ngày đi ở tương lai, trùng ngày, giá bán thấp hơn giá gốc, không bớt chỗ thấp hơn số đã đặt).
(function () {
  const form = document.getElementById("departure-form");
  if (!form) {
    return;
  }
  const ui = window.AdminUI; // hàm dùng chung trong layout.js
  const modal = document.getElementById("departure-modal");
  const $ = (id) => document.getElementById(id);
  const template = form.dataset.template ? JSON.parse(form.dataset.template) : null;
  const DAY = 24 * 60 * 60 * 1000;
  let editing = null; // lịch đang sửa (null: đang thêm)

  // Cộng ngày cho chuỗi "2026-12-20" (tính theo UTC để không lệch múi giờ).
  const addDays = (text, days) => new Date(new Date(`${text}T00:00:00Z`).getTime() + days * DAY).toISOString().slice(0, 10);
  const nextSaturday = () => {
    const today = new Date();
    const add = 7 + ((6 - today.getDay() + 7) % 7);
    return new Date(today.getTime() + add * DAY).toISOString().slice(0, 10);
  };
  // Ngày đi sớm nhất còn bán được (R07: trong nước + 3 ngày, nước ngoài + 15 ngày), server tính sẵn theo giờ Việt Nam.
  const earliestDate = template ? template.earliestDate : "";
  const showDate = (text) => text.split("-").reverse().join("/");
  // Thứ Bảy gần nhất từ ngày text trở đi (gợi ý ngày đi mặc định).
  const saturdayFrom = (text) => {
    const date = new Date(`${text}T00:00:00Z`);
    return addDays(text, (6 - date.getUTCDay() + 7) % 7);
  };
  // "1.500.000" hoặc "1500000" → 1500000; ô trống → "".
  const parseMoney = (value) => {
    const digits = String(value).replace(/[^\d]/g, "");
    return digits === "" ? "" : Number(digits);
  };
  const showMoney = (value) => (value === null || value === undefined || value === "" ? "" : Number(value).toLocaleString("vi-VN"));

  // Ô chọn điểm khởi hành: chỉ các điểm của tour.
  const renderLocations = (list, checked) => {
    const box = $("d-locs");
    box.textContent = "";
    list.forEach((city) => {
      const label = document.createElement("label");
      label.className = "check";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.name = "locations";
      input.value = city.id;
      input.checked = checked.includes(city.id);
      label.append(input, ` ${city.name}`);
      box.appendChild(label);
    });
  };

  const setLeg = (prefix, leg = {}) => {
    $(`${prefix}-type`).value = leg.type || "";
    $(`${prefix}-code`).value = leg.code || "";
    $(`${prefix}-depart`).value = leg.departTime || "";
    $(`${prefix}-arrive`).value = leg.arriveTime || "";
    $(`${prefix}-from`).value = leg.from || "";
    $(`${prefix}-to`).value = leg.to || "";
  };
  const getLeg = (prefix) => ({
    type: $(`${prefix}-type`).value.trim(),
    code: $(`${prefix}-code`).value.trim(),
    departTime: $(`${prefix}-depart`).value,
    arriveTime: $(`${prefix}-arrive`).value,
    from: $(`${prefix}-from`).value.trim(),
    to: $(`${prefix}-to`).value.trim()
  });

  // "Sẽ tạo N lịch" khi tích lặp lại mỗi tuần.
  const countRepeat = () => {
    const repeat = $("d-repeat").checked;
    $("d-until").disabled = !repeat;
    const from = $("d-date").value;
    const until = $("d-until").value;
    let n = 0;
    if (repeat && from && until) {
      for (let x = from; x <= until; x = addDays(x, 7)) {
        n += 1;
      }
    }
    $("d-count").textContent = repeat && n ? `Sẽ tạo ${n} lịch, mỗi lịch cách nhau 7 ngày (tối đa 30).` : "";
  };

  const fill = (data) => {
    $("p-adult").value = showMoney(data.priceAdult);
    $("p-child").value = showMoney(data.priceChildren);
    $("p-baby").value = showMoney(data.priceBaby);
    $("p-adult-new").value = showMoney(data.priceNewAdult);
    $("p-child-new").value = showMoney(data.priceNewChildren);
    $("p-baby-new").value = showMoney(data.priceNewBaby);
    $("d-seats").value = data.seats || "";
    renderLocations(data.tourLocations || [], data.locations || []);
    setLeg("o", data.outbound);
    setLeg("i", data.inbound);
    $("d-meet").value = data.meetingPoint || "";
    $("d-meet-time").value = data.meetingTime || "";
    $("d-note").value = data.note || "";
  };

  const open = (data) => {
    editing = data && data.id ? data : null;
    validation.refresh();
    if (editing) {
      $("departure-title").textContent = `Sửa lịch ${editing.code}`;
      $("d-date").value = editing.departureDate;
      $("d-return").value = editing.returnDate;
      $("d-booked-note").hidden = editing.booked === 0;
      $("d-booked-note").textContent = `Lịch đã có ${editing.booked} khách đặt. Giá mới chỉ áp dụng cho đơn đặt sau (R09).`;
      $("d-seats-hint").textContent = editing.booked
        ? `Đã đặt ${editing.booked} chỗ, không bớt thấp hơn số này.`
        : "Bằng số chỗ đã giữ với hãng bay, khách sạn, nhà xe.";
      fill(editing);
    } else {
      $("departure-title").textContent = "Thêm lịch khởi hành";
      const suggested = nextSaturday();
      const start = earliestDate && suggested < earliestDate ? saturdayFrom(earliestDate) : suggested;
      $("d-date").value = start;
      $("d-return").value = addDays(start, (template.days || 1) - 1);
      $("d-repeat").checked = false;
      $("d-until").value = addDays(start, 56);
      $("d-booked-note").hidden = true;
      $("d-seats-hint").textContent = "Bằng số chỗ đã giữ với hãng bay, khách sạn, nhà xe.";
      fill(template);
    }
    watchLocations();
    // Sửa: không đổi ngày đi, ngày về (mã lịch sinh theo ngày đi), không có ô lặp lại.
    $("d-date").min = editing ? "" : earliestDate;
    $("d-date").readOnly = Boolean(editing);
    $("d-return").readOnly = Boolean(editing);
    $("d-repeat-box").hidden = Boolean(editing);
    countRepeat();
    modal.hidden = false;
    $("d-date").focus();
  };
  const close = () => {
    modal.hidden = true;
  };

  modal.addEventListener("click", (event) => {
    if (event.target === modal || event.target.closest("[data-close]")) {
      close();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) {
      close();
    }
  });
  $("d-repeat").addEventListener("change", countRepeat);
  $("d-until").addEventListener("change", countRepeat);
  $("d-date").addEventListener("change", () => {
    if (!editing && template) {
      $("d-return").value = addDays($("d-date").value, (template.days || 1) - 1);
    }
    countRepeat();
  });

  const money = (message) => ({ validator: (value) => /^[\d.\s]*$/.test(value), errorMessage: message });
  const validation = new JustValidate("#departure-form");
  validation
    .addField("#d-date", [
      { rule: "required", errorMessage: "Vui lòng chọn ngày đi!" },
      {
        validator: (value) => Boolean(editing) || !earliestDate || value >= earliestDate,
        errorMessage: `Hạn nhận đặt sẽ qua mất, ngày đi sớm nhất là ${earliestDate ? showDate(earliestDate) : ""}!`
      }
    ])
    .addField("#d-return", [
      { rule: "required", errorMessage: "Vui lòng chọn ngày về!" },
      { validator: (value) => !$("d-date").value || value >= $("d-date").value, errorMessage: "Ngày về phải từ ngày đi trở đi!" }
    ])
    .addField("#p-adult", [
      { rule: "required", errorMessage: "Vui lòng nhập giá người lớn!" },
      money("Giá phải là số nguyên không âm!"),
      { validator: (value) => parseMoney(value) > 0, errorMessage: "Giá người lớn phải lớn hơn 0!" }
    ])
    .addField("#p-child", [money("Giá phải là số nguyên không âm!")])
    .addField("#p-baby", [money("Giá phải là số nguyên không âm!")])
    .addField("#p-adult-new", [money("Giá phải là số nguyên không âm!")])
    .addField("#p-child-new", [money("Giá phải là số nguyên không âm!")])
    .addField("#p-baby-new", [money("Giá phải là số nguyên không âm!")])
    .addField("#d-seats", [
      { rule: "required", errorMessage: "Vui lòng nhập tổng số chỗ!" },
      { rule: "minNumber", value: 1, errorMessage: "Số chỗ phải lớn hơn 0!" },
      { validator: (value) => !editing || Number(value) >= editing.booked, errorMessage: "Không bớt số chỗ thấp hơn số đã đặt!" }
    ])
    .onSuccess(async () => {
      const body = {
        priceAdult: parseMoney($("p-adult").value),
        priceChildren: parseMoney($("p-child").value) || 0,
        priceBaby: parseMoney($("p-baby").value) || 0,
        priceNewAdult: parseMoney($("p-adult-new").value),
        priceNewChildren: parseMoney($("p-child-new").value),
        priceNewBaby: parseMoney($("p-baby-new").value),
        seats: Number($("d-seats").value),
        locations: [...form.querySelectorAll("#d-locs input:checked")].map((box) => box.value),
        outbound: getLeg("o"),
        inbound: getLeg("i"),
        meetingPoint: $("d-meet").value.trim(),
        meetingTime: $("d-meet-time").value,
        note: $("d-note").value.trim()
      };
      let method = "PATCH";
      let url = editing ? `/admin/departure/${editing.id}` : "";
      if (!editing) {
        method = "POST";
        url = `/admin/tour/${form.dataset.tour}/departures`;
        body.departureDate = $("d-date").value;
        body.returnDate = $("d-return").value;
        if ($("d-repeat").checked) {
          body.repeatUntil = $("d-until").value;
        }
      }

      const button = form.querySelector("button[type=submit]");
      button.disabled = true;
      const data = await ui.sendJson(method, url, body);
      button.disabled = false;
      if (data.code === "success") {
        ui.flash(data.message);
        if (editing) {
          window.location.reload();
        } else {
          // Mở đúng tháng của lịch vừa tạo; đường dẫn mới không còn ?add=1 nên hộp thoại không tự bật lại.
          window.location.href = `${url}?month=${body.departureDate.slice(0, 7)}`;
        }
        return;
      }
      // Lỗi của một ô báo ngay dưới ô đó, lỗi khác hiện thông báo nổi.
      const fieldOf = [
        [/Ngày đi|Trùng ngày|ngày đi sớm nhất/, "#d-date"], [/Ngày về/, "#d-return"], [/số chỗ|Số chỗ|chỗ được đặt/, "#d-seats"],
        [/Giá bán người lớn/, "#p-adult-new"], [/Giá bán trẻ em/, "#p-child-new"], [/Giá bán em bé/, "#p-baby-new"],
        [/Giá người lớn/, "#p-adult"]
      ].find(([pattern]) => pattern.test(data.message));
      if (fieldOf) {
        validation.showErrors({ [fieldOf[1]]: data.message });
      } else {
        ui.toast(data.message, "error");
      }
    });

  // JustValidate nhớ danh sách ô tích ngay lúc đăng ký nhóm, mà các điểm đón được vẽ lại mỗi lần mở hộp thoại:
  // phải đăng ký lại sau khi vẽ, không thì nhóm luôn bị coi là chưa tích và không lưu được lịch.
  let watching = false;
  const watchLocations = () => {
    if (watching) {
      validation.removeGroup("#d-locs");
    }
    validation.addRequiredGroup("#d-locs", "Chọn ít nhất một điểm khởi hành!");
    watching = true;
  };

  // Nút "Thêm lịch" và "Sửa" trên từng dòng.
  const add = $("btn-add");
  if (add && template) {
    add.addEventListener("click", () => open(null));
    if (form.dataset.openAdd === "1") {
      open(null); // vừa tạo tour xong: mở luôn hộp thoại thêm lịch (như FE-preview)
    }
  }
  // Gửi PATCH của nút trên dòng: thành công thì tải lại trang, lỗi thì mở lại nút và báo.
  const patchRow = async (button, url) => {
    button.disabled = true;
    const data = await ui.sendJson("PATCH", url);
    if (data.code === "success") {
      ui.flash(data.message);
      window.location.reload();
      return;
    }
    button.disabled = false;
    ui.toast(data.message, "error");
  };
  const rows = $("departure-rows");
  if (rows) {
    rows.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-edit]");
      if (button) {
        open(JSON.parse(button.dataset.edit));
        return;
      }
      // Xóa lịch tạo nhầm (UC15.1 luồng 6b): nút chỉ hiện ở lịch chưa có ai giữ chỗ.
      const deleteButton = event.target.closest("[data-delete]");
      if (deleteButton) {
        const { code, info } = deleteButton.dataset;
        if (window.confirm(`Chuyển lịch ${code} (ngày đi ${info}) vào thùng rác?\nCó thể khôi phục trong Thùng rác.`)) {
          await patchRow(deleteButton, `/admin/departure/${deleteButton.dataset.delete}/delete`);
        }
        return;
      }
      // Chốt đoàn (UC15.1 bước 6): ngừng nhận khách, rồi xem "Danh sách đoàn" gửi hãng bay, khách sạn.
      const closeButton = event.target.closest("[data-close]");
      if (!closeButton) {
        return;
      }
      const question = `Chốt đoàn ${closeButton.dataset.code}?\nNgừng nhận khách cho lịch ${closeButton.dataset.info}. `
        + "Khách sẽ thấy lịch là Đã chốt đoàn.";
      if (!window.confirm(question)) {
        return;
      }
      await patchRow(closeButton, `/admin/departure/${closeButton.dataset.close}/close`);
    });
  }
})();
