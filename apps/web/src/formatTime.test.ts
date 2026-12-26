import assert from "node:assert/strict";
import { test } from "node:test";
import { formatTime } from "./formatTime.ts";

test("giờ UTC đổi sang giờ của quán, qua cả nửa đêm", () => {
  assert.equal(formatTime("2026-12-27T17:05:09.123456+00:00", "Asia/Ho_Chi_Minh"), "00:05:09");
});
