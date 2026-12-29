"use client";

import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Download, Eye, Pencil, Plus, Search, Trash2, X } from "lucide-react";

const JOB_SEARCH_EVENT = "victoria:job-card-search";
const presses = ["Solna", "Rota", "GTO", "GTO-52"] as const;
const statuses = ["Pending", "In Progress", "Completed", "On Hold"] as const;
type Press = (typeof presses)[number] | "";
type CardStatus = (typeof statuses)[number];
type CardInfo = {
  id: string;
  jobCardPerson: string;
  companyName: string;
  cardDate: string;
  paper: string;
  gsm: string;
  cardSize: string;
  tagQuantity: number;
  sheetQuantity: number;
  cuttingSize: string;
  lamination: string;
  machineMan: string;
  press: Press;
  color: string;
  varnish: boolean;
  screenPrinting: boolean;
  uv: boolean;
  pasting: boolean;
  die: boolean;
  dieCutting: boolean;
  eyelet: boolean;
  cord: boolean;
  foil: boolean;
  emboss: boolean;
  status: CardStatus;
  dcNumber: string;
  dcQuantity: number;
  invoiceNumber: string;
  invoiceQuantity: number;
};
type CardForm = Omit<CardInfo, "id">;
type JobCardListItem = Pick<CardInfo, "id" | "jobCardPerson" | "companyName" | "cardDate" | "status" | "dcNumber" | "invoiceNumber">;
type SortKey = "id" | "jobCardPerson" | "companyName" | "cardDate" | "paper" | "gsm" | "cardSize" | "tagQuantity" | "sheetQuantity" | "cuttingSize" | "lamination" | "press" | "color" | "status" | "dcNumber" | "dcQuantity" | "invoiceNumber" | "invoiceQuantity";

const operations = [
  { key: "varnish", label: "Varnish" },
  { key: "screenPrinting", label: "Screen Printing" },
  { key: "uv", label: "U.V." },
  { key: "pasting", label: "Pasting" },
  { key: "die", label: "Die" },
  { key: "dieCutting", label: "Die Cutting" },
  { key: "eyelet", label: "Eyelet" },
  { key: "cord", label: "Cord" },
  { key: "foil", label: "Foil" },
  { key: "emboss", label: "Emboss" },
] as const;
function karachiDateValue(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? "00";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const emptyForm: CardForm = { jobCardPerson: "", companyName: "", cardDate: "", paper: "", gsm: "", cardSize: "", tagQuantity: 0, sheetQuantity: 1, cuttingSize: "", lamination: "", machineMan: "", press: "", color: "", varnish: false, screenPrinting: false, uv: false, pasting: false, die: false, dieCutting: false, eyelet: false, cord: false, foil: false, emboss: false, status: "Pending", dcNumber: "", dcQuantity: 0, invoiceNumber: "", invoiceQuantity: 0 };
const formatQuantity = (value: number) => new Intl.NumberFormat("en").format(value);
const formatCardDate = (value: string) => {
  const [year, month, day] = value.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthIndex = Number(month) - 1;
  return year && day && months[monthIndex] ? `${day.padStart(2, "0")} ${months[monthIndex]} ${year}` : value;
};
type JobCardPageResponse = { data: JobCardListItem[]; meta: { current_page: number; per_page: number; total: number; last_page: number } };
const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

async function jobCardRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!apiBase) throw new Error("The API address is not configured. Set NEXT_PUBLIC_API_URL and restart the frontend.");
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = await fetch(`${apiBase}/sanctum/csrf-cookie`, { credentials: "include", headers: { Accept: "application/json" } });
    if (!csrf.ok) throw new Error("Could not initialize a secure session with the API.");
    const xsrf = document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith("XSRF-TOKEN="))?.slice("XSRF-TOKEN=".length);
    if (xsrf) headers.set("X-XSRF-TOKEN", decodeURIComponent(xsrf));
  }
  let response: Response;
  try {
    response = await fetch(`${apiBase}/api${path}`, { ...init, method, headers, credentials: "include" });
  } catch {
    throw new Error("The Job Cards API could not be reached. Check that Laravel is running and NEXT_PUBLIC_API_URL is correct.");
  }
  const body = await response.json().catch(() => ({})) as { message?: string; errors?: Record<string, string[]> };
  if (!response.ok) {
    const firstValidation = body.errors ? Object.values(body.errors).flat()[0] : undefined;
    throw new Error(firstValidation ?? body.message ?? `The request failed (${response.status}).`);
  }
  return body as T;
}

