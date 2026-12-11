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

describe("renderEmail otp (UC12)", () => {
  test("renderEmail_Otp_CoTenMaVaThoiHan", () => {
    // Act
    const html = renderEmail("otp", { fullName: "Phạm Thị Hương", otp: "012345", minutes: 5 });

    // Assert
    expect(html).toContain("Xin chào Phạm Thị Hương");
    expect(html).toContain(">012345<");
    expect(html).toContain("hết hạn sau 5 phút");
    expect(html).toContain("chỉ dùng được một lần");
  });

  test("renderEmail_OtpTenCoMaHtml_TuEscape", () => {
    // Act
    const html = renderEmail("otp", { fullName: "<img src=x onerror=alert(1)>", otp: "123456", minutes: 5 });

    // Assert
    expect(html).not.toContain("<img");
  });
});

describe("renderEmail với Thông tin website đã sửa (UC26 bước 4)", () => {
  test("renderEmail_CoWebsite_ThuGhiTenVaHotlineMoi", () => {
    // Act
    const html = renderEmail("otp", {
      fullName: "Phạm Thị Hương", otp: "123456", minutes: 5,
      website: { websiteName: "Du lịch Mới", phone: "1900 9999", email: "moi@x.test" }
    });

    // Assert
    expect(html).toContain("Du lịch Mới");
    expect(html).toContain("1900 9999");
    expect(html).not.toContain("TravelxHunter");
  });
});
