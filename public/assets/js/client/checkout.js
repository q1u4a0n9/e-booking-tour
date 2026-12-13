// BookingForm (CLS-03, màn hình C5): selectQuantity(locationFrom, adult, children, baby), enterContact(contact),
// enterPassengers(list), tickPassengerInfoLater(), submit(paymentMethod, paymentType). UC04 bước 1–3, luồng 1a.
// Giá, số chỗ, ngày đi lấy từ POST /cart/detail (như giỏ hàng); khi đặt, server kiểm tra và tính lại TẤT CẢ
// (BookingService.createOrder), phần kiểm tra ở đây chỉ để khách sửa ngay trên trang.
(function () {
  const { CartStore, ClientUI, Quantity } = window;
  const $ = (selector) => document.querySelector(selector);
  const form = $("#booking-form");
  if (!form) {
    return;
  }
  const notices = $("#checkout-notices");
  const RULES = {
    depositPercent: Number(form.dataset.depositPercent),
    holdOnline: form.dataset.holdOnline,
    holdOffline: form.dataset.holdOffline
  };
  const OBJECT_ID = /^[a-f\d]{24}$/i;
  const PHONE = /^0\d{9}$/;
  const ID_NUMBER = /^(\d{9}|\d{12})$/; // CCCD 12 số (CMND cũ 9 số), không bắt buộc
  const params = new URLSearchParams(window.location.search);
  const mode = params.get("departureId") ? "now" : "cart"; // "Đặt ngay" (luồng 1a) hay từ giỏ
  // Loại khách: khóa số khách (giỏ, /cart/detail) → giá trị PassengerType (CLS-06), nhãn, độ tuổi (R06).
  const TYPES = [
    { key: "adult", type: "adult", label: "Người lớn", age: "từ 12 tuổi", badge: "badge-blue" },
    { key: "children", type: "child", label: "Trẻ em", age: "2–11 tuổi", badge: "badge-purple" },
    { key: "baby", type: "baby", label: "Em bé", age: "dưới 2 tuổi", badge: "badge-gray" }
  ];
  let items = [];                 // các lịch server trả (giá, số chỗ, ngày đi...) kèm số khách
  const paxValues = new Map();    // ô hành khách đã nhập, khóa "departureId|type|stt": vẽ lại không mất chữ
  let paxFields = [];             // id các ô hành khách đang gắn với JustValidate

  // ---------- Thông báo, chặn trang ----------
  const notice = (type, text, link) => {
    const box = ClientUI.element("div", `notice notice-${type}`, text);
    if (link) {
      const anchor = ClientUI.element("a", "", link.label);
      anchor.href = link.href;
      box.append(" ", anchor);
    }
    return box;
  };
  const stop = (type, text, link) => {
    notices.append(notice(type, text, link));
    $("#checkout-loading").hidden = true;
    form.hidden = true;
  };

  // ---------- Các lịch cần đặt ----------
  const count = (value, min) => {
    const number = Number.parseInt(value, 10);
    return Number.isInteger(number) && number >= min ? Math.min(number, Quantity.MAX_GUESTS) : min;
  };
  const readLines = () => {
    if (mode === "now") {
      const from = params.get("from") || "";
      return [{
        departureId: params.get("departureId"),
        locationFrom: OBJECT_ID.test(from) ? from : "",
        adult: count(params.get("adult"), 1),
        children: count(params.get("children"), 0),
        baby: count(params.get("baby"), 0)
      }];
    }
    return CartStore.get().filter((line) => line.checked)
      .map(({ departureId, locationFrom, adult, children, baby }) => ({ departureId, locationFrom, adult, children, baby }));
  };

  // Giỏ ghi lại theo kết quả server: bỏ lịch không đặt được, giảm số khách vượt chỗ (như trang giỏ hàng).
  const syncCart = (data) => {
    const removed = new Set(data.unavailable.map((row) => row.departureId.toLowerCase()));
    const byId = new Map(data.items.map((item) => [item.departureId, item]));
    CartStore.set(CartStore.get()
      .filter((line) => !removed.has(line.departureId.toLowerCase()))
      .map((line) => {
        const item = byId.get(line.departureId.toLowerCase());
        return item ? { ...line, locationFrom: item.locationFrom, adult: item.adult, children: item.children, baby: item.baby } : line;
      }));
  };

  // ---------- selectQuantity(locationFrom, adult, children, baby): chỉ khi "Đặt ngay" ----------
  const renderQuantity = () => {
    if (mode !== "now") {
      return;
    }
    const item = items[0];
    const box = $("#step-quantity");
    box.hidden = false;
    const texts = { name: item.tour.name, dates: item.dates, code: item.code, stock: item.stock };
    Object.entries(texts).forEach(([name, value]) => {
      box.querySelector(`[data-q="${name}"]`).textContent = value;
    });
    const select = $("#q-loc");
    if (!select.options.length) {
      select.append(...item.locations.map((city) => new Option(city.name, city.id, false, city.id === item.locationFrom)));
    }
    Quantity.render($("#q-steps"), item.stock, item);
    Quantity.KEYS.forEach((key) => {
      $(`#q-steps .qty-stepper[data-key="${key}"]`).parentElement.querySelector(".inner-price").textContent =
        `× ${item.prices[key].toLocaleString("vi-VN")}`;
    });
    $("#q-change").href = `/tour/detail/${item.tour.slug}?departureId=${item.departureId}#lich-khoi-hanh`;
  };

  // ---------- enterPassengers(list) ----------
  // Tuổi tròn vào ngày đi, từ hai chuỗi "yyyy-mm-dd" (cùng cách với ageAt ở server).
  const ageAt = (birthday, date) => {
    const [by, bm, bd] = birthday.split("-").map(Number);
    const [y, m, d] = date.split("-").map(Number);
    if (!by || !y) {
      return null;
    }
    const age = y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
    return age >= 0 ? age : null;
  };
  const typeOfAge = (age) => {
    if (age === null) {
      return null;
    }
    if (age >= 12) {
      return "adult";
    }
    return age >= 2 ? "child" : "baby";
  };

  const renderPax = () => {
    unregisterPax();
    const later = $("#pax-later").checked;
    $("#pax-later-note").hidden = !later;
    $("#pax-age-hint").hidden = later;
    const box = $("#pax-box");
    if (later) {
      box.replaceChildren();
      registerPax();
      return;
    }
    let seq = 0;
    box.replaceChildren(...items.map((item) => {
      const group = ClientUI.element("div", "pax-group");
      group.append(ClientUI.element("div", "inner-head", `${item.tour.name} · ${item.dates} · ${Quantity.text(item)}`));
      TYPES.forEach((info) => {
        for (let number = 1; number <= item[info.key]; number += 1) {
          const node = $("#pax-template").content.firstElementChild.cloneNode(true);
          const key = `${item.departureId}|${info.type}|${number}`;
          Object.assign(node.dataset, { key, departure: item.departureId, type: info.type });
          const badge = node.querySelector('[data-pax="label"]');
          badge.textContent = `${info.label} ${number}`;
          badge.classList.add(info.badge);
          node.querySelector('[data-pax="age"]').textContent = info.age;
          if (item.domestic) {
            node.querySelectorAll("[data-foreign]").forEach((field) => field.remove()); // hộ chiếu chỉ cho tour nước ngoài (R12)
          }
          seq += 1;
          const saved = paxValues.get(key) || {};
          node.querySelectorAll("[data-f]").forEach((input) => {
            const field = input.dataset.f;
            input.id = `px${seq}-${field}`;
            node.querySelector(`[data-for="${field}"]`).htmlFor = input.id;
            input.value = saved[field] || "";
          });
          node.querySelector('[data-f="birthday"]').max = item.departureDate;
          const expiry = node.querySelector('[data-f="passportExpiry"]');
          if (expiry) {
            expiry.min = item.returnDate;
          }
          group.append(node);
        }
      });
      return group;
    }));
    registerPax();
  };

  // ---------- Tóm tắt đơn, hình thức trả ----------
  const money = Quantity.money;
  const depositOf = (total) => Math.round(total * RULES.depositPercent / 100 / 1000) * 1000; // như depositOf ở server
  const lineTotal = (item) => Quantity.total(item.prices, item);

  const renderSummary = () => {
    $("#summary-items").replaceChildren(...items.map((item) => {
      const node = $("#summary-template").content.firstElementChild.cloneNode(true);
      const city = item.locations.find((location) => location.id === item.locationFrom);
      node.querySelector('[data-s="name"]').textContent = item.tour.name;
      node.querySelector('[data-s="dates"]').textContent = `${item.dates}${city ? ` · từ ${city.name}` : ""}`;
      node.querySelector('[data-s="legs"]').replaceChildren(...item.legs.map((leg) => {
        const row = ClientUI.element("div", "inner-leg");
        row.append(ClientUI.element("span", "", leg.label), ClientUI.element("span", "", leg.text));
        return row;
      }));
      node.querySelector('[data-s="lines"]').replaceChildren(...TYPES.filter((info) => item[info.key] > 0).map((info) => {
        const row = ClientUI.element("div");
        row.append(
          ClientUI.element("span", "", `${item[info.key]} ${info.label.toLowerCase()} × ${item.prices[info.key].toLocaleString("vi-VN")}`),
          ClientUI.element("span", "", (item[info.key] * item.prices[info.key]).toLocaleString("vi-VN"))
        );
        return row;
      }));
      return node;
    }));

    // R15: lịch đi trong 10 ngày tới chỉ cho trả đủ; đơn nhiều lịch tính theo lịch đi sớm nhất.
    const earliest = items.reduce((min, item) => (!min || item.departureDate < min.departureDate ? item : min), null);
    const canDeposit = items.every((item) => item.canDeposit);
    const deposit = $("#opt-deposit");
    deposit.querySelector("input").disabled = !canDeposit;
    deposit.classList.toggle("is-disabled", !canDeposit);
    $("#deposit-hint").textContent = canDeposit
      ? `Phần còn lại trả trước hết ngày ${earliest.remainingDue}`
      : "Lịch đi trong 10 ngày tới, cần trả đủ";
    if (!canDeposit && form.elements.paymentType.value === "deposit") {
      form.elements.paymentType.value = "full";
    }

    const total = items.reduce((sum, item) => sum + lineTotal(item), 0);
    const isDeposit = form.elements.paymentType.value === "deposit";
    const first = isDeposit ? depositOf(total) : total;
    const online = ["vnpay", "zalopay"].includes(form.elements.paymentMethod.value);
    const row = (label, value, className = "", valueClass = "") => {
      const line = ClientUI.element("div", className);
      line.append(ClientUI.element("span", "", label), ClientUI.element("span", valueClass, value));
      return line;
    };
    $("#summary-total").replaceChildren(...[
      row("Tổng tiền", money(total), "is-total"),
      row(`Trả lần này${isDeposit ? ` (cọc ${RULES.depositPercent}%)` : ""}`, money(first), "", "text-price"),
      isDeposit ? row(`Còn lại, hạn ${earliest.remainingDue}`, money(total - first), "muted") : null,
      row("Giữ chỗ sau khi đặt", online ? RULES.holdOnline : RULES.holdOffline, "muted")
    ].filter(Boolean));
  };

  const renderAll = () => {
    renderQuantity();
    renderPax();
    renderSummary();
  };

  // ---------- Kiểm tra form bằng JustValidate (như form email ở footer) ----------
  const validation = window.JustValidate ? new window.JustValidate("#booking-form", { focusInvalidField: true, lockForm: true }) : null;

  // Luật của từng ô hành khách; item: lịch của hành khách đó.
  const paxRules = (input, item, type) => {
    const field = input.dataset.f;
    const label = TYPES.find((info) => info.type === type).label.toLowerCase();
    const required = (message) => ({ rule: "required", errorMessage: message });
    return {
      fullName: [required("Nhập họ tên"), { rule: "maxLength", value: 100, errorMessage: "Họ tên quá dài" }],
      gender: [required("Chọn giới tính")],
      birthday: [required("Nhập ngày sinh"), {
        validator: (value) => typeOfAge(ageAt(value, item.departureDate)) === type,
        errorMessage: (value) => {
          const age = ageAt(value, item.departureDate);
          return age === null ? "Ngày sinh phải trước ngày đi" : `${age} tuổi vào ngày đi, không phải ${label}`;
        }
      }],
      idNumber: [{ validator: (value) => !value.trim() || ID_NUMBER.test(value.trim()), errorMessage: "CCCD gồm 12 chữ số" }],
      passportNumber: [required("Nhập số hộ chiếu")],
      passportExpiry: [required("Nhập ngày hết hạn"), {
        validator: (value) => value >= item.returnDate,
        errorMessage: "Hộ chiếu phải còn hạn đến ngày về"
      }]
    }[field];
  };

  // Ô "Đồng ý điều khoản" gắn SAU các ô hành khách: JustValidate đưa con trỏ tới ô lỗi gắn trước nhất, nên thứ tự
  // gắn phải đúng thứ tự trên trang.
  const registerPax = () => {
    if (!validation) {
      return;
    }
    document.querySelectorAll("#pax-box .pax-row").forEach((node) => {
      const item = items.find((row) => row.departureId === node.dataset.departure);
      node.querySelectorAll("[data-f]").forEach((input) => {
        validation.addField(`#${input.id}`, paxRules(input, item, node.dataset.type));
        paxFields.push(`#${input.id}`);
      });
    });
    validation.addField("#agree", [{ rule: "required", errorMessage: "Cần đồng ý Điều khoản và Chính sách hủy tour" }], { errorsContainer: "#agree-error" });
    paxFields.push("#agree");
  };
  function unregisterPax() {
    if (validation) {
      paxFields.forEach((selector) => validation.removeField(selector));
    }
    paxFields = [];
  }

  // Không tải được JustValidate: kiểm tra những ô bắt buộc rồi báo bằng thông báo nổi.
  const fallbackCheck = () => {
    const f = form.elements;
    const problems = [
      [!f.fullName.value.trim(), f.fullName, "Nhập họ và tên người liên hệ"],
      [!PHONE.test(f.phone.value.replace(/\s/g, "")), f.phone, "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0"],
      [!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim()), f.email, "Email chưa đúng định dạng"],
      ...[...document.querySelectorAll("#pax-box [data-f]")]
        .filter((input) => !["idNumber"].includes(input.dataset.f))
        .map((input) => [!input.value.trim(), input, "Nhập đủ thông tin hành khách, hoặc tích ô Nhân viên liên hệ lấy thông tin"]),
      [!f.agreedTerms.checked, f.agreedTerms, "Cần đồng ý Điều khoản và Chính sách hủy tour"]
    ];
    const problem = problems.find(([bad]) => bad);
    if (problem) {
      ClientUI.toast(problem[2], "error");
      problem[1].focus();
      return false;
    }
    return true;
  };

  // ---------- submit(paymentMethod, paymentType) ----------
  const collect = () => {
    const f = form.elements;
    const later = $("#pax-later").checked;
    return {
      fullName: f.fullName.value.trim(),
      phone: f.phone.value.replace(/\s/g, ""),
      email: f.email.value.trim(),
      address: f.address.value.trim(),
      note: f.note.value.trim(),
      paymentMethod: f.paymentMethod.value,
      paymentType: f.paymentType.value,
      agreedTerms: f.agreedTerms.checked,
      passengerInfoLater: later,
      items: items.map(({ departureId, locationFrom, adult, children, baby }) => ({ departureId, locationFrom, adult, children, baby })),
      passengers: later ? [] : [...document.querySelectorAll("#pax-box .pax-row")].map((node) => {
        const value = (field) => {
          const input = node.querySelector(`[data-f="${field}"]`);
          return input ? input.value.trim() : "";
        };
        return {
          departureId: node.dataset.departure,
          type: node.dataset.type,
          fullName: value("fullName"),
          gender: value("gender"),
          birthday: value("birthday"),
          idNumber: value("idNumber"),
          passportNumber: value("passportNumber"),
          passportExpiry: value("passportExpiry")
        };
      })
    };
  };

  // Đặt xong: bỏ các lịch vừa đặt khỏi giỏ (UC04 bước 9; "Đặt ngay" không đụng giỏ) rồi sang trang tiếp theo.
  const onCreated = (data) => {
    if (mode === "cart") {
      const booked = new Set(items.map((item) => item.departureId));
      CartStore.set(CartStore.get().filter((line) => !booked.has(line.departureId.toLowerCase())));
    }
    window.location.href = data.redirect;
  };

  // Luồng 6a: một lịch không còn đủ chỗ (người khác vừa đặt mất). Đơn chưa được tạo; gợi ý lịch khác của tour.
  const showNoSeat = (data) => {
    const body = ClientUI.element("div");
    body.append(notice("error", `${data.message} Đơn chưa được tạo, không có chỗ nào bị giữ.`));
    if (data.suggestions.length) {
      body.append(ClientUI.element("p", "", "Lịch khác của tour còn đủ chỗ:"));
      const list = ClientUI.element("div", "actions");
      data.suggestions.forEach((other) => {
        const link = ClientUI.element("a", "btn btn-outline btn-sm", `${other.date} · còn ${other.stock} chỗ`);
        const line = items.find((item) => item.departureId === data.departureId) || items[0];
        link.href = mode === "now"
          ? `/checkout?${new URLSearchParams({ departureId: other.departureId, adult: line.adult, children: line.children, baby: line.baby })}`
          : `/tour/detail/${other.slug}?departureId=${other.departureId}#lich-khoi-hanh`;
        list.append(link);
      });
      body.append(list);
    } else {
      body.append(ClientUI.element("p", "", "Tour không còn lịch nào đủ chỗ cho số khách này."));
    }
    ClientUI.modal({
      title: "Không đủ chỗ",
      body,
      actions: [{ label: mode === "cart" ? "Về giỏ hàng" : "Đóng", cls: "btn-light", onClick: () => {
        if (mode === "cart") {
          window.location.href = "/cart";
        }
      } }]
    });
  };

  const submit = async () => {
    const guests = items.reduce((sum, item) => sum + item.adult + item.children + item.baby, 0);
    if (guests > Quantity.MAX_GUESTS) {
      ClientUI.toast(`Mỗi đơn tối đa ${Quantity.MAX_GUESTS} khách. Bớt lịch trong giỏ hoặc giảm số khách.`, "error");
      return;
    }
    const button = $("#btn-submit");
    button.disabled = true; // chống bấm hai lần tạo hai đơn
    const data = await ClientUI.sendJson("POST", "/order/create", collect());
    if (data.code === "success") {
      onCreated(data);
      return;
    }
    button.disabled = false;
    if (Array.isArray(data.suggestions)) {
      showNoSeat(data);
    } else if (data.field && validation && document.querySelector(`#${data.field}`)) {
      validation.showErrors({ [`#${data.field}`]: data.message });
    } else {
      ClientUI.toast(data.message, "error");
    }
  };

  if (validation) {
    validation
      .addField("#fullName", [
        { rule: "required", errorMessage: "Nhập họ và tên người liên hệ" },
        { rule: "maxLength", value: 100, errorMessage: "Họ tên quá dài" }
      ])
      .addField("#phone", [
        { rule: "required", errorMessage: "Nhập số điện thoại" },
        { validator: (value) => PHONE.test(value.replace(/\s/g, "")), errorMessage: "Số điện thoại gồm 10 chữ số, bắt đầu bằng 0" }
      ])
      .addField("#email", [
        { rule: "required", errorMessage: "Nhập email để nhận xác nhận và mã đơn" },
        { rule: "email", errorMessage: "Email chưa đúng định dạng" }
      ])
      .onSuccess(submit);
  } else {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (fallbackCheck()) {
        submit();
      }
    });
  }

  // ---------- Sự kiện ----------
  $("#pax-box").addEventListener("input", (event) => {
    const node = event.target.closest(".pax-row");
    if (node && event.target.dataset.f) {
      paxValues.set(node.dataset.key, { ...paxValues.get(node.dataset.key), [event.target.dataset.f]: event.target.value });
    }
  });
  $("#pax-box").addEventListener("change", (event) => {
    const node = event.target.closest(".pax-row");
    if (node && event.target.dataset.f) {
      paxValues.set(node.dataset.key, { ...paxValues.get(node.dataset.key), [event.target.dataset.f]: event.target.value });
    }
  });
  $("#pax-later").addEventListener("change", renderPax);
  form.addEventListener("change", (event) => {
    if (event.target.name === "paymentMethod" || event.target.name === "paymentType") {
      renderSummary();
    }
  });
  $("#q-steps").addEventListener("click", (event) => {
    const step = event.target.closest("button[data-step]");
    if (!step || step.disabled) {
      return;
    }
    const key = step.closest(".qty-stepper").dataset.key;
    items[0][key] += Number(step.dataset.step);
    renderAll();
  });
  $("#q-loc").addEventListener("change", (event) => {
    items[0].locationFrom = event.target.value;
    renderSummary();
  });

  // ---------- Nạp dữ liệu ----------
  const load = async () => {
    const lines = readLines();
    if (lines.length === 0) {
      stop("warn", "Chưa có lịch nào được chọn để đặt.", { href: "/cart", label: "Về giỏ hàng" });
      return;
    }
    if (!OBJECT_ID.test(lines[0].departureId)) {
      stop("error", "Lịch khởi hành không hợp lệ.", { href: "/search", label: "Xem các tour" });
      return;
    }
    const data = await ClientUI.sendJson("POST", "/cart/detail", { items: lines });
    if (data.code !== "success") {
      stop("error", data.message, { href: window.location.href, label: "Thử lại" });
      return;
    }
    if (mode === "cart") {
      syncCart(data);
      notices.replaceChildren(...data.notices.map((text) => notice("warn", text)));
      if (data.items.length === 0) {
        stop("warn", "Các lịch đã chọn không còn đặt được.", { href: "/cart", label: "Về giỏ hàng" });
        return;
      }
    } else if (data.items.length === 0) {
      const bad = data.unavailable[0];
      stop("error", `Lịch này không đặt được nữa: ${bad ? bad.reason : "lịch khởi hành không còn tồn tại"}.`,
        bad && bad.slug ? { href: `/tour/detail/${bad.slug}#lich-khoi-hanh`, label: "Chọn lịch khác" } : { href: "/search", label: "Xem các tour" });
      return;
    } else {
      // "Đặt ngay": chỉ báo giảm số khách, đổi điểm đón (câu "bỏ khỏi giỏ" không áp dụng).
      notices.replaceChildren(...data.notices.filter((text) => !text.startsWith("Đã bỏ")).map((text) => notice("warn", text)));
    }
    items = data.items;
    $("#checkout-loading").hidden = true;
    form.hidden = false;
    renderAll();
  };

  load();
})();
