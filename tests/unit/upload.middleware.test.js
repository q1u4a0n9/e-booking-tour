// Test middleware nhận ảnh (multer dùng chung): giới hạn loại file, dung lượng, đọc ô "payload".
// Dựng một app Express nhỏ chỉ có route thử, gọi bằng Supertest.
const express = require("express");
const request = require("supertest");
const { uploadSingle, uploadFields } = require("../../middlewares/upload.middleware");
const { errorHandler } = require("../../middlewares/error.middleware");

const app = express();
app.use(express.json());
app.post("/mot-anh", uploadSingle("avatar"), (req, res) => {
  res.json({ body: req.body, file: req.file ? { name: req.file.originalname, size: req.file.size } : null });
});
app.post("/nhieu-anh", uploadFields([{ name: "avatar", maxCount: 1 }, { name: "images", maxCount: 2 }]), (req, res) => {
  res.json({ images: (req.files.images || []).length });
});
app.use(errorHandler);

const PNG = Buffer.from("89504e470d0a1a0a", "hex");

describe("uploadSingle", () => {
  test("upload_AnhPngKemPayload_CoFileVaBodyLaObject", async () => {
    // Act
    const res = await request(app).post("/mot-anh")
      .field("payload", JSON.stringify({ fullName: "Lê Thu Hà", locations: ["a", "b"] }))
      .attach("avatar", PNG, { filename: "a.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.body).toEqual({ fullName: "Lê Thu Hà", locations: ["a", "b"] });
    expect(res.body.file).toEqual({ name: "a.png", size: PNG.length });
  });

  test.each([["text/html", "x.html"], ["image/svg+xml", "x.svg"], ["application/pdf", "x.pdf"]])(
    "upload_FileLoai %s_Bao400ChiNhanAnh", async (contentType, filename) => {
      // Act
      const res = await request(app).post("/mot-anh").attach("avatar", Buffer.from("<b>x</b>"), { filename, contentType });

      // Assert
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ code: "error", message: "Chỉ nhận file ảnh JPG, PNG, WEBP hoặc GIF." });
    }
  );

  test("upload_AnhLonHon5MB_Bao400", async () => {
    // Arrange
    const big = Buffer.alloc(5 * 1024 * 1024 + 1);

    // Act
    const res = await request(app).post("/mot-anh").attach("avatar", big, { filename: "lon.jpg", contentType: "image/jpeg" });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Ảnh quá lớn, mỗi ảnh tối đa 5 MB.");
  });

  test.each([["{khong-phai-json"], ["[1,2]"], ["null"]])("upload_PayloadSai %s_Bao400", async (payload) => {
    // Act
    const res = await request(app).post("/mot-anh").field("payload", payload);

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Dữ liệu gửi lên không đúng định dạng.");
  });

  test("upload_RequestJsonKhongCoFile_GiuNguyenBody", async () => {
    // Act
    const res = await request(app).post("/mot-anh").send({ fullName: "A" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ body: { fullName: "A" }, file: null });
  });
});

describe("uploadFields", () => {
  test("upload_QuaSoAnhChoPhep_Bao400", async () => {
    // Act
    const res = await request(app).post("/nhieu-anh")
      .attach("images", PNG, { filename: "1.png", contentType: "image/png" })
      .attach("images", PNG, { filename: "2.png", contentType: "image/png" })
      .attach("images", PNG, { filename: "3.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(400);
    expect(res.body.message).toBe("Gửi quá số ảnh cho phép hoặc sai ô ảnh.");
  });

  test("upload_HaiAnhAlbum_CoHaiFile", async () => {
    // Act
    const res = await request(app).post("/nhieu-anh")
      .attach("images", PNG, { filename: "1.png", contentType: "image/png" })
      .attach("images", PNG, { filename: "2.png", contentType: "image/png" });

    // Assert
    expect(res.status).toBe(200);
    expect(res.body.images).toBe(2);
  });
});
