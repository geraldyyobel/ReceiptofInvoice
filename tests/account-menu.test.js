import { test } from "node:test";
import assert from "node:assert/strict";
import bcrypt from "bcryptjs";
import { chromium } from "playwright";
process.env.APP_ORIGIN = "http://127.0.0.1:3184";
const { app } = await import("../server/app.js");
const { db, hash, random } = await import("../server/core.js");
const { hasAccountPassword } = await import("../server/password-state.js");
if (process.env.NODE_ENV !== "test") throw Error("Gunakan database uji terpisah");
test("menu akun desktop/mobile dan ganti password sendiri secara aman", async () => {
  const server = app.listen(3184, "127.0.0.1"); await new Promise(r => server.once("listening", r));
  const browser = await chromium.launch({ headless: true }), origin = process.env.APP_ORIGIN;
  const old = "PasswordLama!2026", next = "PasswordBaru!2026", email = "password-menu@bcupt.id";
  const limit = await db.setting.findUniqueOrThrow({ where: { key: "login_limit" } });
  let target;
  try {
    await db.setting.update({ where: { key: "login_limit" }, data: { value: 100 } });
    target = await db.admin.create({ data: { email, name: "User Penguji Password", role: "user", password: await bcrypt.hash(old, 4) } });
    const superBefore = await db.admin.findUniqueOrThrow({ where: { email: process.env.ADMIN_EMAIL } });
    const a = await browser.newContext(), b = await browser.newContext(), anonymous = await browser.newContext();
    async function login(context, password) {
      const token = (await (await context.request.get(origin + "/api/csrf")).json()).token;
      const headers = { "X-CSRF-Token": token };
      const response = await context.request.post(origin + "/api/auth/login", { headers, data: { email, password } });
      return { headers, response };
    }
    const { headers } = await login(a, old); await login(b, old);
    const endpoint = origin + "/api/auth/password", data = { currentPassword: old, newPassword: next, confirmPassword: next };
    const token = (await (await anonymous.request.get(origin + "/api/csrf")).json()).token;
    assert.equal((await anonymous.request.post(endpoint, { headers: { "X-CSRF-Token": token }, data })).status(), 401);
    assert.equal((await a.request.post(endpoint, { data })).status(), 403);
    for (const invalid of [{ ...data, newPassword: "short", confirmPassword: "short" }, { ...data, confirmPassword: "Beda" }, { ...data, newPassword: old, confirmPassword: old }, { ...data, newPassword: "A1" + "é".repeat(40), confirmPassword: "A1" + "é".repeat(40) }])
      assert.equal((await a.request.post(endpoint, { headers, data: invalid })).status(), 422);
    const page = await a.newPage(); await page.goto(origin + "/admin/internal/data-form");
    const trigger = page.getByRole("button", { name: "Menu akun", exact: true });
    await trigger.click(); await page.getByRole("menuitem", { name: "Ganti password" }).waitFor();
    await page.keyboard.press("Escape"); assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    assert.equal(await trigger.evaluate(el => document.activeElement === el), true);
    await trigger.click(); await page.getByRole("heading", { name: "Data Form", exact: true }).click();
    assert.equal(await trigger.getAttribute("aria-expanded"), "false");
    await page.setViewportSize({ width: 390, height: 844 }); await page.getByRole("button", { name: "Buka menu" }).click();
    await trigger.click(); await page.getByRole("menuitem", { name: "Ganti password" }).click();
    const dialog = page.getByRole("dialog", { name: "Ganti password" });
    assert.ok((await dialog.boundingBox()).width <= 390);
    await dialog.getByLabel("Password saat ini", { exact: true }).fill("SalahPassword!2026");
    await dialog.getByLabel("Password baru", { exact: true }).fill(next);
    await dialog.getByLabel("Konfirmasi password baru", { exact: true }).fill(next);
    await dialog.getByRole("button", { name: "Simpan password" }).click();
    await dialog.getByText("Password saat ini salah", { exact: true }).waitFor();
    await dialog.getByLabel("Password saat ini", { exact: true }).fill(old);
    await dialog.getByRole("button", { name: "Simpan password" }).click();
    await dialog.getByText("Password berhasil diubah. Sesi di perangkat lain telah diakhiri.", { exact: true }).waitFor();
    assert.equal((await (await a.request.get(origin + "/api/auth/me")).json()).admin.id, target.id);
    assert.equal((await (await b.request.get(origin + "/api/auth/me")).json()).admin, null);
    await dialog.getByRole("button", { name: "Selesai" }).click(); await dialog.waitFor({ state: "hidden" });
    assert.equal((await login(b, old)).response.status(), 401); assert.equal((await login(b, next)).response.status(), 200);
    const after = await db.admin.findUniqueOrThrow({ where: { id: target.id } });
    assert.notEqual(after.password, next); assert.ok(await bcrypt.compare(next, after.password));
    assert.equal((await db.admin.findUniqueOrThrow({ where: { id: superBefore.id } })).password, superBefore.password);
    const log = await db.activityLog.findFirstOrThrow({ where: { action: "admin.password_change", actor: email } });
    assert.ok(!JSON.stringify(log).includes(next)); assert.ok(!JSON.stringify(log).includes(after.password));

    // An authenticated OTP-only account can create its first password; the
    // server decides this from stored state, never from a client-supplied flag.
    const first = await db.admin.create({ data: { email: "first-password@bcupt.id", name: "OTP User", role: "user", password: await bcrypt.hash(random(), 4), passwordSet: false } });
    try {
      const context = await browser.newContext();
      const session = random();
      await db.session.create({ data: { id: hash(session), adminId: first.id, csrf: random(), expiresAt: new Date(Date.now() + 600000) } });
      const { default: signature } = await import("cookie-signature");
      await context.addCookies([{ name: "roi_session", value: encodeURIComponent("s:" + signature.sign(session, process.env.SESSION_SECRET)), url: origin }]);
      const firstPage = await context.newPage(); await firstPage.goto(origin + "/admin/internal/data-form");
      await firstPage.getByRole("button", { name: "Menu akun", exact: true }).click();
      await firstPage.getByRole("menuitem", { name: "Buat password", exact: true }).click();
      const firstDialog = firstPage.getByRole("dialog", { name: "Buat password", exact: true });
      assert.equal(await firstDialog.getByLabel("Password saat ini", { exact: true }).count(), 0);
      await firstDialog.getByLabel("Password baru", { exact: true }).fill(next);
      await firstDialog.getByLabel("Konfirmasi password baru", { exact: true }).fill(next);
      await firstDialog.getByRole("button", { name: "Simpan password" }).click();
      await firstPage.getByText("Password berhasil dibuat. Sesi di perangkat lain telah diakhiri.", { exact: true }).waitFor();
      const firstAfter = await db.admin.findUniqueOrThrow({ where: { id: first.id } });
      assert.equal(firstAfter.passwordSet, true); assert.ok(await bcrypt.compare(next, firstAfter.password));
      const csrf = (await (await context.request.get(origin + "/api/csrf")).json()).token;
      assert.equal((await context.request.post(endpoint, { headers: { "X-CSRF-Token": csrf }, data: { newPassword: old, confirmPassword: old, hasPassword: false } })).status(), 422);
      assert.equal((await (await context.request.get(origin + "/api/auth/me")).json()).admin.hasPassword, true);
    } finally {
      await db.session.deleteMany({ where: { adminId: first.id } }); await db.admin.delete({ where: { id: first.id } });
    }

    // Old backups/accounts have null state. Only proven OTP registrations can
    // skip the old password, and a subsequent admin reset restores the guard.
    const legacy = await db.admin.create({ data: { email: "legacy-password@bcupt.id", name: "Legacy OTP", password: await bcrypt.hash(random(), 4) } });
    try {
      assert.equal(await hasAccountPassword(legacy), true);
      await db.activityLog.create({ data: { actor: "publik", action: "admin.create_from_otp", ip: "test", after: { id: legacy.id, email: legacy.email } } });
      assert.equal(await hasAccountPassword(legacy), false);
      await db.activityLog.create({ data: { actor: email, action: "admin.update", ip: "test", after: { id: legacy.id, email: legacy.email, passwordChanged: true } } });
      assert.equal(await hasAccountPassword(legacy), true);
    } finally { await db.admin.delete({ where: { id: legacy.id } }); }
  } finally {
    await browser.close(); await new Promise(r => server.close(r));
    if (target) { await db.session.deleteMany({ where: { adminId: target.id } }); await db.admin.deleteMany({ where: { id: target.id } }); }
    await db.setting.update({ where: { key: "login_limit" }, data: { value: limit.value } }); await db.$disconnect();
  }
});
