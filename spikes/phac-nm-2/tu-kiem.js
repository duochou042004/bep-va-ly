// Tự kiểm luồng bấm của bản phác. Lệnh chạy ở docs/man-hinh.md
(async () => {
  const out = [], ok = (name, pass) => out.push(`${pass ? "ĐẠT" : "HỎNG"} ${name}`), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const tap = async (scr, text) => {
    await wait(600); // qua khoảng khóa chống chạm đúp
    const b = [...document.querySelectorAll(`#${scr} button`)].find((x) => x.textContent.includes(text));
    if (!b) return out.push(`HỎNG không thấy nút "${text}"`);
    b.click(); return b;
  };
  const text = (scr) => $("#" + scr).textContent, last = () => S.orders.at(-1), start = () => { reset(); view = "pos"; render(); };

  start();
  for (const t of ["Cà phê sữa đá", "Ít", "Bạc xỉu", "Thu tiền"]) await tap("pos", t);
  await tap("pos", "Đủ tiền"); document.querySelector("#pos .item").click();
  ok("đơn điển hình 5 chạm, 61.000 đ, số A08", S.lastTaps === 5 && last().total === 61000 && last().no === "A08");
  ok("BH-7a chạm đúp không sinh đơn hay thêm món", S.orders.length === 6 && S.cart.length === 0);
  ok("KD-1, GS-1 đơn mới lên KDS và TV", text("kds").includes("A08") && text("tv").includes("A08") && text("kds").includes("Ít đường"));
  [...document.querySelectorAll("#kds .card")].find((c) => c.textContent.includes("A08")).querySelector(".main").click(); await wait(500);
  ok("KD-3 xong đơn thì Mời lấy", document.querySelector("#tv .go").textContent.includes("A08"));
  await tap("kds", "Hoàn tác A08"); ok("KD-3 hoàn tác", last().status === "making");

  await tap("pos", "Đơn hôm nay"); await tap("pos", "A08"); await tap("pos", "Hủy đơn và hoàn");
  ok("HT-1b thiếu lý do thì không hoàn", last().money === "paid" && text("pos").includes("lý do trước"));
  await tap("pos", "Khách đổi ý"); await tap("pos", "Hủy đơn và hoàn");
  ok("HT-1a hủy kèm hoàn, biến khỏi KDS và TV", last().status === "cancelled" && last().money === "refunded" && !text("kds").includes("A08") && !text("tv").includes("A08"));
  await tap("pos", "Quay lại"); await tap("pos", "A03"); await tap("pos", "Món bị lỗi"); await tap("pos", "Hoàn tiền");
  ok("HT-2a đơn hoàn tất vẫn hoàn tất", S.current.status === "done" && S.current.money === "refunded");

  start(); await tap("pos", "Bạc xỉu"); await tap("pos", "Cà phê đen"); await tap("pos", "Báo hết món"); await tap("pos", "Bạc xỉu"); await tap("pos", "Xong");
  ok("BH-8a chặn thu tiền, nêu tên món", document.querySelector("#pos .pay").disabled && document.querySelector("#pos .pay").textContent.includes("Bạc xỉu"));
  await tap("pos", "−"); ok("BH-8b bỏ món thì thu được", !document.querySelector("#pos .pay").disabled);
  await tap("pos", "Hoàn tác"); ok("xóa món hoàn tác được", S.cart.length === 2);

  start(); await tap("pos", "Bạc xỉu"); await tap("pos", "Giảm giá"); await tap("pos", "20.000"); await tap("pos", "−"); await tap("pos", "Bạc xỉu");
  ok("bỏ hết món thì giảm giá không sót sang đơn sau", total() === 32000);
  await tap("pos", "Cà phê đen"); await tap("pos", "−"); await tap("pos", "Hoàn tác"); ok("hoàn tác thì chọn lại đúng dòng vừa trả", S.cart[S.sel].name === "Bạc xỉu");
  await tap("pos", "Báo hết món"); ACT.net(); render(); ok("OF-4c mất mạng thì thoát chế độ báo hết", S.view === "menu");

  start(); await tap("pos", "Đá xay"); await tap("pos", "Sinh tố");
  ok("BH-1 thiếu tùy chọn bắt buộc thì chặn", document.querySelector("#pos .pay").disabled);
  await tap("pos", "Xoài"); ok("BH-1 chọn đủ thì thu được", !document.querySelector("#pos .pay").disabled);

  start(); await tap("pos", "Bạc xỉu"); ACT.drop(); render(); await tap("pos", "Thu tiền"); await tap("pos", "100.000");
  ok("OF-1d đang chờ phản hồi", S.sending && S.orders.length === 5); await tap("pos", "VietQR"); await wait(3200);
  ok("đổi cách trả khi đang gửi không làm sai khoản tiền", last().method === "cash");
  ok("OF-1d quá 3 giây thì bán offline, thối đúng", last().pending && S.result.change === 68000 && !S.online && !text("kds").includes("A08"));
  await tap("pos", "Bạc xỉu"); await tap("pos", "Thu tiền"); ok("OF-4 VietQR bị khóa", [...document.querySelectorAll("#pos button")].find((b) => b.textContent.includes("VietQR")).disabled);
  await tap("pos", "Đủ tiền"); await tap("pos", "Đóng ca"); ok("CA-3a chặn đóng ca, hiện số đơn", text("pos").includes("còn 2 đơn chưa đồng bộ") && document.querySelector("#pos .panel .main").disabled);
  ACT.net(); render(); ok("OF-2 đồng bộ xong vào Hoàn tất, không lên KDS", pending() === 0 && last().status === "done" && !text("kds").includes("A09"));

  start(); await tap("pos", "Bạc xỉu"); await tap("pos", "Thu tiền"); await tap("pos", "VietQR"); ACT.net(); render(); ACT.qrok(); render();
  ok("OF-4a mất mạng khi đang hiện QR thì khóa xác nhận, giữ giỏ", S.orders.length === 5 && S.cart.length === 1 && text("pos").includes("giữ đơn này"));

  start(); await tap("pos", "Đóng ca"); const want = cash().expected; S.typed = String(want - 9000); render(); ACT.closeshift(); render();
  ok("CA-2b lệch mà thiếu ghi chú thì không đóng", S.shift.open && text("pos").includes("Thiếu 9.000"));
  S.note = "Thối nhầm"; ACT.closeshift(); render(); ok("CA-2b có ghi chú thì đóng, chưa mở ca thì chưa bán", !S.shift.open && text("pos").includes("Mở ca") && !document.querySelector("#pos .item"));

  start(); view = "all"; render(); const small = [...document.querySelectorAll("#pos button")].filter((b) => b.offsetWidth < 64 || b.offsetHeight < 64); await tap("pos", "Bạc xỉu");
  small.push(...[...document.querySelectorAll("#pos button,#kds button")].filter((b) => b.offsetWidth && (b.offsetWidth < 64 || b.offsetHeight < 64)));
  ok("ô chạm từ 64px", small.length === 0);
  const px = (q) => parseFloat(getComputedStyle($(q)).fontSize);
  ok("cỡ chữ: món KDS 28px, số KDS 48px, số TV 160px trở lên", px("#kds .kit") >= 28 && px("#kds .card header b") >= 48 && px("#tv .nums") >= 160);
  start(); view = "all"; ["Trà vải", "Trà đào", "Cà phê muối", "Latte"].forEach((n, i) => S.orders.push(makeOrder(20 + i, [lineOf(n)], 0)));
  const long = lineOf("Trà ô long sen vàng hạt sen tươi kem phô mai muối biển đặc biệt"); S.cart = [long]; S.soldOut.add(long.name); render();
  const cut = [...document.querySelectorAll("#pos button,#kds .card,#kds .kit,#tv section")].filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
  ok("tên 60 ký tự và ghi chú 200 ký tự không bị cắt", cut.length === 0);
  document.body.append(Object.assign(document.createElement("pre"), { id: "kq", textContent: out.join("\n") + `\nTỔNG: ${out.filter((x) => x.startsWith("ĐẠT")).length} đạt, ${out.filter((x) => x.startsWith("HỎNG")).length} hỏng` }));
})();
