// Kiểm tra thiết kế NM-3: chạy SQL trong docs/du-lieu-api.md trên PostgreSQL thật, thử trường hợp khó,
// gửi trùng đồng thời, và soát bảng đối chiếu yêu cầu. Dùng: node spikes/nm-3-du-lieu/kiem-tra.mjs
import { readFileSync } from "node:fs";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const goc = new URL("../../", import.meta.url);
const doc = (f) => readFileSync(new URL(f, goc), "utf8").normalize("NFC");
const loi = [];
const thu = (ten, ok) => (ok ? console.log(`đạt: ${ten}`) : loi.push(ten));

const duLieu = doc("docs/du-lieu-api.md");
const dacTa = doc("docs/dac-ta.md");
const kienTruc = doc("docs/kien-truc.md");
const sql = [...duLieu.matchAll(/^```sql\n([\s\S]*?)^```/gm)].map((m) => m[1]).join("\n");
const hang = (s) => s.split("\n").filter((l) => l.startsWith("|")).map((l) => l.split(/(?<!\\)\|/).slice(1, -1).map((c) => c.trim()));

const may = ["docker", "podman"].find((c) => spawnSync(c, ["info"], { stdio: "ignore" }).status === 0);
if (!may) throw new Error("Cần Docker hoặc Podman đang chạy");
const ten = `bvl-nm3-${process.pid}`;
const psql = ["exec", "-i", ten, "psql", "-U", "postgres", "-qAtX", "-v", "ON_ERROR_STOP=1"];
const chay = (input) => execFileSync(may, psql, { input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();

try {
  execFileSync(may, ["run", "-d", "--rm", "--name", ten, "--tmpfs", "/var/lib/postgresql",
    "-e", "POSTGRES_HOST_AUTH_METHOD=trust", "docker.io/library/postgres:18.7-trixie"], { stdio: "ignore" });
  // Chờ qua TCP, vì lúc khởi tạo PostgreSQL chỉ nghe socket nội bộ
  for (let i = 0; spawnSync(may, ["exec", ten, "pg_isready", "-h", "127.0.0.1"], { stdio: "ignore" }).status !== 0; i++) {
    if (i > 60) throw new Error("PostgreSQL không khởi động được");
    await new Promise((r) => setTimeout(r, 500));
  }

  chay(sql);
  console.log("đạt: SQL trong tài liệu chạy được trên " + chay("show server_version"));

  const kq = spawnSync(may, psql, { input: readFileSync(new URL("tinh-huong.sql", import.meta.url)), encoding: "utf8" });
  const dong = kq.stderr.split("\n").filter((l) => /đạt:|HỎNG|ERROR/.test(l)).map((l) => l.replace(/^NOTICE:\s+/, ""));
  console.log(dong.join("\n"));
  if (kq.status !== 0) loi.push("tinh-huong.sql dừng giữa chừng");

  const songSong = async (lenh, n = 10) => {
    const ra = await Promise.all(Array.from({ length: n }, () => new Promise((xong) => {
      const p = spawn(may, psql);
      let s = "";
      p.stdout.on("data", (d) => (s += d));
      p.stderr.on("data", (d) => (s += d));
      p.on("close", () => xong(s.trim()));
      p.stdin.end(lenh);
    })));
    return ra.sort().join(" ");
  };
  // Giữ transaction 0,3 giây để các kết nối thật sự chen nhau
  const tao = await songSong("begin; select sell(u(500), 'A50', 29000, 'cash', u(72)); select pg_sleep(0.3); commit;");
  thu(`BH-7 gửi cùng đơn 10 lần đồng thời: 1 tạo mới, 9 trả đơn cũ (${tao})`,
    tao === ["CREATED", ...Array(9).fill("EXISTING")].join(" "));
  thu("BH-7 chỉ có 1 đơn, 1 khoản tiền",
    chay("select (select count(*) from orders where id = u(500)), (select count(*) from payments where order_id = u(500))") === "1|1");
  const hoan = await songSong("begin; select refund_order(u(500), 'cash', 'thử'); select pg_sleep(0.3); commit;", 5);
  thu(`HT-2b hoàn 5 lần đồng thời: 1 khoản hoàn (${hoan})`, hoan === "EXISTING EXISTING EXISTING EXISTING REFUNDED");

  // Bảng nghiệp vụ nào cũng có tenant_id, và mọi khóa ngoại tới bảng có tenant_id đều gồm cột đó
  thu("CH-1 mọi bảng có tenant_id, trừ tenants và data_protection_keys",
    chay(`select string_agg(relname, ',') from pg_class c where relnamespace = 'public'::regnamespace and relkind = 'r'
      and relname not in ('tenants', 'data_protection_keys')
      and not exists (select from pg_attribute where attrelid = c.oid and attname = 'tenant_id' and attnotnull)`) === "");
  thu("CH-1 mọi khóa ngoại đều gồm tenant_id",
    chay(`select string_agg(conname, ',') from pg_constraint k where contype = 'f' and connamespace = 'public'::regnamespace
      and not exists (select from pg_attribute where attrelid = k.conrelid and attnum = any (k.conkey) and attname = 'tenant_id')`) === "");

  // Bảng đối chiếu: đủ mã, và chỉ nhắc tới bảng, cột, endpoint có thật
  const doiChieu = duLieu.split("## Đối chiếu yêu cầu")[1].split("\n## ")[0];
  const cac = hang(doiChieu).filter((r) => /^[A-Z]{2}-\d+$/.test(r[0]));
  const maTa = [...new Set(hang(dacTa).map((r) => r[0]).filter((m) => /^[A-Z]{2}-\d+[a-z]?$/.test(m)))];
  const maChinh = maTa.filter((m) => /\d$/.test(m));
  thu(`Bảng đối chiếu có đúng ${maChinh.length} yêu cầu, mỗi mã một dòng`,
    cac.map((r) => r[0]).sort().join() === maChinh.sort().join());
  const maCon = maTa.filter((m) => /[a-z]$/.test(m));
  const thieu = maCon.filter((m) => !new RegExp(`${m}\\b`).test(cac.find((r) => m.startsWith(r[0]) && m.length === r[0].length + 1)?.[3] ?? ""));
  thu(`Đủ ${maCon.length} tiêu chí con${thieu.length ? ", thiếu " + thieu : ""}`, !thieu.length);

  const bang = chay("select string_agg(tablename, ' ') from pg_tables where schemaname = 'public'").split(" ");
  const cot = chay("select string_agg(distinct column_name, ' ') from information_schema.columns where table_schema = 'public'").split(" ");
  const chiMuc = chay("select string_agg(relname, ' ') from pg_class where relnamespace = 'public'::regnamespace").split(" ")
    .concat(chay("select string_agg(conname, ' ') from pg_constraint where connamespace = 'public'::regnamespace").split(" "));
  const bangLa = cac.flatMap((r) => [...r[1].matchAll(/`([^`]+)`/g)].map((m) => m[1])).filter((b) => !bang.includes(b));
  thu(`Cột "Bảng" chỉ có bảng thật${bangLa.length ? ", lạ: " + bangLa : ""}`, !bangLa.length);
  const muc = duLieu.split("## Endpoint")[1].split("\n## ")[0];
  const ep = hang(muc).map((r) => r[0].match(/^`((?:GET|POST|PUT) \/api[^`]+)`$/)?.[1]).filter(Boolean);
  const dung = new Set(cac.flatMap((r) => [...r[2].matchAll(/`([^`]+)`/g)].map((m) => m[1])));
  const epLa = [...dung].filter((e) => !ep.includes(e));
  thu(`Cột "API" chỉ có endpoint thật${epLa.length ? ", lạ: " + epLa : ""}`, !epLa.length);
  const epThua = ep.filter((e) => !dung.has(e));
  thu(`Mọi endpoint (${ep.length}) đều phục vụ một yêu cầu${epThua.length ? ", thừa: " + epThua : ""}`, !epThua.length);
  const bangThua = bang.filter((b) => !cac.some((r) => r[1].includes(`\`${b}\``)));
  thu(`Mọi bảng (${bang.length}) đều phục vụ một yêu cầu${bangThua.length ? ", thừa: " + bangThua : ""}`, !bangThua.length);

  // Tên dạng snake_case nhắc tới ở hai tài liệu phải có thật
  const giaTri = new Set([...sql.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]));
  const biet = new Set([...bang, ...cot, ...chiMuc, ...giaTri, "bvl_app", "bank_transactions", "pg_dump"]);
  const tenLa = [...(duLieu.replace(/```[\s\S]*?```/g, "") + kienTruc.replace(/```[\s\S]*?```/g, ""))
    .matchAll(/`([a-z]+(?:_[a-z]+)+)(?=[`.\s])/g)].map((m) => m[1]).filter((t) => !biet.has(t));
  thu(`Tên bảng, cột, ràng buộc nhắc trong tài liệu đều có thật${tenLa.length ? ", lạ: " + [...new Set(tenLa)] : ""}`, !tenLa.length);
  const soHuu = kienTruc.split("## Module")[1].split("\n## ")[0];
  const demChu = bang.filter((b) => hang(soHuu).filter((r) => r[1]?.includes(`\`${b}\``)).length !== 1);
  thu(`Mỗi bảng thuộc đúng một module${demChu.length ? ", sai: " + demChu : ""}`, !demChu.length);
  const ma = new Set([...duLieu.split("### Mã lỗi")[1].split("\n### ")[0].matchAll(/^\| \d+ \| `([A-Z_]+)`/gm)].map((m) => m[1]));
  const maLa = [...(duLieu + kienTruc + dacTa).matchAll(/`([A-Z]+(?:_[A-Z]+)+)`/g)].map((m) => m[1]).filter((m) => !ma.has(m));
  thu(`Mã lỗi nhắc tới đều có trong bảng mã lỗi${maLa.length ? ", lạ: " + [...new Set(maLa)] : ""}`, !maLa.length);
} finally {
  spawnSync(may, ["rm", "-f", ten], { stdio: "ignore" });
}

if (loi.length) {
  console.error(`\nHỎNG (${loi.length}):\n- ${loi.join("\n- ")}`);
  process.exit(1);
}
console.log("\nĐẠT: thiết kế NM-3");
