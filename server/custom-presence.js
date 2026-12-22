import { z } from "zod";

const path = "/api/admin/custom/presence/:tabId";
const tabIdSchema = z.string().regex(/^[a-f0-9]{32}$/);
const presenceTtlMs = 60_000;
const editSchema = z.object({ editing: z.string().regex(/^[\w-]{1,100}$/).nullish() });

export function registerCustomPresence(app) {
  // Presence is temporary and belongs to this app process, not the invoice database.
  const tabs = new Map();
  const tabKey = (req) => [req.mode, req.session.id, tabIdSchema.parse(req.params.tabId)].join(":");

  app.post(path, (req, res) => {
    const now = Date.now();
    const key = tabKey(req);
    const { editing } = editSchema.parse(req.body ?? {});
    tabs.set(key, {
      editing: req.viewOnly ? null : editing, editUntil: now + 15_000,
      mode: req.mode,
      id: req.admin.id,
      name: req.admin.name,
      expiresAt: Math.min(now + presenceTtlMs, req.session.expiresAt.getTime()),
    });

    const peers = new Map();
    for (const [key, tab] of tabs) {
      if (tab.expiresAt <= now) {
        tabs.delete(key);
      } else if (tab.mode === req.mode && tab.id !== req.admin.id) {
        const peer = peers.get(tab.id) || { id: tab.id, name: tab.name, editing: [] };
        if (tab.editing && tab.editUntil > now && !peer.editing.includes(tab.editing))
          peer.editing.push(tab.editing);
        peers.set(tab.id, peer);
      }
    }
    res.set("Cache-Control", "no-store").json({
      admins: [...peers.values()].sort((a, b) => a.name.localeCompare(b.name, "id")),
    });
  });

  app.delete(path, (req, res) => {
    tabs.delete(tabKey(req));
    res.json({ ok: true });
  });
}
