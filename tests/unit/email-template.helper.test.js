// Unit test dựng nội dung email từ Pug (views/emails).
const { renderEmail } = require("../../helpers/email-template.helper");

describe("renderEmail", () => {
  test("renderEmail_ThuThu_CoTenWebsiteVaThoiGianGui", () => {
    // Act
    const html = renderEmail("test", { sentAt: "10/12/2026 20:00" });

    // Assert
    expect(html).toContain("TravelxHunter");
    expect(html).toContain("Gửi lúc: 10/12/2026 20:00");
    expect(html).toContain("vui lòng không trả lời thư này");
  });

  test("renderEmail_DuLieuCoMaHtml_TuEscape", () => {
    // Act
    const html = renderEmail("test", { sentAt: "<script>alert(1)</script>" });

    // Assert
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  test.each([["../layouts/blank"], ["Test"], ["otp.pug"]])("renderEmail_TenMauLa_NemLoi (%p)", (name) => {
    // Act + Assert
    expect(() => renderEmail(name)).toThrow("Tên mẫu email không hợp lệ");
  });
});
