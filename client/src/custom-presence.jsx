import React, { useEffect, useState } from "react";

const refreshMs = 15_000;

export function CustomPresence({ api }) {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    const tabId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const endpoint = "/admin/custom/presence/" + tabId;
    let mounted = true;
    let pending;

    async function refresh() {
      if (!mounted || pending) return;
      const request = new AbortController();
      pending = request;
      try {
        const { admins } = await api(endpoint, { method: "POST", signal: request.signal });
        if (mounted && !request.signal.aborted) setStatus({ api, admins });
      } catch {
        if (mounted && !request.signal.aborted) setStatus({ api, admins: null });
      } finally {
        if (pending === request) pending = undefined;
      }
    }

    function leave() {
      pending?.abort();
      pending = undefined;
      void api(endpoint, { method: "DELETE", keepalive: true }).catch(() => {});
    }

    function refreshWhenVisible() {
      if (document.visibilityState === "visible") void refresh();
    }

    void refresh();
    const timer = setInterval(refresh, refreshMs);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", refresh);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      mounted = false;
      clearInterval(timer);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", refresh);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      leave();
    };
  }, [api]);

  const admins = status?.api === api ? status.admins : undefined;
  return (
    <section className="custom-presence" aria-label="Admin lain online">
      <strong className="custom-presence-label">Admin lain online</strong>
      <div className="custom-presence-status" role="status" aria-label="Admin aktif di Tabel Kustom">
        {admins?.length ? (
          <>
            <span>{admins.length} admin lain di tabel ini:</span>
            <ul>{admins.map(({ id, name }) => <li key={id}>{name}</li>)}</ul>
          </>
        ) : (
          <span>{admins === undefined ? "Memeriksa admin aktif…" : admins === null ? "Status admin aktif tidak tersedia" : "Tidak ada admin lain di tabel ini"}</span>
        )}
      </div>
      <small>Menampilkan rekan yang membuka Tabel Kustom di mode yang sama.</small>
    </section>
  );
}
