import React, { useEffect, useRef, useState } from "react";
import { modeClient } from "./api";
import "./dashboard.css";
import { Busy, Notice } from "./ui";
import { NotificationSummary } from "./notifications";
import { useLocation, queryUpdate } from "./navigation";

const number = (n) => new Intl.NumberFormat("id-ID").format(n);
// Keep the server's exact decimal string, including amounts above Number's safe integer range.
const money = (value) => {
  const [whole, fraction = "00"] = String(value).split(".");
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "," + fraction.padEnd(2, "0").slice(0, 2);
};
const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
const icons = {
  total: "M6 3h9l4 4v14H5V3h1m8 0v5h5M9 12h6m-6 4h6",
  today: "M12 3v11m-4-4 4 4 4-4M5 8l-2 8v4h18v-4l-2-8M3 16h5l1 2h6l1-2h5",
  week: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1",
  vendors: "M3 21h18M5 21V4h10v17m0-12h5v12M9 8h2m-2 4h2m-2 4h2",
  failed: "M14 19H3V5h18v7M3 6l9 7 9-7m-4 10 4 4m0-4-4 4",
  refresh: "M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5m-4 5a8 8 0 0 0 14 4l3-3m0 5v-5h-5",
};
function Icon({ name }) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]} /></svg>;
}

