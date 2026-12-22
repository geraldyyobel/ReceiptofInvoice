import React, { useEffect, useRef, useState } from "react";

const refreshMs = 4_000;

export function useCustomPresence(api, panelId) {
  const [status, setStatus] = useState(null);
  const activity = useRef(null);

  useEffect(() => {
    const tabId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const endpoint = "/admin/custom/presence/" + tabId;
    let mounted = true;
    let pending;
    let editing = null, idle, queued = false;

    function edit(id) {
      clearTimeout(idle);
      if (id) idle = setTimeout(() => edit(null), 30_000);
      if (editing === id) return;
      editing = id;
      if (pending) queued = true;
      else void refresh();
    }
    activity.current = edit;

    async function refresh() {
      if (!mounted || pending) return;
      const request = new AbortController();
      pending = request;
      try {
        const { admins } = await api(endpoint, { method: "POST", body: { editing }, signal: request.signal });
        if (mounted && !request.signal.aborted) {
          const signature = JSON.stringify(admins);
          setStatus((old) => old?.api === api && old.signature === signature ? old : { api, admins, signature });
        }
      } catch {
        if (mounted && !request.signal.aborted) setStatus({ api, admins: null });
      } finally {
        if (pending === request) {
          pending = undefined;
          if (queued) { queued = false; void refresh(); }
        }
      }
    }

    function leave() {
      clearTimeout(idle);
      editing = null;
      queued = false;
      pending?.abort();
      pending = undefined;
      void api(endpoint, { method: "DELETE", keepalive: true }).catch(() => {});
    }

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") void refresh();
      else edit(null);
    }

    void refresh();
    const timer = setInterval(refresh, refreshMs);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      mounted = false;
      activity.current = null;
      clearInterval(timer);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      leave();
    };
  }, [api]);

  useEffect(() => { activity.current?.(null); }, [panelId]);
  const admins = status?.api === api ? status.admins : undefined;
  const editors = new Map();
  for (const admin of admins || []) {
    for (const id of admin.editing || []) {
      if (!editors.has(id)) editors.set(id, []);
      editors.get(id).push(admin.name);
    }
  }
  return { admins, editors, markEditing: () => activity.current?.(panelId) };
}

export function RowEditors({ names }) {
  if (!names?.length) return null;
  const message = "Sedang diedit oleh " + names.join(", ");
  return <div className="row-editors" title={message}><span aria-hidden="true">✎ </span>{message}</div>;
}

export function CustomPresence({ admins }) {
  return (
    <section className="custom-presence" aria-label="Admin lain online">
      <div className="custom-presence-status" role="status" aria-label="Admin aktif di Tabel Kustom">
        <strong className="custom-presence-label">{admins === undefined ? "Memeriksa…" : admins === null ? "Status tidak tersedia" : admins.length + " online"}</strong>
        {admins?.length ? (
          <>
            <ul>{admins.map(({ id, name }) => <li key={id}>{name}</li>)}</ul>
          </>
        ) : null}
      </div>
    </section>
  );
}
