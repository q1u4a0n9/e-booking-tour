// CartPage (CLS-03, màn hình C4): updateQuantity(item), checkout(). UC03 bước 4–6, luồng 5a, 5b.
// Giỏ (CartStore) chỉ có mã lịch, điểm đón, số khách; giá, số chỗ, tên tour lấy từ POST /cart/detail.
(function () {
  const { CartStore, ClientUI, Quantity } = window;
  const $ = (selector) => document.querySelector(selector);
  const list = $("#cart-list");
  const template = $("#cart-item-template");
  let items = []; // các dòng server trả, kèm checked

  // Chỉ hiện một trong bốn khối: đang tải, lỗi, giỏ trống, danh sách.
  const show = (id) => {
    ["#cart-loading", "#cart-error", "#cart-empty", "#cart-layout"].forEach((selector) => {
      $(selector).hidden = selector !== id;
    });
  };

  const save = () => CartStore.set(items.map(({ departureId, locationFrom, adult, children, baby, checked }) => (
    { departureId, locationFrom, adult, children, baby, checked }
  )));

  const lineTotal = (item) => Quantity.total(item.prices, item);

  // Tóm tắt: chỉ tính các dòng đang chọn (UC03 bước 6).
  const renderSummary = () => {
    const selected = items.filter((item) => item.checked);
    const row = (label, value, className = "") => {
      const line = ClientUI.element("div", className);
      line.append(ClientUI.element("span", "", label), ClientUI.element("span", className ? "text-price" : "", value));
      return line;
    };
    const guests = selected.reduce((sum, item) => sum + item.adult + item.children + item.baby, 0);
    $("#cart-summary").replaceChildren(
      row("Đã chọn", `${selected.length} lịch · ${guests} khách`),
      ...selected.map((item) => row(`${item.tour.destination || item.tour.name} ${item.shortDate}`, Quantity.money(lineTotal(item)))),
      row("Tạm tính", Quantity.money(selected.reduce((sum, item) => sum + lineTotal(item), 0)), "is-total")
    );
    $("#btn-checkout").disabled = selected.length === 0;
    $("#check-all").checked = selected.length === items.length;
  };

  const renderItem = (item) => {
    const node = template.content.firstElementChild.cloneNode(true);
    node.dataset.id = item.departureId;
    const link = `/tour/detail/${item.tour.slug}?departureId=${item.departureId}`;
    node.querySelectorAll("[data-link]").forEach((anchor) => {
      anchor.href = link;
    });
    node.querySelector('[data-field="avatar"]').src = item.tour.avatar || "/assets/images/banner-8.jpg";
    const texts = { name: item.tour.name, dates: item.dates, code: item.code, badge: item.badge.text };
    Object.entries(texts).forEach(([name, value]) => {
      node.querySelector(`[data-field="${name}"]`).textContent = value;
    });
    node.querySelector('[data-field="badge"]').classList.add(`badge-${item.badge.color}`);
    node.querySelector("[data-check]").checked = item.checked;
    node.querySelector("[data-location]").append(...item.locations.map((city) => new Option(city.name, city.id, false, city.id === item.locationFrom)));
    Quantity.KEYS.forEach((key) => {
      node.querySelector(`.qty-stepper[data-key="${key}"]`).parentElement.querySelector(".inner-price").textContent =
        `× ${item.prices[key].toLocaleString("vi-VN")}`;
    });
    return node;
  };

  // Số khách, thành tiền của một dòng.
  const refreshItem = (item) => {
    const node = list.querySelector(`.cart-item[data-id="${item.departureId}"]`);
    Quantity.render(node, item.stock, item);
    node.querySelector('[data-field="total"]').textContent = Quantity.money(lineTotal(item));
  };

  const render = () => {
    if (items.length === 0) {
      show("#cart-empty");
      return;
    }
    list.replaceChildren(...items.map(renderItem));
    items.forEach(refreshItem);
    renderSummary();
    show("#cart-layout");
  };

  // Bước 5: hỏi server giá, số chỗ, trạng thái mới nhất. Server bỏ lịch không đặt được, giảm số khách vượt
  // chỗ; giỏ ở trình duyệt được ghi lại theo đúng kết quả đó.
  const load = async () => {
    const lines = CartStore.get();
    if (lines.length === 0) {
      show("#cart-empty");
      return;
    }
    show("#cart-loading");
    const data = await ClientUI.sendJson("POST", "/cart/detail", {
      items: lines.map(({ departureId, locationFrom, adult, children, baby }) => ({ departureId, locationFrom, adult, children, baby }))
    });
    if (data.code !== "success") {
      $("#cart-error-message").textContent = data.message;
      show("#cart-error");
      return;
    }
    const checked = new Map(lines.map((line) => [line.departureId, line.checked]));
    items = data.items.map((item) => ({ ...item, checked: checked.get(item.departureId) !== false }));
    save();
    $("#cart-notices").replaceChildren(...data.notices.map((text) => ClientUI.element("div", "notice notice-warn", text)));
    $("#cart-time").textContent = data.checkedAt;
    render();
  };

  // updateQuantity(item): đổi số khách, điểm đón hoặc chọn/bỏ chọn rồi lưu giỏ, tính lại.
  const updateQuantity = (item, changes) => {
    Object.assign(item, changes);
    save();
    refreshItem(item);
    renderSummary();
  };

  const itemOf = (event) => {
    const node = event.target.closest(".cart-item");
    return node ? items.find((item) => item.departureId === node.dataset.id) : null;
  };

  list.addEventListener("click", (event) => {
    const item = itemOf(event);
    if (!item) {
      return;
    }
    const step = event.target.closest("button[data-step]");
    if (step) {
      const key = step.closest(".qty-stepper").dataset.key;
      updateQuantity(item, { [key]: item[key] + Number(step.dataset.step) });
    }
    if (event.target.closest("[data-remove]")) {
      ClientUI.confirm({
        title: "Xóa khỏi giỏ hàng",
        body: `Bỏ lịch ${item.shortDate} của tour "${item.tour.name}" khỏi giỏ?`,
        okLabel: "Xóa",
        onOk: () => {
          items = items.filter((other) => other !== item);
          save();
          render();
        }
      });
    }
  });

  list.addEventListener("change", (event) => {
    const item = itemOf(event);
    if (event.target.matches("[data-check]")) {
      updateQuantity(item, { checked: event.target.checked });
    }
    if (event.target.matches("[data-location]")) {
      updateQuantity(item, { locationFrom: event.target.value });
    }
  });

  $("#check-all").addEventListener("change", (event) => {
    items.forEach((item) => {
      item.checked = event.target.checked;
    });
    save();
    render();
  });

  // checkout(): sang trang Đặt tour với các dòng đang chọn (trang đó đọc lại giỏ và server kiểm tra lại).
  $("#btn-checkout").addEventListener("click", () => {
    const guests = items.filter((item) => item.checked).reduce((sum, item) => sum + item.adult + item.children + item.baby, 0);
    if (guests > Quantity.MAX_GUESTS) {
      ClientUI.toast(`Mỗi đơn tối đa ${Quantity.MAX_GUESTS} khách. Bỏ chọn bớt lịch hoặc giảm số khách.`, "error");
      return;
    }
    window.location.href = "/checkout";
  });

  $("#cart-retry").addEventListener("click", load);
  load();
})();
