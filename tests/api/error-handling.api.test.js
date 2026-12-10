// Test API (kiểm thử tích hợp) bằng Supertest: gửi request HTTP thật vào app Express
// mà không mở cổng, không cần MongoDB. Kiểm tra cả chuỗi route → asyncHandler → errorHandler.
const express = require("express");
const request = require("supertest");
const app = require("../../app");
const { asyncHandler } = require("../../helpers/async-handler.helper");
const { notFound, errorHandler } = require("../../middlewares/error.middleware");

describe("Xử lý lỗi trên app thật (app.js)", () => {
  test("GET_DuongDanKhongTonTai_TraTrangHtml404", async () => {
    // Act
    const res = await request(app).get("/duong-dan-khong-ton-tai").set("Accept", "text/html");

    // Assert
    expect(res.status).toBe(404);
    expect(res.headers["content-type"]).toMatch(/html/);
    expect(res.text).toContain("Không tìm thấy trang");
  });

  test("POST_DuongDanKhongTonTai_TraJson404", async () => {
    // Act
    const res = await request(app).post("/duong-dan-khong-ton-tai").send({ a: 1 });

    // Assert
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ code: "error", message: "Không tìm thấy trang bạn yêu cầu." });
  });

  test("POST_BodyJsonSaiDinhDang_TraJson400", async () => {
    // Act: gửi chuỗi không phải JSON hợp lệ
    const res = await request(app)
      .post("/order/create")
      .set("Content-Type", "application/json")
      .send("{ fullName: ");

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.code).toBe("error");
    expect(res.body.message).toContain("JSON");
  });
});

describe("Route async ném lỗi không làm sập server", () => {
  // App nhỏ dựng riêng cho test, có một route cố ý lỗi giống lỗi Y1 của code mẫu
  // (đọc thuộc tính của bản ghi null sau khi truy vấn CSDL).
  const demo = express();
  demo.set("views", app.get("views"));
  demo.set("view engine", "pug");
  demo.locals.settingWebsiteInfo = app.locals.settingWebsiteInfo;
  demo.get("/loi", asyncHandler(async () => {
    const category = await Promise.resolve(null);
    return category.name;
  }));
  demo.get("/ok", (req, res) => res.send("vẫn chạy"));
  demo.use(notFound);
  demo.use(errorHandler);

  beforeEach(() => {
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("GET_RouteAsyncLoi_TraVe500VaRequestSauVanDuocPhucVu", async () => {
    // Act
    const failed = await request(demo).get("/loi").set("Accept", "text/html");
    const next = await request(demo).get("/ok");

    // Assert: request lỗi nhận trang 500, request kế tiếp vẫn chạy bình thường
    expect(failed.status).toBe(500);
    expect(failed.text).toContain("Hệ thống đang gặp lỗi");
    expect(next.status).toBe(200);
    expect(next.text).toBe("vẫn chạy");
  });
});
