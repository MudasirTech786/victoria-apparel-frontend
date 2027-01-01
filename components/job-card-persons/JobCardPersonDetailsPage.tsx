"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Download, Search, SlidersHorizontal } from "lucide-react";
import ActionButtons from "@/components/job-cards/ActionButtons";
import GoBackButton from "@/components/navigation/GoBackButton";
import CalendarDatePicker from "@/components/inputs/CalendarDatePicker";

type Person = { id: number; name: string; status: "active" | "inactive"; jobCardCount: number };
type CardRow = { id: string; cardDate: string; companyName: string; issuerCompanyName: string; issuerCompanyCode: string; tagQuantity: number; status: string };
type PageResult<T> = { data: T[]; meta: { current_page: number; per_page: number; total: number; last_page: number } };
const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

async function request<T>(path: string): Promise<T> {
  if (!apiBase) throw new Error("The API address is not configured.");
  let response: Response;
  try { response = await fetch(`${apiBase}/api${path}`, { credentials: "include", headers: { Accept: "application/json" } }); }
  catch { throw new Error("The Job Card Persons API could not be reached."); }
  const body = await response.json().catch(() => ({})) as { message?: string };
  if (!response.ok) throw new Error(body.message ?? `Request failed (${response.status}).`);
  return body as T;
}

function formatDate(value: string) {
  const [year, month, day] = value.split("-");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${day} ${months[Number(month) - 1] ?? ""} ${year}`;
}

export default function JobCardPersonDetailsPage({ personId }: { personId: string }) {
  const router = useRouter();
  const [person, setPerson] = useState<Person | null>(null);
  const [cards, setCards] = useState<CardRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(page), per_page: "15", sort_by: "cardDate", sort_direction: sortDirection });
        if (search.trim()) params.set("search", search.trim());
        if (dateFrom) params.set("date_from", dateFrom);
        if (dateTo) params.set("date_to", dateTo);
        const [personResult, cardsResult] = await Promise.all([
          request<{ data: Person }>(`/job-card-persons/${encodeURIComponent(personId)}`),
          request<PageResult<CardRow>>(`/job-card-persons/${encodeURIComponent(personId)}/job-cards?${params}`),
        ]);
        if (!current) return;
        setPerson(personResult.data); setCards(cardsResult.data); setTotal(cardsResult.meta.total); setPageCount(Math.max(1, cardsResult.meta.last_page)); setError("");
      } catch (cause) { if (current) { setError(cause instanceof Error ? cause.message : "Could not load Job Card history."); setCards([]); setTotal(0); } }
      finally { if (current) setLoading(false); }
    }, 180);
    return () => { current = false; window.clearTimeout(timer); };
  }, [personId, page, search, dateFrom, dateTo, sortDirection]);

  return <main className="job-page person-page"><div className="person-back"><GoBackButton fallbackHref="/job-card-persons" destinationLabel="Job Card Persons" /></div>
    <div className="job-page-heading"><div><span className="jc-kicker">PERSON DETAILS</span><h1>{person?.name ?? "Job Card Person"}</h1><p>Job Card assignment history</p></div>{person && <span className={`jc-status ${person.status === "active" ? "status-completed" : "status-on-hold"}`}>{person.status === "active" ? "Active" : "Inactive"}</span>}</div>
    {error && <div className="jc-demo-banner" role="alert"><span className="jc-demo-dot"/><p><b>Could not load person history.</b> {error}</p></div>}
    <section className="jc-summary-grid person-summary"><article className="jc-summary-card"><span>Total associated Job Cards</span><strong>{person?.jobCardCount ?? "—"}</strong></article><article className="jc-summary-card"><span>Matching Job Cards</span><strong>{total}</strong></article><article className="jc-summary-card"><span>Directory status</span><strong className="person-status-value">{person ? (person.status === "active" ? "Active" : "Inactive") : "—"}</strong></article></section>
    <section className="jc-table-panel"><div className="jc-table-heading"><div><h2>Job Card History</h2><p>Historical cards remain available when a person is inactive.</p></div><span className="jc-count-pill">{total} records</span></div>
      <div className="jc-filters jc-toolbar person-toolbar"><label className="jc-search"><Search size={15}/><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Job Card number or client" aria-label="Search Job Card number or client"/></label><button className={`jc-filter-toggle${filtersOpen ? " active" : ""}`} type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((value) => !value)}><SlidersHorizontal size={14}/><span>Filters</span>{(dateFrom || dateTo) && <i/>}<ChevronDown size={13}/></button></div>
      {filtersOpen && <div className="jc-advanced-filters person-advanced-filters"><div className="jc-advanced-copy"><span>DATE RANGE</span><small>Filter this person’s Job Card history</small></div><CalendarDatePicker label="From" value={dateFrom} max={dateTo || undefined} onChange={(value) => { setDateFrom(value); setPage(1); }}/><CalendarDatePicker label="To" value={dateTo} min={dateFrom || undefined} onChange={(value) => { setDateTo(value); setPage(1); }}/><button className="jc-clear-button" type="button" onClick={() => { setSearch(""); setDateFrom(""); setDateTo(""); setPage(1); }}>Clear all</button><button className="jc-button jc-button-primary jc-period-download" type="button" disabled={!dateFrom || !dateTo || dateFrom > dateTo || loading} onClick={() => { const params = new URLSearchParams({ person_download: personId, date_from: dateFrom, date_to: dateTo }); if (search.trim()) params.set("person_search", search.trim()); router.push(`/job-cards?${params}`); }}><Download size={15}/>Download PDF</button></div>}
      <div className="jc-table-scroll"><table className="jc-table person-history-table"><thead><tr><th><button type="button" className="jc-sort-button" onClick={() => setSortDirection((value) => value === "asc" ? "desc" : "asc")}>Job Card Number <ChevronDown size={13} className={sortDirection === "asc" ? "sort-ascending" : ""}/></button></th><th>Company</th><th>Card Date</th><th>Client</th><th>Quantity</th><th>Status</th><th>Actions</th></tr></thead><tbody>{cards.map((card) => <tr key={card.id}><td><b className="jc-number">{card.id}</b></td><td>{card.issuerCompanyName} ({card.issuerCompanyCode})</td><td>{formatDate(card.cardDate)}</td><td>{card.companyName || "—"}</td><td>{new Intl.NumberFormat("en").format(card.tagQuantity)}</td><td><span className={`jc-status status-${card.status.toLowerCase().replaceAll(" ", "-")}`}>{card.status}</span></td><td><ActionButtons label={card.id} onView={() => router.push(`/job-cards?view=${encodeURIComponent(card.id)}`)} onDownload={() => router.push(`/job-cards?print=${encodeURIComponent(card.id)}`)} /></td></tr>)}</tbody></table>{!loading && !cards.length && <div className="jc-empty"><Search size={21}/><b>No Job Cards match these filters.</b></div>}{loading && <div className="jc-empty" role="status"><span className="jc-spinner"/>Loading Job Card history…</div>}</div>
      <footer className="jc-table-footer"><span>Showing <b>{total ? (page - 1) * 15 + 1 : 0}–{Math.min(page * 15, total)}</b> of <b>{total}</b> Job Cards</span><div className="jc-pagination"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} aria-label="Previous page"><ChevronLeft size={15}/></button><span>Page <b>{page}</b> of <b>{pageCount}</b></span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)} aria-label="Next page"><ChevronRight size={15}/></button></div></footer>
    </section>
  </main>;
}