function BarChart({ rows, monthly }) {
  const container = useRef(null);
  const [width, setWidth] = useState(600);
  const [hover, setHover] = useState(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  const max = Math.max(1, ...rows.map((r) => r.count));
  const unit = 10 ** Math.floor(Math.log10(max / 4));
  const tick = Math.max(1, Math.ceil(max / 4 / unit) * unit);
  const left = number(4 * tick).length * 7 + 12;
  const step = (width - left - 8) / rows.length;
  const barWidth = Math.min(32, step * .65);
  const interval = monthly ? (step < 30 ? 2 : 1) : (step < 12 ? 10 : 5);
  const label = (r) => monthly ? months[Number(r.key.slice(5)) - 1] : r.key.slice(8) + "/" + r.key.slice(5, 7);
  const current = rows[hover];
  return <>
    <div className="trend-plot" ref={container} onPointerLeave={() => setHover(null)}>
      <svg className="dashboard-chart" viewBox={`0 0 ${width} 206`} role="img"
        aria-label={monthly ? "Jumlah invoice per bulan tahun buku" : "Penyerahan per hari selama 30 hari terakhir"}>
        {[0, 1, 2, 3, 4].map(i => <g key={i}>
          <line x1={left} x2={width} y1={174 - i * 40} y2={174 - i * 40} strokeDasharray={i ? "3 4" : undefined} />
          <text x={left - 10} y={178 - i * 40} textAnchor="end">{number(tick * i)}</text>
        </g>)}
        {rows.map((r, i) => {
          const x = left + step * (i + .5), h = r.count / tick * 40;
          return <g key={r.key} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
            <rect x={x - barWidth / 2} y={174 - h} width={barWidth} height={h} rx={Math.min(4, barWidth / 3)}
              opacity={current && hover !== i ? .5 : 1} />
            {(i % interval === 0 || (!monthly && i === rows.length - 1)) &&
              <text x={Math.min(width - 18, x)} y="197" textAnchor="middle">{label(r)}</text>}
            <path fill="transparent" d={`M${x - step / 2} 0h${step}v180h-${step}Z`} />
          </g>;
        })}
      </svg>
      {current && <span className="trend-tip" style={{ left: Math.max(66, Math.min(width - 66, left + (hover + .5) * step)) }}>
        {label(current)} · {number(current.count)} invoice
      </span>}
    </div>
    <details className="chart-data"><summary>Lihat angka grafik</summary>
      <div className="dashboard-data-grid">{rows.map(r => <span key={r.key}>{r.key} <b>{number(r.count)}</b></span>)}</div>
    </details>
  </>;
}
function Composition({ title, data }) {
  const total = data.yes + data.no + data.unknown;
  return <div className="composition"><h3>{title}</h3><div className="composition-track" aria-hidden="true">
    {["yes", "no", "unknown"].map((k) => <span key={k} className={"composition-" + k} style={{ width: `${total ? data[k] / total * 100 : 0}%` }} />)}
  </div><div className="composition-labels">{[["yes", "Ya"], ["no", "Tidak"], ["unknown", "Tidak diisi"]].map(([k, label]) => <span key={k}>{label}: <b>{number(data[k])}</b> ({total ? (data[k] / total * 100).toFixed(1).replace(".", ",") : "0"}%)</span>)}</div></div>;
}
const duration = (seconds) => seconds === null ? "—" : seconds < 60 ? `${Math.round(seconds)} detik` : seconds < 3600 ? `${(seconds / 60).toFixed(1).replace(".", ",")} menit` : `${(seconds / 3600).toFixed(1).replace(".", ",")} jam`;

export function Dashboard({ navigate, admin }) {
  const { api } = modeClient();
  const can = (menu) => admin.menus.includes(menu);
  const canSeeData = can("data");
  const route = useLocation();
  const year = /^\d{4}$/.test(route.searchParams.get("year") || "") ? route.searchParams.get("year") : "current";
  const setYear = (value) => queryUpdate({ year: value });
  const [data, setData] = useState(null), [error, setError] = useState(""), [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState(null), [ranking, setRanking] = useState("count"), [currency, setCurrency] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    api("/admin/dashboard?year=" + encodeURIComponent(year)).then((d) => { if (active) setData(d); })
      .catch((e) => { if (active) setError(e.message); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [year, refresh, canSeeData]);
  const d = !loading && !error ? data : null;
  const selectedCurrency = d?.topByValue.find((r) => r.currency === currency) || d?.topByValue[0];
  const trend = period?.year === year ? period.value : d && d.year !== d.currentYear ? "monthly" : "daily";
  const inbox = can("notifications");
  return <>
    <div className="page-heading overview-heading">
      <div>
        <h1>Ringkasan</h1>
        <p>Penyerahan invoice berdasarkan tanggal penerimaan{data && ` · ${data.zone}`}</p>
      </div>
      <div className="dashboard-filters">
        <label>Tahun buku
          <select aria-label="Tahun buku ringkasan" value={year} onChange={e => setYear(e.target.value)}>
            <option value="current">{data?.currentYear || "…"} (berjalan)</option>
            {data?.years.map(y => <option key={y.year} value={y.year}>{y.year}</option>)}
          </select>
        </label>
        <button className="secondary" aria-label="Perbarui ringkasan" title="Perbarui ringkasan"
          onClick={() => setRefresh(n => n + 1)} disabled={loading}><Icon name="refresh" /></button>
      </div>
    </div>
    <div className="dashboard">
      <Notice type="error">{error}</Notice>
      {loading && <Busy />}
      {d && <>
        <div className="dashboard-stats">
          {[
            ["total", "Total penyerahan", d.total, `Tahun buku ${d.year}`],
            ["today", "Masuk hari ini", d.today, "Diterima hari ini"],
            ["week", "7 hari terakhir", d.last7, "Termasuk hari ini"],
            ["vendors", "Vendor unik", d.vendors, "Nama tanpa membedakan huruf besar dan kecil"],
            ["failed", "Email gagal", d.failed, "Invoice dengan pengiriman terakhir gagal"],
          ].map(([key, label, count, help]) => {
            const clickable = key === "failed" && canSeeData;
            const Metric = clickable ? "button" : "div";
            return <Metric className={`stat metric-${key}`} key={key} title={help}
              onClick={clickable ? () => navigate("data", { year: String(d.year), status: "email_gagal" }) : undefined}>
              <span><Icon name={key} />{label}</span>
              <strong className={key === "failed" && count > 0 ? "has-failures" : ""}>{number(count)}</strong>
            </Metric>;
          })}
        </div>
        <div className={inbox ? "dashboard-grid dashboard-lead" : ""}>
          <section className="paper trend-panel">
            <div className="between">
              <h2>Tren penyerahan</h2>
              <select aria-label="Periode tren" value={trend} onChange={e => setPeriod({ year, value: e.target.value })}>
                <option value="daily">30 hari terakhir</option><option value="monthly">Per bulan</option>
              </select>
            </div>
            <p className="muted">{trend === "daily" ? `Penerimaan harian dalam tahun buku ${d.year}.`
              : "Berdasarkan bulan invoice. Jika tanggal kosong, digunakan bulan penerimaan."}</p>
            <BarChart key={trend} rows={d[trend]} monthly={trend === "monthly"} />
          </section>
          {inbox && <NotificationSummary onOpen={() => navigate("notifications")} />}
        </div>
      {canSeeData && <section className="paper followup-panel"><h2>Perlu tindak lanjut</h2><div className="dashboard-grid">
        {[["legality", "Legalitas belum terkirim"], ["email", "Pengiriman terakhir gagal"]].map(([kind, label]) => <div key={kind} className="followup-group"><div className="between"><h3>{label} ({number(d.followups[kind].count)})</h3><button className="dashboard-link" onClick={() => navigate("data", { year: String(d.year), followup: kind })}>Lihat semua →</button></div>
          {!d.followups[kind].rows.length ? <p className="muted">Tidak ada tindak lanjut.</p> : <ul className="followup-list">{d.followups[kind].rows.map((r) => <li key={r.id}><span>{r.vendor}</span><button className="dashboard-link" onClick={() => navigate("data", { year: String(d.year), followup: kind, q: r.reference })}>{r.reference} →</button></li>)}</ul>}
        </div>)}
      </div><p className="muted">Menampilkan hingga 5 invoice terbaru per kategori. Invoice yang berhasil dikirim ulang otomatis keluar dari daftar email gagal.</p></section>}
        <div className="dashboard-grid dashboard-lead">
          <div className="dashboard-stack dashboard-analysis">
            <section className="paper vendor-ranking"><div className="between"><h2>Top 10 vendor</h2><div className="inline wrap"><select aria-label="Peringkat vendor" value={ranking} onChange={(e) => setRanking(e.target.value)}><option value="count">Jumlah penyerahan</option><option value="value">Nilai tagihan</option></select>
              {ranking === "value" && <select aria-label="Mata uang peringkat vendor" value={selectedCurrency?.currency || ""} onChange={(e) => setCurrency(e.target.value)}>{d.topByValue.map((c) => <option key={c.currency}>{c.currency}</option>)}</select>}</div></div>
              <div className="table-scroll"><table><thead><tr><th>Vendor</th><th>Penyerahan</th><th>Nilai tagihan</th></tr></thead><tbody>
                {(ranking === "count" ? d.topVendors : selectedCurrency?.vendors || []).map((v) => <tr key={v.name}><td>{v.name}</td><td>{number(v.count)}</td><td>{ranking === "count" ? v.currencies.map((c) => <div key={c.currency}>{c.currency} {money(c.total)}</div>) : `${selectedCurrency.currency} ${money(v.total)}`}</td></tr>)}
              </tbody></table></div>{!d.total && <p className="empty">Belum ada penyerahan.</p>}
            </section>
            <section className="paper"><h2>Komposisi tagihan</h2><div className="dashboard-compositions"><Composition title="Dengan PPN" data={d.compositions.vat} /><Composition title="Tagihan jasa" data={d.compositions.service} /><Composition title="Memakai subvendor" data={d.compositions.subvendor} /></div></section>
          </div>
          <div className="dashboard-stack">
            <section className="paper">
              <h2>Nilai tagihan per mata uang</h2>
              <p className="muted">Neto dan PPN tanpa konversi kurs.</p>
              {!d.currencies.length && <p className="empty">Belum ada tagihan.</p>}
              <dl className="currency-list">{d.currencies.map(c =>
                <div key={c.currency}><dt>{c.currency}</dt><dd>{money(c.total)}</dd></div>)}</dl>
            </section>
            <section className="paper">
              <div className="between"><h2>Riwayat pengiriman email</h2>
                {can("logs") && <button className="dashboard-link" onClick={() => navigate("logs", { tab: "email" })}>Buka Email Log →</button>}
              </div>
              <div className="email-totals">
                <span>Berhasil<strong>{number(d.emails.sent)}</strong></span>
                <span>Gagal<strong className={d.emails.failed ? "has-failures" : ""}>{number(d.emails.failed)}</strong></span>
              </div>
              <p className="muted">Semua percobaan untuk invoice tahun {d.year}, termasuk pengiriman ulang. Email tes dikecualikan.</p>
            </section>
            <section className="paper">
              <h2>Waktu pengisian rata-rata</h2>
              <strong className="duration-value">{duration(d.duration.averageSeconds)}</strong>
              <p className="muted">Dari {number(d.duration.valid)} penyerahan, termasuk jeda pengisian.
                {d.duration.excluded > 0 && ` ${number(d.duration.excluded)} data waktu tidak valid dikecualikan.`}</p>
            </section>
            <section className="paper"><h2>Sumber permintaan</h2>{!d.sources.length && <p className="empty">Belum ada data.</p>}
              {d.sources.map((s) => <div className="source-row" key={s.name}><div className="between"><span>{s.name}</span><b>{number(s.count)}</b></div><div className="source-track" aria-hidden="true"><span style={{ width: `${s.count / Math.max(1, d.total) * 100}%` }} /></div></div>)}
            </section>
          </div>
        </div>
      </>}
    </div>
  </>;
}