async function fetchJobCardDetails(id: string): Promise<CardInfo> {
  const result = await jobCardRequest<{ data: CardInfo }>(`/job-cards/${encodeURIComponent(id)}`);
  return result.data;
}

async function fetchJobCardDetailsForExport(rows: JobCardListItem[]): Promise<CardInfo[]> {
  const results = new Array<CardInfo>(rows.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(5, rows.length) }, async () => {
    while (nextIndex < rows.length) {
      const index = nextIndex++;
      results[index] = await fetchJobCardDetails(rows[index].id);
    }
  });
  await Promise.all(workers);
  return results;
}

function printableText(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

function jobCardMarkup(card: CardInfo, dateText: (value: string) => string) {
  const text = (value: string | number) => printableText(String(value || "—"));
  const field = (label: string, value: string | number, wide = false) => `<div class="doc-field${wide ? " doc-field-wide" : ""}"><span>${printableText(label)}</span><b>${text(value)}</b></div>`;
  const press = (name: Exclude<Press, "">) => `<span class="doc-option"><i class="doc-check ${card.press === name ? "checked" : ""}"></i>${name}</span>`;
  const finish = (operation: typeof operations[number]) => `<div class="doc-finish-row"><strong>${printableText(operation.label)}</strong><span><i class="doc-check ${card[operation.key] ? "checked" : ""}"></i>Yes</span><span><i class="doc-check ${card[operation.key] ? "" : "checked"}"></i>No</span></div>`;
  const finishing = (keys: string[]) => keys.map((key) => finish(operations.find((operation) => operation.key === key)!)).join("");
  return `<article class="jc-document">
    <div class="doc-color-rule"><i></i><i></i><i></i></div>
    <header class="doc-header"><img class="doc-logo" src="/images/logo.png" alt="Victoria Apparel VA logo"><div class="doc-brand"><strong>VICTORIA APPAREL</strong><small>TAGS · CARDS · PRINTING</small></div><span class="doc-badge">JOB CARD<small>${printableText(card.status)}</small></span></header>
    <div class="doc-divider"></div>
    <div class="doc-meta">${field("Job No.", card.id)}${field("Date", dateText(card.cardDate))}${field("Client", card.companyName)}${field("Job Card Person", card.jobCardPerson)}</div>
    <section class="doc-section"><h2>MATERIAL &amp; SIZE</h2><div class="doc-grid">${field("Card / Paper", card.paper, true)}${field("GSM", card.gsm)}${field("Card Size", card.cardSize)}${field("Tag / Sheet Quantity", `${formatQuantity(card.tagQuantity)} / ${formatQuantity(card.sheetQuantity)}`)}${field("Cutting Size", card.cuttingSize)}</div></section>
    <section class="doc-section"><h2>PRINTING</h2><div class="doc-grid doc-print-grid"><div class="doc-field doc-press"><span>Press Type</span><div>${press("Solna")}${press("Rota")}${press("GTO")}${press("GTO-52")}</div></div>${field("Color", card.color)}${field("Lamination", card.lamination)}${field("Machine Man", card.machineMan)}</div></section>
    <section class="doc-section"><h2>FINISHING</h2><div class="doc-finishing"><div>${finishing(["varnish", "screenPrinting", "uv", "eyelet", "foil"])}</div><div>${finishing(["pasting", "die", "dieCutting", "cord", "emboss"])}</div></div></section>
    <div class="doc-accounts"><div><span>DC Number</span><b>${text(card.dcNumber)}</b><span>Qty</span><b>${text(formatQuantity(card.dcQuantity))}</b></div><div><span>Invoice Number</span><b>${text(card.invoiceNumber)}</b><span>Qty</span><b>${text(formatQuantity(card.invoiceQuantity))}</b></div></div>
    <section class="doc-remarks"><strong>Remarks</strong></section>
    <footer class="doc-signatures"><div><i></i><b>Prepared By</b></div><div><i></i><b>Checked By</b></div><div><i></i><b>Approved By</b></div></footer>
  </article>`;
}

const jobCardDocumentStyles = `*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fff}
.jc-document{position:relative;display:flex;flex-direction:column;width:210mm;height:297mm;padding:9mm 11mm 8mm;background:#fff;color:#211b45;overflow:hidden;page-break-after:always;break-after:page;font-family:Arial,Helvetica,sans-serif}
.jc-document:last-child{page-break-after:auto;break-after:auto}
.doc-color-rule{position:absolute;top:0;left:0;right:0;height:3.5mm;display:flex}
.doc-color-rule i:nth-child(1){width:62.3%;background:#d75c2c}
.doc-color-rule i:nth-child(2){width:25%;background:#d9947f}
.doc-color-rule i:nth-child(3){flex:1;background:#211846}
.doc-header{height:24mm;min-height:24mm;display:flex;align-items:center;gap:5mm;padding-top:2mm}
.doc-logo{width:25mm;height:22mm;object-fit:contain;object-position:center;flex:none}
.doc-brand{display:flex;flex:1;flex-direction:column;gap:1.3mm;min-width:0}
.doc-brand strong{font-size:9mm;line-height:1;letter-spacing:.15mm;font-weight:750;white-space:nowrap}
.doc-brand small{color:#c64c25;font-size:3.6mm;font-weight:700;letter-spacing:.9mm}
.doc-badge{display:flex;flex-direction:column;align-items:center;gap:1mm;padding:3mm 5mm;border-radius:3mm;background:#bd481e;color:white;font-size:5.5mm;font-weight:750;letter-spacing:.5mm;white-space:nowrap}
.doc-badge small{font-size:2.8mm;font-weight:600;letter-spacing:.2mm}
.doc-divider{height:1mm;min-height:1mm;margin:1mm 0 4mm;background:#211846}
.doc-meta,.doc-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:6mm}
.doc-meta{row-gap:3mm;margin-bottom:1mm}
.doc-field{min-width:0;min-height:8mm;display:flex;flex-direction:column;justify-content:flex-end;gap:1mm;padding:0 0 1mm;border-bottom:.35mm solid #aaa6bb}
.doc-meta .doc-field{min-height:8mm}
.doc-field-wide{grid-column:1/-1}
.doc-field span{font-size:3.7mm;font-weight:650}
.doc-field b{min-height:4mm;color:#282244;font-size:3.9mm;font-weight:500;overflow-wrap:anywhere}
.doc-section{margin-top:2.5mm}
.doc-section h2{height:7.5mm;min-height:7.5mm;display:flex;align-items:center;margin:0 0 2mm;padding:0 3.5mm;border-radius:2mm;background:#211846;color:#fff;font-size:4mm;letter-spacing:.9mm}
.doc-grid{row-gap:1.5mm}
.doc-print-grid{grid-template-columns:repeat(3,minmax(0,1fr));column-gap:4mm}
.doc-press{grid-column:1/-1;min-height:10mm;flex-direction:row;align-items:center;justify-content:space-between}
.doc-press>span{font-weight:650}
.doc-press>div{display:flex;align-items:center;justify-content:space-between;gap:7mm}
.doc-option,.doc-finish-row>span{display:inline-flex;align-items:center;gap:1.5mm;font-size:3.7mm;white-space:nowrap}
.doc-check{width:4.6mm;height:4.6mm;display:inline-flex;align-items:center;justify-content:center;border:.4mm solid #211846;border-radius:1mm;flex:none}
.doc-check.checked:after{content:'✓';font-size:4mm;font-weight:700;line-height:1}
.doc-finishing{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6mm}
.doc-finish-row{min-height:7.2mm;display:grid;grid-template-columns:minmax(0,1fr) 11mm 11mm;align-items:center;column-gap:2mm;border-bottom:.3mm solid #dad7e1;font-size:3.6mm}
.doc-finish-row strong{font-weight:600}
.doc-finish-row>span{justify-content:flex-start;gap:1mm}
.doc-accounts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6mm;margin-top:3mm}
.doc-accounts>div{min-width:0;min-height:9mm;display:grid;grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center;gap:1.5mm;border-bottom:.35mm solid #aaa6bb;font-size:3.3mm}
.doc-accounts span{font-weight:650;white-space:nowrap}
.doc-accounts b{min-width:0;margin-right:1mm;font-weight:500;overflow-wrap:anywhere}
.doc-remarks{height:27mm;min-height:27mm;flex:none;margin-top:3mm;padding:3mm;border:.4mm solid #aaa6bb;border-radius:2.5mm;font-size:3.8mm}
.doc-signatures{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8mm;margin-top:auto;padding-top:6mm;break-inside:avoid;page-break-inside:avoid;text-align:center}
.doc-signatures>div{display:flex;flex-direction:column;gap:1.5mm}
.doc-signatures i{height:7mm;border-bottom:.4mm solid #211846}
.doc-signatures b{font-size:3.8mm;font-weight:600}
@page{size:A4 portrait;margin:0}
@media print{html,body{width:210mm;height:auto;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.jc-document{margin:0;box-shadow:none;break-inside:avoid;page-break-inside:avoid}}`;

function printCards(cards: CardInfo[], title: string) {
  const dateText = formatCardDate;
  const cardsMarkup = cards.map((card) => jobCardMarkup(card, dateText)).join("");
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.style.cssText = "position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;pointer-events:none";
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><title>${printableText(title)}</title><style>html,body{margin:0;padding:0;background:#fff}@page{size:A4;margin:0}@media print{html,body{width:210mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}.jc-document{margin:0;box-shadow:none}}${jobCardDocumentStyles}</style></head><body>${cardsMarkup}</body></html>`;
  frame.onload = () => {
    const printWindow = frame.contentWindow;
    if (!printWindow) { frame.remove(); return; }
    printWindow.addEventListener("afterprint", () => frame.remove(), { once: true });
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 180);
    window.setTimeout(() => frame.remove(), 60_000);
  };
  document.body.append(frame);
}
function CardFormModal({ card, onClose, onSave }: { card?: CardInfo; onClose: () => void; onSave: (value: CardForm, id?: string) => Promise<void> }) {
  const [form, setForm] = useState<CardForm>(() => card ? Object.fromEntries(Object.entries(card).filter(([key]) => key !== "id")) as CardForm : { ...emptyForm, cardDate: karachiDateValue() });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  function change<K extends keyof CardForm>(key: K, value: CardForm[K]) { setForm((current) => ({ ...current, [key]: value })); }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    const next: Record<string, string> = {};
    if (!form.cardDate) next.cardDate = "Choose the job card date.";
    if (!form.paper.trim()) next.paper = "Enter the card or paper type.";
    if (!form.cardSize.trim()) next.cardSize = "Enter the finished card size.";
    if (!Number.isFinite(form.tagQuantity) || form.tagQuantity < 0) next.tagQuantity = "Enter a valid tag quantity.";
    if (!Number.isFinite(form.sheetQuantity) || form.sheetQuantity < 1) next.sheetQuantity = "Enter a sheet quantity of at least 1.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      await onSave({ ...form, jobCardPerson: form.jobCardPerson.trim(), companyName: form.companyName.trim(), paper: form.paper.trim(), cardSize: form.cardSize.trim(), sheetQuantity: Number(form.sheetQuantity) }, card?.id);
      onClose();
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : "The job card could not be saved." });
    } finally {
      setLoading(false);
    }
  }

  return <div className="jc-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="jc-modal" role="dialog" aria-modal="true" aria-labelledby="jc-modal-title">
      <header className="jc-modal-head"><div><span className="jc-kicker">CARD INFORMATION</span><h2 id="jc-modal-title">{card ? "Edit Job Card" : "Create Job Card"}</h2><p>{card ? "Update the saved job card information." : "Add a job card to the register."}</p></div><button type="button" className="jc-icon-button" onClick={onClose} aria-label="Close form"><X size={18}/></button></header>
      <div className="jc-paper-heading"><b>VICTORIA APPAREL</b><span>JOB CARD</span></div>
      <form onSubmit={submit} noValidate>
        {errors.form && <p className="jc-error" role="alert">{errors.form}</p>}
        <div className="jc-form-grid">
          <label className="jc-form-field"><span>Job Card Number</span><input value={card?.id ?? "Generated when saved"} readOnly/></label>
          <label className="jc-form-field"><span>Job Card Person</span><input value={form.jobCardPerson} onChange={(event) => change("jobCardPerson", event.target.value)} placeholder="Person handling this job card"/></label>
          <label className="jc-form-field"><span>Company Name</span><input value={form.companyName} onChange={(event) => change("companyName", event.target.value)} placeholder="Company name"/></label>
          <label className="jc-form-field"><span>Job Card Date</span><input type="date" value={form.cardDate} onChange={(event) => change("cardDate", event.target.value)} aria-invalid={!!errors.cardDate}/>{errors.cardDate && <small className="jc-error">{errors.cardDate}</small>}</label>
          <label className="jc-form-field"><span>Card / Paper</span><input autoFocus value={form.paper} onChange={(event) => change("paper", event.target.value)} placeholder="Card or paper type" aria-invalid={!!errors.paper}/>{errors.paper && <small className="jc-error">{errors.paper}</small>}</label>
          <label className="jc-form-field"><span>GSM</span><input inputMode="numeric" value={form.gsm} onChange={(event) => change("gsm", event.target.value)} placeholder="Paper weight"/></label>
          <label className="jc-form-field"><span>Card Size</span><input value={form.cardSize} onChange={(event) => change("cardSize", event.target.value)} placeholder="e.g. 2.3 Ã— 3.6 in" aria-invalid={!!errors.cardSize}/>{errors.cardSize && <small className="jc-error">{errors.cardSize}</small>}</label>
          <label className="jc-form-field"><span>Tag Qty</span><input type="number" min="0" value={form.tagQuantity} onChange={(event) => change("tagQuantity", Number(event.target.value))} aria-invalid={!!errors.tagQuantity}/>{errors.tagQuantity && <small className="jc-error">{errors.tagQuantity}</small>}</label>
          <label className="jc-form-field"><span>Sheet Qty</span><input type="number" min="1" value={form.sheetQuantity} onChange={(event) => change("sheetQuantity", Number(event.target.value))} aria-invalid={!!errors.sheetQuantity}/>{errors.sheetQuantity && <small className="jc-error">{errors.sheetQuantity}</small>}</label>
          <label className="jc-form-field"><span>Cutting Size</span><input value={form.cuttingSize} onChange={(event) => change("cuttingSize", event.target.value)} placeholder="Cut sheet size"/></label>
          <label className="jc-form-field"><span>Lamination</span><select value={form.lamination} onChange={(event) => change("lamination", event.target.value)}><option value="">Select</option><option>Matt</option><option>Gloss</option><option>None</option></select></label>
          <label className="jc-form-field"><span>Machine Man</span><input value={form.machineMan} onChange={(event) => change("machineMan", event.target.value)} placeholder="Machine operator name"/></label>
          <label className="jc-form-field"><span>Press Type</span><select value={form.press} onChange={(event) => change("press", event.target.value as Press)}><option value="">Select</option>{presses.map((press) => <option key={press}>{press}</option>)}</select></label>
          <label className="jc-form-field"><span>Color</span><input value={form.color} onChange={(event) => change("color", event.target.value)} placeholder="Print color"/></label>
          <label className="jc-form-field"><span>Status</span><select value={form.status} onChange={(event) => change("status", event.target.value as CardStatus)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></label>
          <div className="jc-process-section jc-form-wide"><span className="jc-process-title">Operations</span><div className="jc-process-grid">{operations.map((operation) => <label className="jc-process-check" key={operation.key}><input type="checkbox" checked={form[operation.key]} onChange={(event) => change(operation.key, event.target.checked)}/><span className="jc-process-box" aria-hidden="true"/><span>{operation.label}</span></label>)}</div></div>
          <div className="jc-process-section jc-form-wide"><span className="jc-process-title">Delivery &amp; Invoice</span></div>
          <label className="jc-form-field"><span>DC Number</span><input value={form.dcNumber} onChange={(event) => change("dcNumber", event.target.value)} placeholder="Delivery challan number"/></label>
          <label className="jc-form-field"><span>DC Qty</span><input type="number" min="0" value={form.dcQuantity} onChange={(event) => change("dcQuantity", Number(event.target.value))}/></label>
          <label className="jc-form-field"><span>Invoice Number</span><input value={form.invoiceNumber} onChange={(event) => change("invoiceNumber", event.target.value)} placeholder="Invoice number"/></label>
          <label className="jc-form-field"><span>Invoice Qty</span><input type="number" min="0" value={form.invoiceQuantity} onChange={(event) => change("invoiceQuantity", Number(event.target.value))}/></label>
        </div>
        <footer className="jc-modal-actions"><button type="button" className="jc-button jc-button-muted" onClick={onClose} disabled={loading}>Cancel</button><button type="submit" className="jc-button jc-button-primary" disabled={loading}>{loading ? <><span className="jc-spinner"/>Savingâ€¦</> : card ? "Save Changes" : "Create Job Card"}</button></footer>
      </form>
    </section>
  </div>;
}

