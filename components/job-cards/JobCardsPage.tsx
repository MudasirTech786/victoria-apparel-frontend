"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { ChevronDown, ChevronLeft, ChevronRight, Download, Plus, Printer, Search, SlidersHorizontal, X } from "lucide-react";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import ActionButtons from "./ActionButtons";
import CalendarDatePicker from "@/components/inputs/CalendarDatePicker";

const JOB_SEARCH_EVENT = "victoria:job-card-search";
const presses = ["Solna", "Rota", "GTO", "GTO-52"] as const;
const issuerCompanies = [
  { code: "VA", name: "Victoria Apparel" },
  { code: "RP", name: "Rohan Printers" },
  { code: "HM", name: "H & M" },
  { code: "DA", name: "Daynamites" },
  { code: "CP", name: "Castle Printers" },
] as const;
type IssuerCompanyCode = (typeof issuerCompanies)[number]["code"];
const statuses = ["Pending", "In Progress", "Completed", "On Hold"] as const;
type Press = (typeof presses)[number] | "";
type CardStatus = (typeof statuses)[number];
type CardInfo = {
  id: string;
  jobCardPersonId: number | null;
  jobCardPerson: string;
  jobCardPersonStatus?: "active" | "inactive" | null;
  companyName: string;
  issuerCompanyName: string;
  issuerCompanyCode: IssuerCompanyCode;
  cardDate: string;
  paper: string;
  gsm: string;
  cardSize: string;
  tagQuantity: number;
  labelQuantity: number;
  sheetQuantity: string;
  cuttingSize: string;
  cuttingSizeQuantity: number;
  paperLabel: string;
  satinLabel: string;
  puPatch: string;
  tissuePaper: string;
  inLayCard: string;
  hangTag: string;
  thermelSticker: string;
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
  paperCutting: boolean;
  ultrasonicCutting: boolean;
  leatherStamping: boolean;
  eyelet: boolean;
  cord: boolean;
  foil: boolean;
  emboss: boolean;
  status: CardStatus;
  dcNumber: string;
  dcQuantity: number;
  invoiceNumber: string;
  invoiceQuantity: number;
  poNumber: string;
  poQuantity: number | null;
  remarks: string;
};
type CardForm = Omit<CardInfo, "id" | "issuerCompanyCode"> & { issuerCompanyCode: IssuerCompanyCode | "" };
type JobCardListItem = Pick<CardInfo, "id" | "jobCardPerson" | "companyName" | "issuerCompanyName" | "issuerCompanyCode" | "cardDate" | "status" | "dcNumber" | "invoiceNumber" | "poNumber" | "poQuantity">;
type SortKey = "id" | "jobCardPerson" | "companyName" | "issuerCompanyName" | "cardDate" | "paper" | "gsm" | "cardSize" | "tagQuantity" | "sheetQuantity" | "cuttingSize" | "lamination" | "press" | "color" | "status" | "dcNumber" | "dcQuantity" | "invoiceNumber" | "invoiceQuantity" | "poNumber" | "poQuantity";

const operations = [
  { key: "varnish", label: "Varnish" },
  { key: "screenPrinting", label: "Screen Printing" },
  { key: "uv", label: "U.V." },
  { key: "pasting", label: "Pasting" },
  { key: "die", label: "Die" },
  { key: "dieCutting", label: "Die Cutting" },
  { key: "paperCutting", label: "Paper Cutting" },
  { key: "ultrasonicCutting", label: "Ultrasonic Cutting" },
  { key: "leatherStamping", label: "Leather Stamping" },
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

const emptyForm: CardForm = { jobCardPersonId: null, jobCardPerson: "", companyName: "", issuerCompanyName: "", issuerCompanyCode: "", cardDate: "", paper: "", gsm: "", cardSize: "", tagQuantity: 0, labelQuantity: 0, sheetQuantity: "1", cuttingSize: "", cuttingSizeQuantity: 0, paperLabel: "", satinLabel: "", puPatch: "", tissuePaper: "", inLayCard: "", hangTag: "", thermelSticker: "", lamination: "", machineMan: "", press: "", color: "", varnish: false, screenPrinting: false, uv: false, pasting: false, die: false, dieCutting: false, paperCutting: false, ultrasonicCutting: false, leatherStamping: false, eyelet: false, cord: false, foil: false, emboss: false, status: "Pending", dcNumber: "", dcQuantity: 0, invoiceNumber: "", invoiceQuantity: 0, poNumber: "", poQuantity: null, remarks: "" };
const formatQuantity = (value: number) => new Intl.NumberFormat("en").format(value);
const formatCardDate = (value: string) => {
  const [year, month, day] = value.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthIndex = Number(month) - 1;
  return year && day && months[monthIndex] ? `${day.padStart(2, "0")} ${months[monthIndex]} ${year}` : value;
};
type JobCardPageResponse = { data: JobCardListItem[]; meta: { current_page: number; per_page: number; total: number; last_page: number } };
const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

class JobCardValidationError extends Error {
  constructor(readonly fieldErrors: Record<string, string[]>, message: string) {
    super(message);
    this.name = "JobCardValidationError";
  }
}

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
    if (body.errors) throw new JobCardValidationError(body.errors, firstValidation ?? body.message ?? "Please correct the highlighted fields.");
    throw new Error(firstValidation ?? body.message ?? `The request failed (${response.status}).`);
  }
  return body as T;
}

async function fetchJobCardDetails(id: string): Promise<CardInfo> {
  const result = await jobCardRequest<{ data: CardInfo }>(`/job-cards/${encodeURIComponent(id)}`);
  return result.data;
}

