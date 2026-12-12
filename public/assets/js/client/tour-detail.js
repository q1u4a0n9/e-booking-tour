// TourDetailPage (CLS-03, màn hình C3): selectDeparture(departureId), addToCart(), bookNow(departureId).
// UC02 bước 3–6, UC03 bước 1–3. Các dòng lịch do server render (views/client/mixins/departure.pug); file này đổi tháng,
// mở dòng lịch, chọn số khách và cập nhật tạm tính.

// Ảnh tour (như code mẫu): Swiper cho ảnh lớn + dải ảnh nhỏ (thumbs), Viewer.js phóng to ảnh khi bấm vào ảnh lớn,
// ảnh trong Thông tin tour và Lịch trình. Thiếu thư viện nào thì bỏ qua phần đó, trang vẫn xem được.
(function () {
  if (window.Swiper && document.querySelector(".swiper-box-images-main")) {
    const thumbs = document.querySelector(".swiper-box-images-thumb")
      ? new window.Swiper(".swiper-box-images-thumb", { spaceBetween: 5, slidesPerView: 4, watchSlidesProgress: true, breakpoints: { 576: { spaceBetween: 10 } } })
      : null;
    new window.Swiper(".swiper-box-images-main", { spaceBetween: 0, thumbs: thumbs ? { swiper: thumbs } : undefined });
  }
  if (window.Viewer) {
    [".box-images .inner-images-main", ".box-tour-info", ".box-tour-schedule"].forEach((selector) => {
      const element = document.querySelector(selector);
      if (element) {
        new window.Viewer(element, { title: false });
      }
    });
  }
})();

// "Xem tất cả" thông tin tour: chỉ hiện khi nội dung dài hơn khung.
(function () {
  const box = document.querySelector("#box-info");
  const button = document.querySelector("#read-more");
  const content = box.querySelector(".inner-content");
  const check = () => {
    if (!box.classList.contains("active")) {
      button.parentElement.hidden = content.scrollHeight <= content.clientHeight + 1;
    }
  };
  check();
  window.addEventListener("load", check); // ảnh trong nội dung tải xong thì khung cao thêm
  button.addEventListener("click", () => {
    const open = box.classList.toggle("active");
    button.textContent = open ? "Thu gọn" : "Xem tất cả";
  });
})();

