// Kiểm tra các view Pug biên dịch và hiển thị đúng khung, để lỗi cú pháp Pug bị CI bắt
// trước khi lên server (không cần chạy Express, không cần MongoDB).
const path = require("path");
const pug = require("pug");
const websiteDefault = require("../../config/website");
const { visibleMenu } = require("../../helpers/admin-menu.helper");

const viewsDir = path.join(__dirname, "../../views");
const render = (view, locals = {}) => {
  return pug.renderFile(path.join(viewsDir, view), { settingWebsiteInfo: websiteDefault, ...locals });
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
