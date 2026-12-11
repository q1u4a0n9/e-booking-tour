// Unit test cho helpers/html.helper.js: làm sạch HTML của TinyMCE trước khi lưu (chống XSS lưu trữ).
const { cleanHtml } = require("../../helpers/html.helper");

describe("cleanHtml", () => {
  test("cleanHtml_TheScript_BiBoCaNoiDung", () => {
    // Act + Assert
    expect(cleanHtml("<p>Sa Pa</p><script>alert(1)</script>")).toBe("<p>Sa Pa</p>");
  });

  test("cleanHtml_ThuocTinhSuKien_BiBo", () => {
    // Act
    const html = cleanHtml('<img src="https://res.cloudinary.com/a.jpg" onerror="alert(1)" alt="x"><b onclick="x()">đậm</b>');

    // Assert
    expect(html).toBe('<img src="https://res.cloudinary.com/a.jpg" alt="x"><b>đậm</b>');
  });

  test("cleanHtml_LienKetJavascript_BiBoGiaTri", () => {
    // Act + Assert
    expect(cleanHtml('<a href="javascript:alert(1)">bấm</a>')).toBe("<a href>bấm</a>");
  });

  test("cleanHtml_AnhKhongPhaiHttps_BiBoDuongDan", () => {
    // Act + Assert
    expect(cleanHtml('<img src="http://web-la.vn/a.jpg">')).toBe("<img src>");
  });

  test("cleanHtml_IframeKhongCoTrongDanhSach_BiBo", () => {
    // Act + Assert
    expect(cleanHtml('<iframe src="https://x.vn"></iframe><p>Hạ Long</p>')).toBe("<p>Hạ Long</p>");
  });

  test("cleanHtml_DinhDangCuaTinyMce_DuocGiu", () => {
    // Arrange
    const input = "<h2>Ngày 1</h2><p><strong>Hà Nội</strong> – <em>Sa Pa</em></p><ul><li>Bản Cát Cát</li></ul>";

    // Act + Assert
    expect(cleanHtml(input)).toBe(input);
  });

  test("cleanHtml_CssLa_BiBoChiGiuCanLe", () => {
    // Act + Assert
    expect(cleanHtml('<p style="text-align:left;position:fixed">x</p>')).toBe('<p style="text-align:left;">x</p>');
  });

  test("cleanHtml_KhongCoNoiDung_TraChuoiRong", () => {
    // Act + Assert
    expect(cleanHtml(undefined)).toBe("");
  });
});