// Lịch khởi hành theo tháng.
(function () {
  const { Quantity, CartStore, ClientUI } = window;
  const list = document.querySelector("#dep-list");
  document.querySelectorAll("[data-go-dates]").forEach((button) => button.addEventListener("click", () => {
    document.querySelector("#lich-khoi-hanh").scrollIntoView({ behavior: "smooth" });
  }));
  if (!list) {
    return;
  }
  const items = [...list.querySelectorAll(".departure-item")];
  const summary = document.querySelector("#selected-departure");
  const quantities = new Map(); // departureId → { adult, children, baby }, giữ số khách khi đóng rồi mở lại dòng

  const quantityOf = (item) => {
    if (!quantities.has(item.dataset.id)) {
      quantities.set(item.dataset.id, { adult: 1, children: 0, baby: 0 });
    }
    return quantities.get(item.dataset.id);
  };
  const pricesOf = (item) => ({
    adult: Number(item.dataset.priceAdult),
    children: Number(item.dataset.priceChildren),
    baby: Number(item.dataset.priceBaby)
  });

  // Cập nhật dòng lịch đang mở và khung tóm tắt bên phải.
  const render = (item) => {
    const stock = Number(item.dataset.stock);
    const quantity = quantityOf(item);
    const total = Quantity.money(Quantity.total(pricesOf(item), quantity));
    Quantity.render(item, stock, quantity);
    item.querySelector("[data-seat-hint]").textContent =
      `Dùng ${quantity.adult + quantity.children} / ${stock} chỗ còn lại · tối đa ${Quantity.MAX_GUESTS} khách mỗi đơn`;
    item.querySelector("[data-total]").textContent = total;

    // bookNow(departureId): sang trang Đặt tour kèm số khách đã chọn, giỏ hàng không đổi (UC04 luồng 1a).
    const query = new URLSearchParams({
      departureId: item.dataset.id,
      from: item.querySelector("[data-location]").value,
      ...quantity
    });
    item.querySelector("[data-book-panel]").href = `/checkout?${query}`;

    summary.hidden = false;
    const fields = { dates: item.dataset.dates, code: item.dataset.code, guests: Quantity.text(quantity), total };
    Object.entries(fields).forEach(([name, value]) => {
      summary.querySelector(`[data-field="${name}"]`).textContent = value;
    });
  };

  // selectDeparture(departureId): mở một dòng (đóng dòng khác), bấm lại dòng đang mở thì thu gọn.
  const selectDeparture = (id) => {
    let opened = null;
    items.filter((item) => item.querySelector(".inner-panel")).forEach((item) => {
      const open = item.dataset.id === id && !item.classList.contains("active");
      item.classList.toggle("active", open);
      item.querySelector(".inner-panel").hidden = !open;
      const toggle = item.querySelector("[data-toggle]");
      toggle.textContent = open ? "Thu gọn" : "Chọn";
      toggle.setAttribute("aria-expanded", String(open));
      opened = open ? item : opened;
    });
    if (opened) {
      render(opened);
    } else {
      summary.hidden = true;
    }
  };

  // addToCart(): lưu lịch vào giỏ ở trình duyệt; lịch đã có trong giỏ thì cập nhật số khách (UC03 bước 3).
  const addToCart = (item) => {
    const quantity = quantityOf(item);
    if (quantity.adult < 1) {
      ClientUI.toast("Mỗi tour cần ít nhất 1 người lớn", "error");
      return;
    }
    const location = item.querySelector("[data-location]");
    const updated = CartStore.add({ departureId: item.dataset.id, locationFrom: location.value, ...quantity });
    const body = ClientUI.element("div");
    body.append(
      ClientUI.element("p", "", document.querySelector("#tour-detail").dataset.name),
      ClientUI.element("p", "", `${item.dataset.dates} · ${Quantity.text(quantity)} · khởi hành tại ${location.selectedOptions[0].textContent}`),
      ClientUI.element("p", "muted", "Chỗ chưa được giữ cho tới khi bạn đặt tour.")
    );
    ClientUI.modal({
      title: updated ? "Đã cập nhật giỏ hàng" : "Đã thêm vào giỏ hàng",
      body,
      actions: [{ label: "Xem tiếp", cls: "btn-light" }, { label: "Xem giỏ hàng", onClick: () => { window.location.href = "/cart"; } }]
    });
  };

  list.addEventListener("click", (event) => {
    const item = event.target.closest(".departure-item");
    if (!item || item.classList.contains("is-off")) {
      return;
    }
    const step = event.target.closest("button[data-step]");
    if (step) {
      quantityOf(item)[step.closest(".qty-stepper").dataset.key] += Number(step.dataset.step);
      render(item);
      return;
    }
    if (event.target.closest("[data-add-cart]")) {
      addToCart(item);
      return;
    }
    // Bấm vào dòng (trừ link "Đặt ngay") hoặc nút Chọn / Thu gọn.
    if (event.target.closest(".inner-row") && !event.target.closest("a")) {
      selectDeparture(item.dataset.id);
    }
  });
  list.addEventListener("change", (event) => {
    if (event.target.matches("[data-location]")) {
      render(event.target.closest(".departure-item"));
    }
  });

  document.querySelector("#month-tabs").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-month]");
    if (!button) {
      return;
    }
    document.querySelectorAll("#month-tabs button").forEach((tab) => {
      tab.classList.toggle("active", tab === button);
      tab.setAttribute("aria-pressed", String(tab === button));
    });
    items.forEach((item) => {
      item.hidden = item.dataset.month !== button.dataset.month;
    });
  });

  // Mở sẵn lịch được chỉ định trong địa chỉ (?departureId=, link từ giỏ hàng).
  const selected = document.querySelector("#tour-detail").dataset.selected;
  if (selected) {
    selectDeparture(selected);
    document.querySelector("#lich-khoi-hanh").scrollIntoView();
  }
})();
