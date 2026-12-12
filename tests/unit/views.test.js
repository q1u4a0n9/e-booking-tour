// Kiểm tra các view Pug biên dịch và hiển thị đúng khung, để lỗi cú pháp Pug bị CI bắt
// trước khi lên server (không cần chạy Express, không cần MongoDB).
const path = require("path");
const pug = require("pug");
const websiteDefault = require("../../config/website");
const { visibleMenu } = require("../../helpers/admin-menu.helper");
const fmt = require("../../helpers/format.helper");

const viewsDir = path.join(__dirname, "../../views");
const render = (view, locals = {}) => {
  return pug.renderFile(path.join(viewsDir, view), { settingWebsiteInfo: websiteDefault, fmt, ...locals });
};

describe("Layout trang khách", () => {
  test("home_RenderVoiThongTinWebsite_CoHeaderFooterVaTieuDe", () => {
    // Act
    const html = render("client/pages/home.pug", { pageTitle: "Trang chủ", activeMenu: "home" });

    // Assert
    expect(html).toContain("<title>Trang chủ - TravelxHunter</title>");
    expect(html).toContain('class="top-header"');
    expect(html).toContain("1900 1234");
    expect(html).toContain('<a class="active" href="/">Trang chủ</a>');
    expect(html).toContain('id="lien-he"');
    expect(html).toContain("/assets/css/client.css");
  });

  test("header_CoCayDanhMuc_HienDanhMucConTrongMenu", () => {
    // Arrange: cây danh mục giống dữ liệu GĐ3 sẽ truyền vào
    const categoryTree = [
      { name: "Tour trong nước", slug: "tour-trong-nuoc", children: [{ name: "Miền Bắc", slug: "mien-bac" }] }
    ];

    // Act
    const html = render("client/pages/home.pug", { categoryTree });

    // Assert
    expect(html).toContain('href="/category/tour-trong-nuoc"');
    expect(html).toContain('href="/category/mien-bac"');
  });

  test("footer_CoCayDanhMuc_LienKetToiDanhMucGoc", () => {
    // Arrange
    const categoryTree = [{ name: "Tour trong nước", slug: "tour-trong-nuoc", children: [] }];

    // Act
    const html = render("client/pages/coming-soon.pug", { pageTitle: "Đặt tour", categoryTree });

    // Assert: chỉ link tới danh mục có thật, không viết cứng
    const footer = html.slice(html.indexOf('class="footer"'));
    expect(footer).toContain('href="/category/tour-trong-nuoc"');
    expect(footer).not.toContain("/category/tour-nuoc-ngoai");
  });

  describe("home: thẻ tour (mixin product-item)", () => {
    const card = {
      name: "Sa Pa <b>4N3Đ</b>", slug: "sa-pa-sp001", avatar: "", time: "4 ngày 3 đêm",
      price: 3500000, oldPrice: 3900000, discount: 10, saving: 400000, stock: 16,
      dates: [new Date("2026-12-21T17:00:00Z"), new Date("2026-12-28T17:00:00Z")], moreDates: 2
    };

    test("home_CoTour_HienGiaTuNgayDiSoChoVaLinkChiTiet", () => {
      // Act
      const html = render("client/pages/home.pug", { sections: [{ name: "Tour trong nước", slug: "tour-trong-nuoc", tours: [card] }] });

      // Assert
      expect(html).toContain('href="/tour/detail/sa-pa-sp001"');
      expect(html).toContain("3.500.000");
      expect(html).toContain("3.900.000");
      expect(html).toContain("Giảm -10%");
      expect(html).toContain("<b>22/12, 29/12</b>"); // giờ Việt Nam
      expect(html).toContain("+2 ngày");
      expect(html).toContain("Sa Pa &lt;b&gt;4N3Đ&lt;/b&gt;"); // tên tour được escape
      expect(html).not.toContain("Danh sách tour đang được cập nhật");
    });

    test("home_TourChuaCoLich_GhiChuaCoLichKhongGhiGia0", () => {
      // Arrange
      const empty = { ...card, price: null, oldPrice: null, discount: 0, stock: 0, dates: [], moreDates: 0 };

      // Act
      const html = render("client/pages/home.pug", { sections: [{ name: "A", slug: "a", tours: [empty] }] });

      // Assert
      expect(html).toContain("Chưa có lịch");
      expect(html).toContain("đang cập nhật");
      expect(html).not.toContain("Giảm -");
    });

    test("home_KhongCoUuDai_AnKhoiUuDaiGioChot", () => {
      // Act
      const html = render("client/pages/home.pug", { sections: [], deals: [] });

      // Assert
      expect(html).not.toContain("deal-clock");
      expect(html).toContain("Danh sách tour đang được cập nhật");
    });
  });

  describe("Thư viện giao diện như code mẫu (PR 6)", () => {
    const card = { name: "Sa Pa", slug: "sa-pa-sp001", avatar: "", time: "", price: 1, oldPrice: 2, discount: 50, saving: 1, stock: 1, dates: [], moreDates: 0 };

    test("layout_ThuVienTuCdn_GhimPhienBanVaCoIntegrity", () => {
      // Act
      const html = render("client/pages/coming-soon.pug", { pageTitle: "Đặt tour" });
      const tags = html.match(/<(script|link)[^>]+(src|href)="https:\/\/cdn[^"]+"[^>]*>/g);

      // Assert: AOS, Swiper, Viewer.js, JustValidate; mọi file JS/CSS trên CDN (trừ Font Awesome có sẵn từ GĐ1) đều có integrity
      ["aos@2.3.4", "swiper@11.2.10", "viewerjs/1.11.7", "just-validate@4.3.0"].forEach((lib) => expect(html).toContain(lib));
      tags.filter((tag) => !tag.includes("font-awesome")).forEach((tag) => {
        expect(tag).toMatch(/integrity="sha(256|512)-/);
        expect(tag).toContain('crossorigin="anonymous"');
      });
    });

    test("home_UuDaiVaBanner_DungSwiperVaAos", () => {
      // Act
      const html = render("client/pages/home.pug", { deals: [card], dealMax: 1, dealEndsAt: new Date(), sections: [] });

      // Assert
      expect(html).toContain('class="swiper swiper-section-2"');
      expect(html).toContain('class="swiper swiper-section-3"');
      expect(html).toContain("/assets/images/banner-1.png");
      expect(html).toContain('data-aos="fade-up"');
    });
  });

  test("error_ThongBaoCoTheHtml_PugTuEscape", () => {
    // Act
    const html = render("client/pages/error.pug", { status: 404, message: "<b>x</b>" });

    // Assert
    expect(html).toContain("Không tìm thấy trang");
    expect(html).toContain("&lt;b&gt;x&lt;/b&gt;");
  });

  test("breadcrumb_MixinVoiDanhSach_HienTieuDeVaDuongDan", () => {
    // Arrange: trang thử dùng mixin trong thư mục mixins
    const source = [
      "include /client/mixins/breadcrumb.pug",
      "+box-breadcrumb(\"Giỏ hàng\", [{ title: \"Trang chủ\", link: \"/\" }, { title: \"Giỏ hàng\" }])"
    ].join("\n");

    // Act
    const html = pug.render(source, { basedir: viewsDir, filename: path.join(viewsDir, "test.pug") });

    // Assert
    expect(html).toContain('<h1 class="inner-title">Giỏ hàng</h1>');
    expect(html).toContain('<a href="/">Trang chủ</a>');
  });
});

describe("Layout trang quản trị", () => {
  // Trang thử kế thừa layout quản trị, dùng các mixin danh sách.
  const source = [
    "extends /admin/layouts/default.pug",
    "include /admin/mixins/list.pug",
    "block main",
    "  +page-head(\"Danh mục\", [{ href: \"/admin/category/create\", text: \"Tạo mới\" }])",
    "  +toolbar(\"Tìm tên danh mục\", \"sa pa\")",
    "  +pager({ page: 2, totalPage: 3, total: 25, from: 11, to: 20 }, \"status=active\")"
  ].join("\n");

  const renderAdmin = (locals) => pug.render(source, {
    basedir: viewsDir,
    filename: path.join(viewsDir, "admin/pages/test.pug"),
    settingWebsiteInfo: websiteDefault,
    ...locals
  });

  test("adminLayout_NhanVienBanHang_SiderChiCoMucDuocPhep", () => {
    // Arrange
    const permissions = ["departure-view", "order-view", "order-create", "order-confirm", "order-cancel"];

    // Act
    const html = renderAdmin({
      pageTitle: "Đơn hàng",
      activeMenu: "order",
      account: { fullName: "Trần Bán Hàng" },
      role: { name: "Bán hàng" },
      adminMenu: visibleMenu(permissions),
      menuCounts: { order: 3 }
    });

    // Assert
    expect(html).toContain("<title>Đơn hàng - Quản trị TravelxHunter</title>");
    expect(html).toContain("Trần Bán Hàng");
    expect(html).toContain('<a class="active" href="/admin/order/list">');
    expect(html).toContain('<span class="inner-count">3</span>');
    expect(html).not.toContain("/admin/category/list");
    expect(html).not.toContain("/admin/refund/list");
  });

  test("adminMixins_PageHeadToolbarPager_HienDungNoiDung", () => {
    // Act
    const html = renderAdmin({ adminMenu: visibleMenu([]) });

    // Assert
    expect(html).toContain('<h1 class="box-title">Danh mục</h1>');
    expect(html).toContain('value="sa pa"');
    expect(html).toContain("Hiển thị 11 – 20 của 25");
    expect(html).toContain('<a class="active" href="?status=active&amp;page=2">2</a>');
  });
});
