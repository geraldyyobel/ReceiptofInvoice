import { db } from "./core.js";

export async function hasAccountPassword(admin) {
  if (admin.passwordSet !== null && admin.passwordSet !== undefined) return admin.passwordSet;
  // Legacy OTP registrations used an unknowable random bcrypt password. Only
  // recognize these when audit evidence exists; missing history fails closed.
  const events = await db.activityLog.findMany({
    where: { action: { in: ["admin.create_from_otp", "admin.update", "admin.password_change"] }, createdAt: { gte: admin.createdAt } },
    orderBy: { createdAt: "asc" },
  });
  const registration = events.find(e => e.action === "admin.create_from_otp" && e.after?.id === admin.id);
  if (!registration) return true;
  const emails = new Set([registration.after.email, admin.email]);
  for (const event of events) {
    if (event.action === "admin.update" && event.after?.id === admin.id) {
      emails.add(event.before?.email); emails.add(event.after?.email);
      if (event.after.passwordChanged) return true;
    }
  }
  return events.some(e => e.action === "admin.password_change" && emails.has(e.actor));
}