async function fetchJobCardDetailsForExport(rows: Pick<JobCardListItem, "id">[]): Promise<CardInfo[]> {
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
  const text = (value: string | number | null) => printableText(value === null || value === "" ? "\u2014" : String(value));
  const field = (label: string, value: string | number | null) => `<div class="doc-field${label === "Job No." ? " doc-job-number" : ""}"><span>${printableText(label)}</span><b>${text(value)}</b></div>`;
  const press = (name: Exclude<Press, "">) => `<div class="doc-press-option${card.press === name ? " selected" : ""}">${card.press === name ? `<i class="doc-press-check">&#10003;</i>` : ""}<span>${name}</span></div>`;
  const finish = (operation: typeof operations[number]) => `<div class="doc-finish-row is-selected"><strong>${printableText(operation.label)}</strong><span><i class="doc-check checked"></i>Yes</span></div>`;
  const selectedFinishing = operations.filter((operation) => card[operation.key]);
  const finishingColumn = (items: typeof selectedFinishing) => items.map(finish).join("");
  const finishingLeft = selectedFinishing.slice(0, Math.ceil(selectedFinishing.length / 2));
  const finishingRight = selectedFinishing.slice(Math.ceil(selectedFinishing.length / 2));
  return `<article class="jc-document${selectedFinishing.length >= 2 ? " compact-finishing" : ""}">
    <header class="doc-header">
      <div class="doc-brand"><img class="doc-logo" src="/images/logo.png" alt=""><strong>${text(card.issuerCompanyName)} (${text(card.issuerCompanyCode)})</strong><small>TAGS&nbsp;&middot;&nbsp;CARDS&nbsp;&middot;&nbsp;PRINTING</small><div class="doc-badge"><strong>JOB CARD</strong><span>${printableText(card.status)}</span></div></div>
      <aside class="doc-dispatch"><h2>DISPATCH &amp; BILLING</h2><div class="doc-dispatch-row"><strong>DC Number</strong><b>${text(card.dcNumber)}</b><span>Qty</span><b>${text(formatQuantity(card.dcQuantity))}</b></div><div class="doc-dispatch-row"><strong>Invoice Number</strong><b>${text(card.invoiceNumber)}</b><span>Qty</span><b>${text(formatQuantity(card.invoiceQuantity))}</b></div><div class="doc-dispatch-row"><strong>PO Number</strong><b>${text(card.poNumber)}</b><span>Qty</span><b>${text(card.poQuantity === null ? null : formatQuantity(card.poQuantity))}</b></div><div class="doc-dispatch-remarks"><strong>Remarks</strong><i></i><i></i></div></aside>
    </header>
    <section class="doc-section"><h2>DETAILS</h2><div class="doc-two-col">${field("Job No.", card.id)}${field("Date", dateText(card.cardDate))}${field("Client", card.companyName)}${field("Job Card Person", card.jobCardPerson)}</div></section>
    <section class="doc-section"><h2>MATERIAL &amp; SIZE</h2><div class="doc-two-col">${field("Card / Paper", card.paper)}${field("GSM", card.gsm)}${field("Card Size", card.cardSize)}${field("Tag Quantity", formatQuantity(card.tagQuantity))}${field("Label Quantity", formatQuantity(card.labelQuantity))}${field("Sheet Quantity", card.sheetQuantity)}${field("Cutting Size", card.cuttingSize)}${field("Cutting Size Quantity", formatQuantity(card.cuttingSizeQuantity))}${field("Paper Label", card.paperLabel)}${field("Satin Label", card.satinLabel)}${field("PU Patch", card.puPatch)}${field("Tissue Paper", card.tissuePaper)}${field("In Lay Card", card.inLayCard)}${field("Hang Tag", card.hangTag)}${field("Thermel Sticker", card.thermelSticker)}</div></section>
    <section class="doc-section"><h2>PRINTING</h2><div class="doc-press-options">${press("Solna")}${press("Rota")}${press("GTO")}${press("GTO-52")}</div><div class="doc-two-col doc-print-fields">${field("Color", card.color)}${field("Lamination", card.lamination)}${field("Machine Man", card.machineMan)}<span></span></div></section>
    <section class="doc-section"><h2>FINISHING</h2>${selectedFinishing.length ? `<div class="doc-finishing${selectedFinishing.length >= 2 ? " compact" : ""}"><div>${finishingColumn(finishingLeft)}</div><div>${finishingColumn(finishingRight)}</div></div>` : `<p class="doc-no-finishing">No finishing operations selected</p>`}</section>
    <section class="doc-remarks"><h2>REMARKS</h2><p>${printableText(card.remarks || "\u2014")}</p></section>
    <footer class="doc-signatures"><div><i></i><b>Prepared By</b></div><div><i></i><b>Checked By</b></div><div><i></i><b>Approved By</b></div></footer>
  </article>`;
}
const jobCardDocumentStyles = `*{box-sizing:border-box}
html,body{margin:0;padding:0;background:#fffdf9}
.jc-document{position:relative;display:flex;flex-direction:column;width:210mm;height:297mm;padding:9mm 9mm 8mm;background:#fffdf9;color:#302328;overflow:hidden;page-break-after:always;break-after:page;font-family:Arial,Helvetica,sans-serif}
.jc-document:before{position:absolute;z-index:0;inset:4mm;border:.6mm solid #702234;content:"";pointer-events:none}
.jc-document>*{position:relative;z-index:1}
.jc-document:last-child{page-break-after:auto;break-after:auto}
.doc-header{display:grid;grid-template-columns:1.2fr .92fr;gap:5mm;min-height:56mm;align-items:stretch}
.doc-brand{display:flex;flex-direction:column;align-items:center;justify-content:center;min-width:0;padding:1mm;text-align:center}
.doc-logo{width:25mm;height:17mm;object-fit:contain;object-position:center;flex:none}
.doc-brand>strong{margin-top:1mm;color:#702234;font-family:Georgia,"Times New Roman",serif;font-size:7.8mm;line-height:1.05;letter-spacing:.45mm;font-weight:700;white-space:nowrap}
.doc-brand>small{margin-top:1mm;color:#94743a;font-size:3mm;line-height:1.2;letter-spacing:1.15mm;font-weight:700;white-space:nowrap}
.doc-badge{display:flex;flex-direction:column;align-items:center;gap:1mm;margin-top:3mm;color:#702234;text-align:center}
.doc-badge strong{min-width:43mm;padding:2mm 6mm;background:#702234;color:#fffdf9;font-family:Georgia,"Times New Roman",serif;font-size:4.6mm;line-height:1.1;letter-spacing:1mm}
.doc-badge span{font-size:3.8mm;font-weight:700}
.doc-dispatch{display:flex;flex-direction:column;min-width:0;border:.55mm solid #702234;background:#fff}
.doc-dispatch h2{margin:0;padding:2mm 1mm;background:#702234;color:#fff;font-size:3.6mm;line-height:1.25;letter-spacing:1mm;text-align:center}
.doc-dispatch-row{min-height:10mm;display:grid;grid-template-columns:1.35fr minmax(0,1fr) 9mm 13mm;align-items:center;border-bottom:.25mm solid #b99a5a;color:#702234;font-size:3.45mm}
.doc-dispatch-row>*{min-width:0;padding:1.3mm 1.5mm}
.doc-dispatch-row strong{font-weight:700}.doc-dispatch-row b{text-align:right;overflow-wrap:anywhere}.doc-dispatch-row span{height:100%;display:flex;align-items:center;border-left:.25mm solid #b99a5a;font-weight:700}.doc-dispatch-remarks{flex:1;min-height:17mm;display:flex;flex-direction:column;gap:5mm;padding:1.6mm 2mm;color:#702234;font-size:3.45mm}.doc-dispatch-remarks i{height:2mm;border-bottom:.25mm solid #bcb6ae}
.doc-section{margin-top:4mm;break-inside:avoid;page-break-inside:avoid}
.doc-section h2{display:flex;align-items:center;gap:3mm;margin:0 0 1.8mm;color:#702234;font-family:Georgia,"Times New Roman",serif;font-size:4.3mm;line-height:1.2;letter-spacing:1mm;text-align:center;white-space:nowrap}
.doc-section h2:before,.doc-section h2:after{height:0;flex:1;border-top:.3mm solid #b99a5a;content:""}
.doc-two-col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:9mm;row-gap:.5mm}
.doc-field{min-width:0;min-height:8.7mm;display:grid;grid-template-columns:max-content minmax(2mm,1fr) minmax(0,auto);align-items:center;column-gap:1.2mm;padding:.3mm 0;border-bottom:.25mm solid #ddcfb4;font-size:3.65mm;line-height:1.2}
.doc-field:after{grid-column:2;grid-row:1;border-bottom:.2mm dotted #c8b994;content:""}
.doc-field span{grid-column:1;grid-row:1;color:#65545a;font-size:3.55mm;white-space:nowrap}
.doc-field b{grid-column:3;grid-row:1;color:#302328;font-size:3.7mm;font-weight:700;text-align:right;overflow-wrap:anywhere}
.doc-job-number{padding:.8mm 1.5mm;border: .3mm solid #b99a5a;background:#faf4e8}.doc-job-number span{color:#702234;font-weight:700}.doc-job-number b{color:#702234;font-size:4.8mm;font-weight:800;letter-spacing:.15mm}
.doc-press-options{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:2.5mm;margin:1.5mm 0 2.3mm}
.doc-press-option{min-height:10mm;display:flex;align-items:center;justify-content:center;gap:1mm;border:.25mm solid #cdbb91;color:#69565a;font-size:3.8mm;font-weight:700;text-align:center}
.doc-press-option.selected{border-color:#702234;background:#702234;color:#fff;font-weight:700}
.doc-press-check{font-style:normal;font-size:3.7mm;line-height:1}
.doc-print-fields{row-gap:.3mm}
.doc-finishing{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:4mm}
.doc-finish-row{min-height:8.3mm;display:grid;grid-template-columns:minmax(0,1fr) 15mm;align-items:center;column-gap:.7mm;padding:0 1mm;border-bottom:.25mm solid #ddcfb4;color:#65545a;font-size:3.45mm;line-height:1.2}
.doc-no-finishing{margin:2mm 0 0;padding:2mm;border:.25mm dashed #cbbca4;color:#74636a;font-size:3.5mm}
.doc-finish-row strong,.doc-finish-row>span{white-space:nowrap}.doc-finishing.compact .doc-finish-row{min-height:6mm;font-size:2.9mm;line-height:1.05}.doc-finishing.compact .doc-finish-row strong{font-size:3mm}.doc-finishing.compact .doc-finish-row>span{font-size:2.8mm}.doc-finishing.compact .doc-check{width:3.5mm;height:3.5mm}.doc-finishing.compact .doc-check.checked:after{font-size:2.7mm}
.jc-document.compact-finishing .doc-section{margin-top:2.5mm}.jc-document.compact-finishing .doc-field{min-height:7.2mm}.jc-document.compact-finishing .doc-press-option{min-height:8mm}.jc-document.compact-finishing .doc-remarks{min-height:15mm;margin-top:2.5mm;padding:2mm 2.5mm}.jc-document.compact-finishing .doc-remarks p{margin-top:1.5mm;font-size:4mm}.jc-document.compact-finishing .doc-signatures{padding-top:5mm}.jc-document.compact-finishing .doc-signatures i{height:5mm}.jc-document.compact-finishing .doc-signatures b{font-size:3mm}
.doc-finish-row strong{font-size:3.6mm;font-weight:500}.doc-finish-row>span{display:flex;align-items:center;gap:1mm;white-space:nowrap}.doc-check{width:4.4mm;height:4.4mm;display:inline-flex;align-items:center;justify-content:center;border:.28mm solid #702234;flex:none}.doc-check.checked{background:#702234}.doc-check.checked:after{content:"\\2713";color:#fff;font-size:3.3mm;font-weight:700;line-height:1}.doc-finish-row.is-selected{padding-right:1mm;padding-left:1mm;background:#702234;color:#fff}.doc-finish-row.is-selected .doc-check{border-color:#fff;background:#fff}.doc-finish-row.is-selected .doc-check.checked:after{color:#702234}
.doc-remarks{min-height:22mm;flex:none;margin-top:4mm;padding:2.8mm 3mm;border:.3mm solid #b99a5a;background:#faf4e4;break-inside:avoid;page-break-inside:avoid}
.doc-remarks h2{margin:0;color:#94743a;font-size:3.3mm;line-height:1.2;letter-spacing:.8mm}.doc-remarks p{margin:2.5mm 0 0;color:#302328;font-family:Georgia,"Times New Roman",serif;font-size:4.8mm;line-height:1.3;white-space:pre-wrap;overflow-wrap:anywhere}
.doc-signatures{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8mm;margin-top:auto;padding-top:9mm;break-inside:avoid;page-break-inside:avoid;text-align:center}.doc-signatures>div{display:flex;flex-direction:column;gap:1.4mm}.doc-signatures i{height:7mm;border-bottom:.35mm solid #302328}.doc-signatures b{color:#302328;font-size:3.5mm;font-weight:700}
@page{size:A4 portrait;margin:0}
@media print{html,body{width:210mm;height:auto;margin:0;padding:0;background:#fffdf9;-webkit-print-color-adjust:exact;print-color-adjust:exact}.jc-document{margin:0;box-shadow:none;break-inside:avoid;page-break-inside:avoid}}
`;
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
type PersonOption = { id: number; name: string; status: "active" | "inactive" };
type JobCardModalMode = "create" | "edit" | "view";
type FieldOptions = { wide?: boolean; value?: string | number | boolean | null; errorKey?: string };

