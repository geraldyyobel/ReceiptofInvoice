import React, { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { Modal, Notice } from "./ui";

export function AccountMenu({ admin }) {
  const [open, setOpen] = useState(false), [dialog, setDialog] = useState(false), [busy, setBusy] = useState(false);
  const [values, setValues] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [error, setError] = useState(""), [message, setMessage] = useState("");
  const [hasPassword, setHasPassword] = useState(admin.hasPassword !== false);
  const title = hasPassword ? "Ganti password" : "Buat password";
  const fields = [...(hasPassword ? [["currentPassword", "Password saat ini"]] : []), ["newPassword", "Password baru"], ["confirmPassword", "Konfirmasi password baru"]];
  const container = useRef(null), trigger = useRef(null), item = useRef(null);
  useEffect(() => {
    if (!open) return;
    item.current?.focus();
    const outside = (e) => { if (!container.current?.contains(e.target)) setOpen(false); };
    const escape = (e) => { if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", outside); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  function close() { if (!busy) { setDialog(false); setValues({ currentPassword: "", newPassword: "", confirmPassword: "" }); trigger.current?.focus(); } }
  return <>
    <div className="account-menu" ref={container} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button type="button" className="avatar-row account-trigger" ref={trigger} aria-label="Menu akun" aria-expanded={open} aria-haspopup="menu" aria-controls="account-actions" onClick={() => setOpen(!open)}>
        <span className="avatar">{admin.name[0]}</span><span>{admin.name}<small>{admin.roleLabel}</small></span><span aria-hidden="true">{open ? "▾" : "▴"}</span>
      </button>
      {open && <div id="account-actions" className="account-actions" role="menu" aria-label="Menu akun">
        <button type="button" role="menuitem" ref={item} onClick={() => { setOpen(false); setError(""); setMessage(""); setDialog(true); }}>{title}</button>
      </div>}
    </div>
    {dialog && <Modal title={title} onClose={close}>
      <form onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); close(); } }} onSubmit={async (e) => {
        e.preventDefault(); if (busy) return; setError("");
        if (values.newPassword !== values.confirmPassword) { setError("Konfirmasi password tidak sama"); return; }
        setBusy(true);
        try { const result = await api("/auth/password", { method: "POST", body: values }); setMessage(result.message); setHasPassword(result.hasPassword); setValues({ currentPassword: "", newPassword: "", confirmPassword: "" }); }
        catch (e) { setError(e.message); } finally { setBusy(false); }
      }}>
        <Notice type="error">{error}</Notice><Notice type="success">{message}</Notice>
        {!message && <>
          {!hasPassword && <p>Akun Anda belum memiliki password. Buat password pertama untuk dapat masuk menggunakan password.</p>}
          {fields.map(([key, label], index) => <label key={key}>{label}<input autoFocus={index === 0} required type="password" maxLength={72} autoComplete={key === "currentPassword" ? "current-password" : "new-password"} disabled={busy} value={values[key]} onChange={(e) => setValues({ ...values, [key]: e.target.value })} /></label>)}
          <button disabled={busy}>{busy ? "Menyimpan…" : "Simpan password"}</button>
        </>}
        {message && <button type="button" onClick={close}>Selesai</button>}
      </form>
    </Modal>}
  </>;
}
