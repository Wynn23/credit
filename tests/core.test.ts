import test from "node:test";
import assert from "node:assert/strict";
import {
  loginSchema,
  registerSchema,
  transactionSchema,
  categorySchema,
} from "../src/lib/validators";
import { formatIDR, formatShortDate, getMonthLabel } from "../src/lib/format";
import { signSessionToken, verifySessionToken } from "../src/lib/session-token";

test("validators accept valid register and transaction payloads", () => {
  const reg = registerSchema.safeParse({
    name: "Raka Pratama",
    email: "RAKA@Example.com",
    password: "Password123",
  });
  assert.equal(reg.success, true);
  if (reg.success) {
    assert.equal(reg.data.email, "raka@example.com");
  }

  const tx = transactionSchema.safeParse({
    title: "Makan siang",
    amount: 45000,
    type: "EXPENSE",
    categoryId: "cat_123",
    date: "2026-12-02",
    notes: "Warteg dekat kantor",
  });
  assert.equal(tx.success, true);

  const badTx = transactionSchema.safeParse({
    title: "",
    amount: -100,
    type: "EXPENSE",
    categoryId: "cat_123",
    date: "02-12-2026",
  });
  assert.equal(badTx.success, false);

  const login = loginSchema.safeParse({ email: "invalid", password: "" });
  assert.equal(login.success, false);

  const cat = categorySchema.safeParse({
    name: "Donasi",
    type: "EXPENSE",
    color: "#0D7A5F",
    icon: "tag",
  });
  assert.equal(cat.success, true);
});

test("JWT session token signs and verifies userId payload", async () => {
  const token = await signSessionToken("user_abc_123");
  const payload = await verifySessionToken(token);
  assert.ok(payload);
  assert.equal(payload.userId, "user_abc_123");

  const tampered = await verifySessionToken(`${token}tampered`);
  assert.equal(tampered, null);

  const empty = await verifySessionToken(undefined);
  assert.equal(empty, null);
});

test("IDR and date formatting produce Indonesian output", () => {
  const formatted = formatIDR(1250000);
  assert.match(formatted, /Rp\s?1\.250\.000/);

  assert.equal(getMonthLabel("all"), "Semua Periode");
  assert.match(formatShortDate("2026-12-02"), /2 Des 2026/);
});
