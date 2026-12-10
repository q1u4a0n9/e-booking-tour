// Test API: trang chủ render qua layout Pug và file tĩnh được phục vụ từ public/.
jest.mock("../../config/database", () => ({
  isConnected: jest.fn().mockReturnValue(false)
}));

const request = require("supertest");
const app = require("../../app");

describe("Trang chủ và file tĩnh", () => {
  test("GET_TrangChu_TraHtml200CoHeaderFooter", async () => {
    // Act
    const res = await request(app).get("/");

    // Assert
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/html/);
    expect(res.text).toContain("Trang chủ - TravelxHunter");
    expect(res.text).toContain('class="footer"');
  });

  test("GET_FileCss_TraVe200", async () => {
    // Act
    const res = await request(app).get("/assets/css/client.css");

    // Assert
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/css/);
  });
});
