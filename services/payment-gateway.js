// PaymentGateway (CLS-04, interface): PaymentService làm việc với mọi cổng thanh toán qua cùng một bộ hàm, nên thêm
// cổng mới chỉ cần viết một module mới, không sửa luồng ghi nhận tiền. JavaScript không có từ khóa interface: mỗi cổng
// là một module export đủ các hàm sau.
//   isConfigured(): Boolean               – đủ biến môi trường chưa
//   createUrl(order, amount, options): Promise<String>
//                                          – tạo yêu cầu thanh toán có chữ ký, trả URL trang thanh toán của cổng
//   verify(data): Boolean                  – chữ ký của kết quả cổng gửi về có đúng không
//   parseResult(data): { gateway, orderCode, transactionCode, amount, success, paidAt, message }
//                                          – đổi kết quả của cổng về dạng chung (gọi sau khi verify)
//   verifyReturn(query), parseReturn(query) – như trên cho dữ liệu cổng gắn vào URL khi chuyển trình duyệt khách về
//                                          (VNPay giống IPN; ZaloPay khác callback)
// Hiện thực: VNPayGateway (services/vnpay.gateway.js), ZaloPayGateway (services/zalopay.gateway.js).
const GATEWAYS = {
  vnpay: require("./vnpay.gateway"),
  zalopay: require("./zalopay.gateway")
};

// Module của cổng theo tên ("vnpay"), không có thì null.
module.exports.gatewayOf = (name) => (Object.hasOwn(GATEWAYS, name) ? GATEWAYS[name] : null);
