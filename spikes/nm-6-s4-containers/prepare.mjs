// Ghép migration với hàm sell của NM-3 thành build/init.sql, giống S1.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
const tables = read("../../src/BepVaLy.Api/Data/Migrations/0001_schema.sql");
const sell = read("../nm-3-du-lieu/tinh-huong.sql").split("-- Mọi thứ từ đây chạy bằng tài khoản của ứng dụng")[0];
mkdirSync(new URL("build/", import.meta.url), { recursive: true });
writeFileSync(new URL("build/init.sql", import.meta.url), `${tables}\n${sell}`);
