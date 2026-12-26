// Đọc .env, bật PostgreSQL, rồi chạy lệnh đưa vào với đủ biến môi trường.
// Dùng: node scripts/with-db.mjs <lệnh> [tham số...]
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));
const dung = (loi) => {
  console.error(loi);
  process.exit(1);
};

if (!existsSync(".env")) dung("Thiếu file .env. Chạy: cp .env.example .env");
process.loadEnvFile(".env");
const { POSTGRES_PORT, POSTGRES_PASSWORD } = process.env;
process.env.ConnectionStrings__Default = `Host=127.0.0.1;Port=${POSTGRES_PORT};Database=bvl;Username=postgres;Password=${POSTGRES_PASSWORD}`;

const may = ["docker", "podman"].find((c) => spawnSync(c, ["info"], { stdio: "ignore" }).status === 0);
if (!may) dung("Cần Docker hoặc Podman đang chạy");
if (spawnSync(may, ["compose", "up", "-d", "--wait"], { stdio: "inherit" }).status !== 0)
  dung("Không bật được PostgreSQL, xem lỗi ở trên");

const [lenh, ...thamSo] = process.argv.slice(2);
const con = spawn(lenh, thamSo, { stdio: "inherit" });
// Ctrl+C tới cả nhóm tiến trình, nên chỉ cần chờ lệnh con dừng xong
process.on("SIGINT", () => {});
process.on("SIGTERM", () => con.kill("SIGTERM"));
con.on("error", (e) => dung(`Không chạy được ${lenh}: ${e.message}`));
con.on("exit", (ma) => process.exit(ma ?? 1));