function DetailsModal({ card, onClose }: { card: CardInfo; onClose: () => void }) {
  const dateText = formatCardDate;
  return <div className="jc-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="jc-modal jc-details-paper-modal" role="dialog" aria-modal="true" aria-label={`Job card ${card.id}`}>
      <style>{jobCardDocumentStyles}</style>
      <div className="jc-doc-screen" dangerouslySetInnerHTML={{ __html: jobCardMarkup(card, dateText) }}/>
      <footer className="jc-modal-actions"><button type="button" className="jc-button jc-button-muted" onClick={onClose}>Close</button><button type="button" className="jc-button jc-button-primary" onClick={() => printCards([card], `Victoria-Apparel-${card.id}`)}><Download size={15}/>Print Job Card</button></footer>
    </section>
  </div>;
}
export default function JobCardsPage() {
  const [cards, setCards] = useState<JobCardListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ total: 0, pending: 0, completed: 0 });
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("cardDate");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<{ card?: CardInfo } | null>(null);
  const [details, setDetails] = useState<CardInfo | null>(null);

  useEffect(() => {
    const onGlobalSearch = (event: Event) => { setGlobalSearch((event as CustomEvent<string>).detail ?? ""); setPage(1); };
    window.addEventListener(JOB_SEARCH_EVENT, onGlobalSearch);
    return () => window.removeEventListener(JOB_SEARCH_EVENT, onGlobalSearch);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(`${search} ${globalSearch}`.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [search, globalSearch]);
  useEffect(() => {
    let current = true;
    async function loadSummary() {
      try {
        const base = new URLSearchParams({ per_page: "1" });
        const pending = new URLSearchParams({ per_page: "1", status: "Pending" });
        const completed = new URLSearchParams({ per_page: "1", status: "Completed" });
        const [allResult, pendingResult, completedResult] = await Promise.all([
          jobCardRequest<JobCardPageResponse>(`/job-cards?${base}`),
          jobCardRequest<JobCardPageResponse>(`/job-cards?${pending}`),
          jobCardRequest<JobCardPageResponse>(`/job-cards?${completed}`),
        ]);
        if (current) {
          setSummary({
            total: allResult.meta.total,
            pending: pendingResult.meta.total,
            completed: completedResult.meta.total,
          });
          setSummaryError(false);
        }
      } catch {
        if (current) setSummaryError(true);
      } finally {
        if (current) setSummaryLoading(false);
      }
    }
    void loadSummary();
    return () => { current = false; };
  }, [reload]);
  useEffect(() => {
    let current = true;
    const query = new URLSearchParams({ page: String(page), per_page: "15", sort_by: sortKey, sort_direction: sortDirection });
    if (debouncedSearch) query.set("search", debouncedSearch);
    if (statusFilter !== "All statuses") query.set("status", statusFilter);
    jobCardRequest<JobCardPageResponse>(`/job-cards?${query}`).then((result) => {
      if (!current) return;
      setCards(result.data);
      setTotal(result.meta.total);
      setPageCount(Math.max(1, result.meta.last_page));
      setLoadError("");
    }).catch((error: unknown) => {
      if (current) { setLoadError(error instanceof Error ? error.message : "Could not load job cards."); setCards([]); setTotal(0); setPageCount(1); }
    }).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [page, debouncedSearch, statusFilter, sortKey, sortDirection, reload]);

  function sortBy(key: SortKey) {
    if (key === sortKey) setSortDirection((value) => value === "asc" ? "desc" : "asc");
    else { setSortKey(key); setSortDirection("asc"); }
  }
  async function downloadIndividual(card: JobCardListItem) {
    try {
      const fullCard = await fetchJobCardDetails(card.id);
      printCards([fullCard], `Victoria-Apparel-${card.id}`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load this job card for printing."); }
  }
  async function downloadPeriodCards() {
    if (!dateFrom || !dateTo || dateFrom > dateTo) return;
    try {
      const matchingRows: JobCardListItem[] = [];
      let exportPage = 1;
      let lastPage = 1;
      do {
        const query = new URLSearchParams({ date_from: dateFrom, date_to: dateTo, per_page: "100", page: String(exportPage), sort_by: "cardDate", sort_direction: "asc" });
        const result = await jobCardRequest<JobCardPageResponse>(`/job-cards?${query}`);
        matchingRows.push(...result.data);
        lastPage = result.meta.last_page;
        exportPage += 1;
      } while (exportPage <= lastPage);
      if (!matchingRows.length) { setNotice(`No job cards found from ${dateFrom} through ${dateTo}.`); return; }
      const exported = await fetchJobCardDetailsForExport(matchingRows);
      setNotice("");
      printCards(exported, `Victoria-Apparel-Job-Cards-${dateFrom}-to-${dateTo}`);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not download job cards."); }
  }
  async function saveCard(value: CardForm, recordId?: string) {
    const path = recordId ? `/job-cards/${encodeURIComponent(recordId)}` : "/job-cards";
    const payload = JSON.stringify(value);
    await jobCardRequest<{ data: CardInfo }>(path, { method: recordId ? "PUT" : "POST", body: payload });
    setNotice(recordId ? "Job card updated successfully." : "Job card created successfully.");
    setSummaryLoading(true);
    setSummaryError(false);
    setPage(1);
    setReload((current) => current + 1);
  }
  async function removeCard(card: JobCardListItem) {
    if (!window.confirm(`Delete job card ${card.id}?`)) return;
    try {
      await jobCardRequest(`/job-cards/${encodeURIComponent(card.id)}`, { method: "DELETE" });
      setNotice(`${card.id} was deleted.`);
      setSummaryLoading(true);
      setSummaryError(false);
      setPage((current) => Math.max(1, current - (cards.length === 1 && current > 1 ? 1 : 0)));
      setReload((current) => current + 1);
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not delete this job card."); }
  }
  async function viewCard(card: JobCardListItem) {
    try {
      setDetails(await fetchJobCardDetails(card.id));
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load job card details."); }
  }
  async function editCard(card: JobCardListItem) {
    try {
      setNotice("");
      setEditor({ card: await fetchJobCardDetails(card.id) });
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load this job card for editing."); }
  }
  function clearSearch() {
    setSearch(""); setGlobalSearch(""); setStatusFilter("All statuses"); setPage(1);
    setDateFrom(""); setDateTo("");
    window.dispatchEvent(new CustomEvent(JOB_SEARCH_EVENT, { detail: "" }));
  }
  const sortButton = (label: string, key: SortKey) => <button className="jc-sort-button" type="button" onClick={() => sortBy(key)}>{label}<ChevronDown size={13} className={sortKey === key && sortDirection === "asc" ? "sort-ascending" : ""}/></button>;

  return <main className="job-page">
    <div className="job-page-heading"><div><span className="jc-kicker">VICTORIA APPAREL</span><h1>Job Cards</h1><p>Card information register</p></div><button type="button" className="jc-button jc-button-primary" onClick={() => { setNotice(""); setEditor({}); }}><Plus size={17}/>Create Job Card</button></div>
    {loadError && <div className="jc-demo-banner" role="alert"><span className="jc-demo-dot"/><p><b>Could not load job cards.</b> {loadError}</p><button className="jc-clear-button" type="button" onClick={() => setReload((current) => current + 1)}>Retry</button></div>}
    {notice && <div className="jc-demo-banner" role="status"><span className="jc-demo-dot"/><p>{notice}</p><button className="jc-clear-button" type="button" onClick={() => setNotice("")}>Dismiss</button></div>}
    <section className="jc-summary-grid" aria-label="Job card totals">
      <article className="jc-summary-card"><span>Total</span><strong>{summaryError ? "—" : summaryLoading ? "…" : summary.total}</strong></article>
      <article className="jc-summary-card"><span>Pending</span><strong>{summaryError ? "—" : summaryLoading ? "…" : summary.pending}</strong></article>
      <article className="jc-summary-card"><span>Completed</span><strong>{summaryError ? "—" : summaryLoading ? "…" : summary.completed}</strong></article>
    </section>
    <section className="jc-table-panel">
      <div className="jc-filters jc-toolbar">
        <label className="jc-search"><Search size={15}/><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search card information" aria-label="Search card information"/>{search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search"><X size={14}/></button>}</label>
        <label className="jc-select-wrap"><span>Status</span><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option>All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select><ChevronDown size={14}/></label>
        <button className="jc-clear-button" type="button" onClick={clearSearch}>Clear filters</button>
        <label className="jc-period-date"><span>From</span><input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} aria-label="Start date"/></label>
        <label className="jc-period-date"><span>To</span><input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} aria-label="End date"/></label>
        <button className="jc-button jc-button-primary jc-period-download" type="button" title="Exports all job cards in the date range" aria-label="Download all job cards in the selected date range as PDF" disabled={!dateFrom || !dateTo || dateFrom > dateTo || loading} onClick={downloadPeriodCards}><Download size={15}/>Download PDF</button>
      </div>
      <div className="jc-table-scroll">
        <table className="jc-table">
          <thead><tr>
            <th>{sortButton("Job Card No.", "id")}</th><th>{sortButton("Job Card Person", "jobCardPerson")}</th><th>{sortButton("Company Name", "companyName")}</th><th>{sortButton("Job Card Date", "cardDate")}</th>
            <th>{sortButton("DC Number", "dcNumber")}</th><th>{sortButton("Invoice Number", "invoiceNumber")}</th><th>{sortButton("Status", "status")}</th><th>Actions</th>
          </tr></thead>
          <tbody>{cards.map((card) => <tr key={card.id}>
            <td><b className="jc-number">{card.id}</b></td><td>{card.jobCardPerson || "—"}</td><td>{card.companyName || "—"}</td><td>{formatCardDate(card.cardDate)}</td>
            <td>{card.dcNumber || "—"}</td><td>{card.invoiceNumber || "—"}</td><td><span className={`jc-status status-${card.status.toLowerCase().replaceAll(" ", "-")}`}>{card.status}</span></td>
            <td><div className="jc-row-actions"><button type="button" onClick={() => void viewCard(card)} aria-label={`View ${card.id}`} title="View"><Eye size={15}/></button><button type="button" onClick={() => void downloadIndividual(card)} aria-label={`Download PDF for ${card.id}`} title="Download PDF"><Download size={15}/></button><button type="button" onClick={() => void editCard(card)} aria-label={`Edit ${card.id}`} title="Edit"><Pencil size={15}/></button><button type="button" onClick={() => void removeCard(card)} aria-label={`Delete ${card.id}`} title="Delete"><Trash2 size={15}/></button></div></td>
          </tr>)}</tbody>
        </table>
        {!loading && !cards.length && <div className="jc-empty"><Search size={21}/><b>{search || globalSearch || statusFilter !== "All statuses" ? "No job cards match your filters. Try adjusting them or clear all filters." : "No job cards yet. Create a job card to get started."}</b>{(search || globalSearch || statusFilter !== "All statuses") && <button type="button" onClick={clearSearch}>Clear filters</button>}</div>}
        {loading && <div className="jc-empty" role="status"><span className="jc-spinner"/>Loading job cards…</div>}
      </div>
      <footer className="jc-table-footer"><span>Showing <b>{total ? (page - 1) * 15 + 1 : 0}–{Math.min(page * 15, total)}</b> of <b>{total}</b> job cards</span><div className="jc-pagination"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} aria-label="Previous page"><ChevronLeft size={15}/></button><span>Page <b>{page}</b> of <b>{pageCount}</b></span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} aria-label="Next page"><ChevronRight size={15}/></button></div></footer>
    </section>
    {editor && <CardFormModal card={editor.card} onClose={() => setEditor(null)} onSave={saveCard}/>} {details && <DetailsModal card={details} onClose={() => setDetails(null)}/>}
  </main>;
}