const apiFieldNames: Record<string, string> = {
  job_card_person_id: "jobCardPersonId", card_date: "cardDate", company_name: "companyName", issuer_company_code: "issuerCompanyCode",
  card_size: "cardSize", tag_quantity: "tagQuantity", label_quantity: "labelQuantity", sheet_quantity: "sheetQuantity",
  cutting_size: "cuttingSize", cutting_size_quantity: "cuttingSizeQuantity", paper_label: "paperLabel", satin_label: "satinLabel", pu_patch: "puPatch", tissue_paper: "tissuePaper", in_lay_card: "inLayCard", hang_tag: "hangTag", thermel_sticker: "thermelSticker", paper_cutting: "paperCutting", ultrasonic_cutting: "ultrasonicCutting", leather_stamping: "leatherStamping", machine_man: "machineMan", dc_number: "dcNumber",
  dc_quantity: "dcQuantity", invoice_number: "invoiceNumber", invoice_quantity: "invoiceQuantity",
};

function displayValue(value: string | number | boolean | null | undefined): string {
  return value === null || value === undefined || (typeof value === "string" && !value.trim()) ? "\u2014" : String(value);
}

function JobCardModal({ mode, card, people, onClose, onSave }: {
  mode: JobCardModalMode;
  card?: CardInfo;
  people: PersonOption[];
  onClose: () => void;
  onSave: (value: CardForm, id?: string) => Promise<void>;
}) {
  const { confirm } = useFeedback();
  const [form, setForm] = useState<CardForm>(() => card ? Object.fromEntries(Object.entries(card).filter(([key]) => key !== "id" && key !== "jobCardPersonStatus")) as CardForm : { ...emptyForm, cardDate: karachiDateValue() });
  const initialForm = useRef(form);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [closePromptOpen, setClosePromptOpen] = useState(false);
  const isView = mode === "view";
  const isDirty = !isView && JSON.stringify(form) !== JSON.stringify(initialForm.current);

  function change<K extends keyof CardForm>(key: K, value: CardForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  const requestClose = useCallback(async () => {
    if (loading) return;
    if (isDirty) {
      let discard = false;
      setClosePromptOpen(true);
      try {
        await confirm({
          title: "Discard unsaved changes?",
          message: "Your changes to this Job Card have not been saved.",
          confirmLabel: "Discard changes",
          onConfirm: async () => { discard = true; },
        });
      } finally {
        setClosePromptOpen(false);
      }
      if (!discard) return;
    }
    onClose();
  }, [confirm, isDirty, loading, onClose]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !closePromptOpen) {
        event.preventDefault();
        void requestClose();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [closePromptOpen, requestClose]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isView || loading) return;
    const next: Record<string, string> = {};
    if (!form.jobCardPersonId) next.jobCardPersonId = "Select an active Job Card Person.";
    if (!form.issuerCompanyCode) next.issuerCompanyCode = "Select a Job Card company.";
    if (!form.cardDate) next.cardDate = "Choose the job card date.";
    if (!form.paper.trim()) next.paper = "Enter the card or paper type.";
    if (!form.cardSize.trim()) next.cardSize = "Enter the finished card size.";
    if (!Number.isFinite(form.tagQuantity) || form.tagQuantity < 0) next.tagQuantity = "Enter a valid tag quantity.";
    if (!Number.isFinite(form.labelQuantity) || form.labelQuantity < 0) next.labelQuantity = "Enter a valid label quantity.";
    if (!form.sheetQuantity.trim()) next.sheetQuantity = "Enter the sheet quantity or sheet details.";
    if (!Number.isFinite(form.cuttingSizeQuantity) || form.cuttingSizeQuantity < 0) next.cuttingSizeQuantity = "Enter a valid cutting size quantity.";
    setErrors(next);
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      await onSave({ ...form, jobCardPerson: form.jobCardPerson.trim(), companyName: form.companyName.trim(), paper: form.paper.trim(), cardSize: form.cardSize.trim(), sheetQuantity: form.sheetQuantity.trim() }, card?.id);
      onClose();
    } catch (cause) {
      const fieldErrors: Record<string, string> = {};
      if (cause instanceof JobCardValidationError) {
        for (const [key, messages] of Object.entries(cause.fieldErrors)) {
          const fieldName = apiFieldNames[key] ?? key;
          if (messages[0]) fieldErrors[fieldName] = messages[0];
        }
      }
      setErrors({ ...fieldErrors, form: cause instanceof Error ? cause.message : "The Job Card could not be saved." });
    } finally {
      setLoading(false);
    }
  }

  function field(label: string, key: keyof CardForm, control: ReactNode, options: FieldOptions = {}) {
    const errorKey = options.errorKey ?? String(key);
    const value = options.value ?? form[key];
    return <div className={`jc-card-field${options.wide ? " jc-card-field-wide" : ""}`}>
      <span className="jc-card-field-label">{label}</span>
      {isView ? <div className="jc-card-readonly">{displayValue(value as string | number | boolean | null | undefined)}</div> : control}
      {!isView && errors[errorKey] && <small className="jc-card-field-error" role="alert">{errors[errorKey]}</small>}
    </div>;
  }

  const section = (number: number, title: string, children: ReactNode) => <section className="jc-card-section">
    <header className="jc-card-section-heading"><span>{number}</span><h3>{title}</h3></header>
    <div className="jc-card-field-grid">{children}</div>
  </section>;

  return <div className="jc-modal-backdrop jc-card-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) void requestClose(); }}>
    <section className="jc-modal jc-card-modal" role="dialog" aria-modal="true" aria-labelledby="jc-modal-title">
      <header className="jc-card-modal-header">
        <span className="jc-card-modal-logo"><Image src="/images/logo.png" alt="" width={66} height={66} priority /></span>
        <div className="jc-card-modal-heading"><h2 id="jc-modal-title">{mode === "create" ? "Create Job Card" : mode === "edit" ? "Edit Job Card" : "View Job Card"}</h2><p>Victoria Apparel{" \u00B7 "}Job Card information</p></div>
        <span className="jc-card-modal-number">{card?.id ?? "Number generated when saved"}</span>
        <button type="button" className="jc-card-modal-close" onClick={() => void requestClose()} aria-label="Close Job Card form"><X size={23}/></button>
      </header>
      <form className="jc-card-modal-form" onSubmit={submit} noValidate>
        <div className="jc-card-modal-body">
          {errors.form && <p className="jc-card-form-error" role="alert">{errors.form}</p>}
          {section(1, "Job details", <>
            {field("Job Card Person *", "jobCardPerson", <select className="jc-card-input" required value={form.jobCardPersonId ?? ""} onChange={(event) => { const person = people.find((option) => String(option.id) === event.target.value); change("jobCardPersonId", person?.id ?? null); change("jobCardPerson", person?.name ?? ""); }} aria-label="Job Card Person" aria-invalid={!!errors.jobCardPersonId}><option value="">Select person</option>{people.map((person) => <option key={person.id} value={person.id} disabled={person.status !== "active" && person.id !== form.jobCardPersonId}>{person.name}{person.status === "inactive" ? " (Inactive)" : ""}</option>)}</select>, { value: form.jobCardPerson, errorKey: "jobCardPersonId" })}
            {field("Company *", "issuerCompanyCode", mode === "create" ? <select className="jc-card-input" required value={form.issuerCompanyCode} onChange={(event) => { const company = issuerCompanies.find((option) => option.code === event.target.value); change("issuerCompanyCode", company?.code ?? ""); change("issuerCompanyName", company?.name ?? ""); }} aria-label="Job Card company" aria-invalid={!!errors.issuerCompanyCode}><option value="">Select company</option>{issuerCompanies.map((company) => <option key={company.code} value={company.code}>{company.name} ({company.code})</option>)}</select> : <input className="jc-card-input" value={`${form.issuerCompanyName} (${form.issuerCompanyCode})`} readOnly aria-label="Job Card company"/>, { value: form.issuerCompanyName ? `${form.issuerCompanyName} (${form.issuerCompanyCode})` : "" })}
            {field("Client Company", "companyName", <input className="jc-card-input" value={form.companyName} onChange={(event) => change("companyName", event.target.value)} aria-label="Client Company" placeholder="Client company name"/>)}
            {field("Job Card Date", "cardDate", <input className="jc-card-input" type="date" value={form.cardDate} onChange={(event) => change("cardDate", event.target.value)} aria-label="Job Card Date" aria-invalid={!!errors.cardDate}/>, { value: isView ? formatCardDate(form.cardDate) : form.cardDate })}
            {field("Status", "status", <select className="jc-card-input" value={form.status} onChange={(event) => change("status", event.target.value as CardStatus)} aria-label="Status">{statuses.map((status) => <option key={status}>{status}</option>)}</select>)}
          </>)}
          {section(2, "Material & size", <>
            {field("Card / Paper", "paper", <input className="jc-card-input" value={form.paper} onChange={(event) => change("paper", event.target.value)} aria-label="Card / Paper" placeholder="Card or paper type" aria-invalid={!!errors.paper}/>, { wide: true })}
            {field("GSM", "gsm", <input className="jc-card-input" inputMode="numeric" value={form.gsm} onChange={(event) => change("gsm", event.target.value)} aria-label="GSM" placeholder="Paper weight"/>)}
            {field("Card Size", "cardSize", <input className="jc-card-input" value={form.cardSize} onChange={(event) => change("cardSize", event.target.value)} aria-label="Card Size" placeholder={"e.g. 2.3 \u00D7 3.6 in"} aria-invalid={!!errors.cardSize}/>, { value: form.cardSize })}
            {field("Tag Qty", "tagQuantity", <input className="jc-card-input" type="number" min="0" value={form.tagQuantity} onChange={(event) => change("tagQuantity", Number(event.target.value))} aria-label="Tag Qty" aria-invalid={!!errors.tagQuantity}/>)}
            {field("Label Quantity", "labelQuantity", <input className="jc-card-input" type="number" min="0" value={form.labelQuantity} onChange={(event) => change("labelQuantity", Number(event.target.value))} aria-label="Label Quantity" aria-invalid={!!errors.labelQuantity}/>)}
            {field("Sheet Qty", "sheetQuantity", <input className="jc-card-input" type="text" value={form.sheetQuantity} onChange={(event) => change("sheetQuantity", event.target.value)} aria-label="Sheet Qty" placeholder="Quantity or notes" aria-invalid={!!errors.sheetQuantity}/>)}
            {field("Cutting Size", "cuttingSize", <input className="jc-card-input" value={form.cuttingSize} onChange={(event) => change("cuttingSize", event.target.value)} aria-label="Cutting Size" placeholder="Cut sheet size"/>, { wide: true })}
            {field("Cutting Size Quantity", "cuttingSizeQuantity", <input className="jc-card-input" type="number" min="0" value={form.cuttingSizeQuantity} onChange={(event) => change("cuttingSizeQuantity", Number(event.target.value))} aria-label="Cutting Size Quantity" aria-invalid={!!errors.cuttingSizeQuantity}/>)}
            {field("Paper Label", "paperLabel", <input className="jc-card-input" value={form.paperLabel} onChange={(event) => change("paperLabel", event.target.value)} aria-label="Paper Label" placeholder="Optional material details"/>)}
            {field("Satin Label", "satinLabel", <input className="jc-card-input" value={form.satinLabel} onChange={(event) => change("satinLabel", event.target.value)} aria-label="Satin Label" placeholder="Optional material details"/>)}
            {field("PU Patch", "puPatch", <input className="jc-card-input" value={form.puPatch} onChange={(event) => change("puPatch", event.target.value)} aria-label="PU Patch" placeholder="Optional material details"/>)}
            {field("Tissue Paper", "tissuePaper", <input className="jc-card-input" value={form.tissuePaper} onChange={(event) => change("tissuePaper", event.target.value)} aria-label="Tissue Paper" placeholder="Optional material details"/>)}
            {field("In Lay Card", "inLayCard", <input className="jc-card-input" value={form.inLayCard} onChange={(event) => change("inLayCard", event.target.value)} aria-label="In Lay Card" placeholder="Optional material details"/>)}
            {field("Hang Tag", "hangTag", <input className="jc-card-input" value={form.hangTag} onChange={(event) => change("hangTag", event.target.value)} aria-label="Hang Tag" placeholder="Optional material details"/>)}
            {field("Thermel Sticker", "thermelSticker", <input className="jc-card-input" value={form.thermelSticker} onChange={(event) => change("thermelSticker", event.target.value)} aria-label="Thermel Sticker" placeholder="Optional material details"/>)}
          </>)}
          {section(3, "Printing", <>
            {field("Press Type", "press", <div className="jc-press-options" role="radiogroup" aria-label="Press Type">{presses.map((press) => <label className="jc-press-option" key={press}><input type="radio" name="job-card-press" value={press} checked={form.press === press} onChange={() => change("press", press)}/><span>{press}</span></label>)}</div>, { wide: true, value: form.press })}
            {field("Color", "color", <input className="jc-card-input" value={form.color} onChange={(event) => change("color", event.target.value)} aria-label="Color" placeholder="Print color"/>)}
            {field("Lamination", "lamination", <select className="jc-card-input" value={form.lamination} onChange={(event) => change("lamination", event.target.value)} aria-label="Lamination"><option value="">Select</option><option>Matt</option><option>Gloss</option><option>None</option></select>)}
            {field("Machine Man", "machineMan", <input className="jc-card-input" value={form.machineMan} onChange={(event) => change("machineMan", event.target.value)} aria-label="Machine Man" placeholder="Machine operator name"/>, { wide: true })}
          </>)}
          {section(4, "Finishing", <div className="jc-operation-grid jc-card-field-wide">
            {operations.filter((operation) => !isView || form[operation.key]).map((operation) => isView ? <div className="jc-operation-tile selected jc-operation-readonly" key={operation.key}><span className="jc-operation-mark" aria-hidden="true">{"\u2713"}</span><span>{operation.label}</span></div> : <label className={`jc-operation-tile${form[operation.key] ? " selected" : ""}`} key={operation.key}><input type="checkbox" checked={form[operation.key]} onChange={(event) => change(operation.key, event.target.checked)}/><span className="jc-operation-mark" aria-hidden="true">{form[operation.key] ? "\u2713" : ""}</span><span>{operation.label}</span></label>)}
            {isView && !operations.some((operation) => form[operation.key]) && <div className="jc-card-readonly">{"\u2014"}</div>}
          </div>)}
          {section(5, "Delivery & invoice", <>
            {field("DC Number", "dcNumber", <input className="jc-card-input" value={form.dcNumber} onChange={(event) => change("dcNumber", event.target.value)} aria-label="DC Number" placeholder="Challan number"/>)}
            {field("DC Qty", "dcQuantity", <input className="jc-card-input" type="number" min="0" value={form.dcQuantity} onChange={(event) => change("dcQuantity", Number(event.target.value))} aria-label="DC Qty"/>)}
            {field("Invoice Number", "invoiceNumber", <input className="jc-card-input" value={form.invoiceNumber} onChange={(event) => change("invoiceNumber", event.target.value)} aria-label="Invoice Number" placeholder="Invoice number"/>)}
            {field("Invoice Qty", "invoiceQuantity", <input className="jc-card-input" type="number" min="0" value={form.invoiceQuantity} onChange={(event) => change("invoiceQuantity", Number(event.target.value))} aria-label="Invoice Qty"/>)}
            {field("PO Number", "poNumber", <input className="jc-card-input" value={form.poNumber} onChange={(event) => change("poNumber", event.target.value)} aria-label="PO Number" placeholder="Purchase order number"/>)}
            {field("PO Quantity", "poQuantity", <input className="jc-card-input" type="number" min="0" step="1" value={form.poQuantity ?? ""} onChange={(event) => change("poQuantity", event.target.value === "" ? null : Number(event.target.value))} aria-label="PO Quantity"/>)}
            {field("Remarks", "remarks", <textarea className="jc-card-input jc-card-textarea" rows={3} maxLength={5000} value={form.remarks} onChange={(event) => change("remarks", event.target.value)} aria-label="Remarks" placeholder="Add job instructions or notes"/>, { wide: true })}
          </>)}
        </div>
        <footer className="jc-card-modal-footer"><span>* Required fields</span><div><button type="button" className="jc-button jc-button-muted" onClick={() => void requestClose()} disabled={loading}>{isView ? "Close" : "Cancel"}</button>{isView ? <button type="button" className="jc-button jc-button-primary" onClick={() => card && printCards([card], `Victoria-Apparel-${card.id}`)}><Printer size={16}/>Print Job Card</button> : <button type="submit" className="jc-button jc-button-primary" disabled={loading}>{loading ? <><span className="jc-spinner"/>{"Saving\u2026"}</> : mode === "edit" ? "Save changes" : "Create Job Card"}</button>}</div></footer>
      </form>
    </section>
  </div>;
}
export default function JobCardsPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { confirm, toast } = useFeedback();
  const [cards, setCards] = useState<JobCardListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ total: 0, inProgress: 0, completed: 0 });
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState(false);
  const [pageCount, setPageCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("cardDate");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<{ card?: CardInfo } | null>(null);
  const [details, setDetails] = useState<CardInfo | null>(null);
  const [people, setPeople] = useState<PersonOption[]>([]);

  useEffect(() => {
    let current = true;
    async function loadPeople() {
      const result: PersonOption[] = [];
      let pageNumber = 1;
      let lastPage = 1;
      do {
        const pageResult = await jobCardRequest<{ data: PersonOption[]; meta: { last_page: number } }>(`/job-card-persons?status=active&per_page=100&page=${pageNumber}&sort_by=name&sort_direction=asc`);
        result.push(...pageResult.data);
        lastPage = pageResult.meta.last_page;
        pageNumber += 1;
      } while (pageNumber <= lastPage);
      if (current) setPeople(result);
    }
    void loadPeople()
      .catch((error: unknown) => { if (current) toast({ kind: "error", title: "Could not load Job Card Persons", message: error instanceof Error ? error.message : "Please retry." }); });
    return () => { current = false; };
  }, [toast]);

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
        const inProgress = new URLSearchParams({ per_page: "1", status: "In Progress" });
        const completed = new URLSearchParams({ per_page: "1", status: "Completed" });
        const [allResult, inProgressResult, completedResult] = await Promise.all([
          jobCardRequest<JobCardPageResponse>(`/job-cards?${base}`),
          jobCardRequest<JobCardPageResponse>(`/job-cards?${inProgress}`),
          jobCardRequest<JobCardPageResponse>(`/job-cards?${completed}`),
        ]);
        if (current) {
          setSummary({
            total: allResult.meta.total,
            inProgress: inProgressResult.meta.total,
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
  const downloadIndividual = useCallback(async (card: JobCardListItem) => {
    try {
      const fullCard = await fetchJobCardDetails(card.id);
      printCards([fullCard], `Victoria-Apparel-${card.id}`);
    } catch (error) { toast({ kind: "error", title: "Could not load Job Card", message: error instanceof Error ? error.message : "Please retry." }); }
  }, [toast]);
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
      if (!matchingRows.length) { toast({ kind: "warning", title: "No Job Cards found", message: `No cards were found from ${dateFrom} through ${dateTo}.` }); return; }
      const exported = await fetchJobCardDetailsForExport(matchingRows);
      toast({ kind: "success", title: "Job Cards ready to print", message: `${exported.length} cards were prepared for printing.` });
      printCards(exported, `Victoria-Apparel-Job-Cards-${dateFrom}-to-${dateTo}`);
    } catch (error) { toast({ kind: "error", title: "Could not prepare Job Cards", message: error instanceof Error ? error.message : "Please retry." }); }
  }
  async function saveCard(value: CardForm, recordId?: string) {
    const path = recordId ? `/job-cards/${encodeURIComponent(recordId)}` : "/job-cards";
    const payload = JSON.stringify(recordId
      ? { ...value, issuerCompanyName: undefined, issuerCompanyCode: undefined }
      : { ...value, issuerCompanyName: undefined });
    const result = await jobCardRequest<{ data: CardInfo }>(path, { method: recordId ? "PUT" : "POST", body: payload });
    toast({ kind: "success", title: recordId ? "Job Card updated" : "Job Card created", message: recordId ? `${recordId} was updated successfully.` : `${result.data.id} was saved successfully.` });
    setSummaryLoading(true);
    setSummaryError(false);
    setPage(1);
    setReload((current) => current + 1);
  }
  async function removeCard(card: JobCardListItem) {
    await confirm({
      title: "Delete Job Card?",
      message: `${card.id} will be removed from the active Job Cards register. Its historical record will be retained.`,
      confirmLabel: "Delete",
      destructive: true,
      errorTitle: "Could not delete Job Card",
      onConfirm: async () => {
      await jobCardRequest(`/job-cards/${encodeURIComponent(card.id)}`, { method: "DELETE" });
      toast({ kind: "success", title: "Job Card deleted", message: `${card.id} was removed from the active register.` });
      setSummaryLoading(true);
      setSummaryError(false);
      setPage((current) => Math.max(1, current - (cards.length === 1 && current > 1 ? 1 : 0)));
      setReload((current) => current + 1);
      },
    });
  }
  const viewCard = useCallback(async (card: JobCardListItem) => {
    try {
      setDetails(await fetchJobCardDetails(card.id));
    } catch (error) { toast({ kind: "error", title: "Could not load Job Card", message: error instanceof Error ? error.message : "Please retry." }); }
  }, [toast]);
  useEffect(() => {
    const viewId = searchParams.get("view");
    const printId = searchParams.get("print");
    if (!viewId && !printId) return;
    const params = new URLSearchParams(searchParams.toString());
    params.delete("view"); params.delete("print");
    router.replace(`${pathname}${params.size ? `?${params}` : ""}`, { scroll: false });
    const row: JobCardListItem = { id: viewId ?? printId ?? "", jobCardPerson: "", companyName: "", issuerCompanyName: "Victoria Apparel", issuerCompanyCode: "VA", cardDate: "", status: "Pending", dcNumber: "", invoiceNumber: "", poNumber: "", poQuantity: null };
    const timer = window.setTimeout(() => {
      if (viewId) void viewCard(row);
      if (printId) void downloadIndividual(row);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [downloadIndividual, pathname, router, searchParams, viewCard]);
  useEffect(() => {
    const personId = searchParams.get("person_download");
    if (!personId) return;
    const dateFrom = searchParams.get("date_from") ?? "";
    const dateTo = searchParams.get("date_to") ?? "";
    const personSearch = searchParams.get("person_search") ?? "";
    const params = new URLSearchParams(searchParams.toString());
    params.delete("person_download"); params.delete("date_from"); params.delete("date_to"); params.delete("person_search");
    router.replace(`${pathname}${params.size ? `?${params}` : ""}`, { scroll: false });
    void (async () => {
      try {
        const rows: { id: string }[] = [];
        let exportPage = 1;
        let lastPage = 1;
        do {
          const query = new URLSearchParams({ per_page: "100", page: String(exportPage), sort_by: "cardDate", sort_direction: "asc" });
          if (dateFrom) query.set("date_from", dateFrom);
          if (dateTo) query.set("date_to", dateTo);
          if (personSearch) query.set("search", personSearch);
          const result = await jobCardRequest<JobCardPageResponse>(`/job-card-persons/${encodeURIComponent(personId)}/job-cards?${query}`);
          rows.push(...result.data.map(({ id }) => ({ id })));
          lastPage = result.meta.last_page;
          exportPage += 1;
        } while (exportPage <= lastPage);
        if (!rows.length) {
          toast({ kind: "warning", title: "No Job Cards found", message: "No cards for this person matched the selected date range." });
          return;
        }
        const exported = await fetchJobCardDetailsForExport(rows);
        toast({ kind: "success", title: "Job Cards ready to print", message: `${exported.length} cards for this person were prepared.` });
        printCards(exported, `Victoria-Apparel-Person-${personId}-${dateFrom || "all"}-to-${dateTo || "all"}`);
      } catch (error) {
        toast({ kind: "error", title: "Could not prepare Job Cards", message: error instanceof Error ? error.message : "Please retry." });
      }
    })();
  }, [pathname, router, searchParams, toast]);
  async function editCard(card: JobCardListItem) {
    try {
      setEditor({ card: await fetchJobCardDetails(card.id) });
    } catch (error) { toast({ kind: "error", title: "Could not edit Job Card", message: error instanceof Error ? error.message : "Please retry." }); }
  }
  function clearSearch() {
    setSearch(""); setGlobalSearch(""); setStatusFilter("All statuses"); setPage(1);
    setDateFrom(""); setDateTo("");
    window.dispatchEvent(new CustomEvent(JOB_SEARCH_EVENT, { detail: "" }));
  }
  const sortButton = (label: string, key: SortKey) => <button className="jc-sort-button" type="button" onClick={() => sortBy(key)}>{label}<ChevronDown size={13} className={sortKey === key && sortDirection === "asc" ? "sort-ascending" : ""}/></button>;

  return <main className="job-page">
    <div className="job-page-heading"><div><span className="jc-kicker">VICTORIA APPAREL</span><h1>Job Cards</h1><p>Card information register</p></div><button type="button" className="jc-button jc-button-primary" onClick={() => setEditor({})}><Plus size={17}/>Create Job Card</button></div>
    {loadError && <div className="jc-demo-banner" role="alert"><span className="jc-demo-dot"/><p><b>Could not load job cards.</b> {loadError}</p><button className="jc-clear-button" type="button" onClick={() => setReload((current) => current + 1)}>Retry</button></div>}
    <section className="jc-summary-grid" aria-label="Job card totals">
      <article className="jc-summary-card"><span>Total</span><strong>{summaryError ? "—" : summaryLoading ? "…" : summary.total}</strong></article>
      <article className="jc-summary-card"><span>In Progress</span><strong>{summaryError ? "—" : summaryLoading ? "…" : summary.inProgress}</strong></article>
      <article className="jc-summary-card"><span>Completed</span><strong>{summaryError ? "—" : summaryLoading ? "…" : summary.completed}</strong></article>
    </section>
    <section className="jc-table-panel">
      <div className="jc-filters jc-toolbar">
        <label className="jc-search"><Search size={15}/><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search card information" aria-label="Search card information"/>{search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search"><X size={14}/></button>}</label>
        <label className="jc-select-wrap"><span>Status</span><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option>All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}</select><ChevronDown size={14}/></label>
        <button className={`jc-filter-toggle${filtersOpen ? " active" : ""}`} type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((value) => !value)}><SlidersHorizontal size={14}/><span>Filters</span>{(dateFrom || dateTo) && <i/>}<ChevronDown size={13}/></button>
      </div>
      {filtersOpen && <div className="jc-advanced-filters" aria-label="Advanced date filters">
        <div className="jc-advanced-copy"><span>DATE RANGE</span><small>Filter Job Cards or export a period</small></div>
        <CalendarDatePicker label="From" value={dateFrom} max={dateTo || undefined} onChange={setDateFrom}/>
        <CalendarDatePicker label="To" value={dateTo} min={dateFrom || undefined} onChange={setDateTo}/>
        <button className="jc-clear-button" type="button" onClick={clearSearch}>Clear all</button>
        <button className="jc-button jc-button-primary jc-period-download" type="button" title="Exports all job cards in the date range" aria-label="Download all job cards in the selected date range as PDF" disabled={!dateFrom || !dateTo || dateFrom > dateTo || loading} onClick={downloadPeriodCards}><Download size={15}/>Download PDF</button>
      </div>}
      <div className="jc-table-scroll">
        <table className="jc-table">
          <thead><tr>
            <th>{sortButton("Job Card No.", "id")}</th><th>{sortButton("Job Card Person", "jobCardPerson")}</th><th>{sortButton("Company", "issuerCompanyName")}</th><th>{sortButton("Client Company", "companyName")}</th><th>{sortButton("Job Card Date", "cardDate")}</th>
            <th>{sortButton("Status", "status")}</th><th>Actions</th>
          </tr></thead>
          <tbody>{cards.map((card) => <tr key={card.id}>
            <td><b className="jc-number">{card.id}</b></td><td>{card.jobCardPerson || "—"}</td><td>{card.issuerCompanyName} ({card.issuerCompanyCode})</td><td>{card.companyName || "—"}</td><td>{formatCardDate(card.cardDate)}</td>
            <td><span className={`jc-status status-${card.status.toLowerCase().replaceAll(" ", "-")}`}>{card.status}</span></td>
            <td><ActionButtons label={card.id} onView={() => void viewCard(card)} onDownload={() => void downloadIndividual(card)} onEdit={() => void editCard(card)} onDelete={() => void removeCard(card)} /></td>
          </tr>)}</tbody>
        </table>
        {!loading && !cards.length && <div className="jc-empty"><Search size={21}/><b>{search || globalSearch || statusFilter !== "All statuses" ? "No job cards match your filters. Try adjusting them or clear all filters." : "No job cards yet. Create a job card to get started."}</b>{(search || globalSearch || statusFilter !== "All statuses") && <button type="button" onClick={clearSearch}>Clear filters</button>}</div>}
        {loading && <div className="jc-empty" role="status"><span className="jc-spinner"/>Loading job cards…</div>}
      </div>
      <footer className="jc-table-footer"><span>Showing <b>{total ? (page - 1) * 15 + 1 : 0}–{Math.min(page * 15, total)}</b> of <b>{total}</b> job cards</span><div className="jc-pagination"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} aria-label="Previous page"><ChevronLeft size={15}/></button><span>Page <b>{page}</b> of <b>{pageCount}</b></span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => Math.min(pageCount, value + 1))} aria-label="Next page"><ChevronRight size={15}/></button></div></footer>
    </section>
    {editor && <JobCardModal mode={editor.card ? "edit" : "create"} card={editor.card} people={editor.card?.jobCardPersonId && !people.some((person) => person.id === editor.card?.jobCardPersonId) ? [...people, { id: editor.card.jobCardPersonId, name: editor.card.jobCardPerson, status: editor.card.jobCardPersonStatus ?? "active" }] : people} onClose={() => setEditor(null)} onSave={saveCard} />} {details && <JobCardModal mode="view" card={details} people={people} onClose={() => setDetails(null)} onSave={saveCard} />}
  </main>;
}




