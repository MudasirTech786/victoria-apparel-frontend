"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { useFeedback } from "@/components/feedback/FeedbackProvider";
import ActionButtons from "@/components/job-cards/ActionButtons";

type Person = { id: number; name: string; status: "active" | "inactive"; jobCardCount: number };
type PageResult = { data: Person[]; meta: { current_page: number; per_page: number; total: number; last_page: number } };
const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!apiBase) throw new Error("The API address is not configured.");
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");
  const method = (init.method ?? "GET").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = await fetch(`${apiBase}/sanctum/csrf-cookie`, { credentials: "include", headers: { Accept: "application/json" } });
    if (!csrf.ok) throw new Error("Could not initialize a secure API session.");
    const token = document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith("XSRF-TOKEN="))?.slice("XSRF-TOKEN=".length);
    if (token) headers.set("X-XSRF-TOKEN", decodeURIComponent(token));
  }
  let response: Response;
  try { response = await fetch(`${apiBase}/api${path}`, { ...init, method, headers, credentials: "include" }); }
  catch { throw new Error("The Job Card Persons API could not be reached."); }
  const body = await response.json().catch(() => ({})) as { message?: string; errors?: Record<string, string[]> };
  if (!response.ok) throw new Error(body.errors ? Object.values(body.errors).flat()[0] : body.message ?? `Request failed (${response.status}).`);
  return body as T;
}

export default function JobCardPersonsPage() {
  const router = useRouter();
  const { confirm, toast } = useFeedback();
  const [people, setPeople] = useState<Person[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Person | "new" | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let current = true;
    const timer = window.setTimeout(() => {
      const query = new URLSearchParams({ page: String(page), per_page: "15", sort_by: "name", sort_direction: "asc" });
      if (search.trim()) query.set("search", search.trim());
      if (status !== "all") query.set("status", status);
      setLoading(true);
      request<PageResult>(`/job-card-persons?${query}`).then((result) => {
        if (!current) return;
        setPeople(result.data); setTotal(result.meta.total); setPageCount(Math.max(1, result.meta.last_page)); setError("");
      }).catch((cause: unknown) => { if (current) { setError(cause instanceof Error ? cause.message : "Could not load people."); setPeople([]); } })
        .finally(() => { if (current) setLoading(false); });
    }, 220);
    return () => { current = false; window.clearTimeout(timer); };
  }, [page, search, status, reload]);

  async function changeStatus(person: Person) {
    try {
      const nextStatus = person.status === "active" ? "inactive" : "active";
      await request(`/job-card-persons/${person.id}`, { method: "PATCH", body: JSON.stringify({ status: nextStatus }) });
      toast({ kind: "success", title: "Person status updated", message: `${person.name} is now ${nextStatus}.` }); setReload((value) => value + 1);
    } catch (cause) { toast({ kind: "error", title: "Could not update person", message: cause instanceof Error ? cause.message : "Please retry." }); }
  }

  async function deletePerson(person: Person) {
    await confirm({
      title: "Delete Job Card Person?",
      message: `${person.name} will be removed from the active directory. This cannot be undone.`,
      confirmLabel: "Delete",
      destructive: true,
      errorTitle: "Could not delete person",
      onConfirm: async () => {
      await request(`/job-card-persons/${person.id}`, { method: "DELETE" });
      toast({ kind: "success", title: "Person deleted", message: `${person.name} was removed from the directory.` }); setReload((value) => value + 1);
      },
    });
  }

  return <main className="job-page person-page">
    <div className="job-page-heading"><div><span className="jc-kicker">VICTORIA APPAREL</span><h1>Job Card Persons</h1><p>Manage the people assigned to job cards</p></div><button type="button" className="jc-button jc-button-primary" onClick={() => setEditor("new")}><Plus size={17}/>Add Person</button></div>
    {error && <div className="jc-demo-banner" role="alert"><span className="jc-demo-dot"/><p><b>Could not load people.</b> {error}</p><button className="jc-clear-button" type="button" onClick={() => setReload((value) => value + 1)}>Retry</button></div>}
    <section className="jc-table-panel">
      <div className="jc-filters jc-toolbar person-toolbar"><label className="jc-search"><Search size={15}/><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by name" aria-label="Search Job Card Persons"/>{search && <button type="button" onClick={() => setSearch("")} aria-label="Clear search"><X size={14}/></button>}</label><button className={`jc-filter-toggle${filtersOpen ? " active" : ""}`} type="button" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((value) => !value)}><SlidersHorizontal size={14}/><span>Filters</span>{status !== "all" && <i/>}<ChevronDown size={13}/></button></div>
      {filtersOpen && <div className="jc-advanced-filters person-advanced-filters"><div className="jc-advanced-copy"><span>DIRECTORY FILTERS</span><small>Choose which people to show</small></div><label className="jc-select-wrap"><span>Status</span><select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="all">All people</option><option value="active">Active</option><option value="inactive">Inactive</option></select><ChevronDown size={14}/></label><button className="jc-clear-button" type="button" onClick={() => { setSearch(""); setStatus("all"); setPage(1); }}>Clear all</button></div>}
      <div className="jc-table-scroll"><table className="jc-table person-table"><thead><tr><th>Person Name</th><th>Status</th><th>Job Cards</th><th>Actions</th></tr></thead><tbody>{people.map((person) => <tr key={person.id}><td><Link className="jc-number" href={`/job-card-persons/${person.id}`}>{person.name}</Link></td><td><span className={`jc-status ${person.status === "active" ? "status-completed" : "status-on-hold"}`}>{person.status === "active" ? "Active" : "Inactive"}</span></td><td>{person.jobCardCount}</td><td><ActionButtons label={person.name} onView={() => router.push(`/job-card-persons/${person.id}`)} onStatus={() => void changeStatus(person)} statusLabel={person.status === "active" ? "Deactivate" : "Activate"} onEdit={() => setEditor(person)} onDelete={() => void deletePerson(person)} /></td></tr>)}</tbody></table>{!loading && !people.length && <div className="jc-empty"><Search size={21}/><b>{search ? "No people match your search." : "No Job Card Persons found."}</b></div>}{loading && <div className="jc-empty" role="status"><span className="jc-spinner"/>Loading people…</div>}</div>
      <footer className="jc-table-footer"><span>Showing <b>{total ? (page - 1) * 15 + 1 : 0}–{Math.min(page * 15, total)}</b> of <b>{total}</b> people</span><div className="jc-pagination"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)} aria-label="Previous page"><ChevronLeft size={15}/></button><span>Page <b>{page}</b> of <b>{pageCount}</b></span><button type="button" disabled={page >= pageCount || loading} onClick={() => setPage((value) => value + 1)} aria-label="Next page"><ChevronRight size={15}/></button></div></footer>
    </section>
    {editor && <PersonEditor person={editor === "new" ? null : editor} onClose={() => setEditor(null)} onSaved={(message) => { setEditor(null); toast({ kind: "success", title: editor === "new" ? "Person added" : "Person updated", message }); setPage(1); setReload((value) => value + 1); }}/ >}
  </main>;
}

function PersonEditor({ person, onClose, onSaved }: { person: Person | null; onClose: () => void; onSaved: (message: string) => void }) {
  const { toast } = useFeedback();
  const [name, setName] = useState(person?.name ?? "");
  const [status, setStatus] = useState<Person["status"]>(person?.status ?? "active");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSaving(true);
    try {
      await request(person ? `/job-card-persons/${person.id}` : "/job-card-persons", { method: person ? "PUT" : "POST", body: JSON.stringify({ name: name.trim(), status }) });
      onSaved(person ? "Person updated successfully." : "Person added successfully.");
    } catch (cause) { const message = cause instanceof Error ? cause.message : "Could not save this person."; setError(message); toast({ kind: "error", title: "Could not save person", message }); }
    finally { setSaving(false); }
  }
  return <div className="jc-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className="jc-modal person-editor" role="dialog" aria-modal="true" aria-labelledby="person-editor-title"><header className="jc-modal-head"><div><span className="jc-kicker">JOB CARD PERSON</span><h2 id="person-editor-title">{person ? "Edit Person" : "Add Person"}</h2><p>Person names must be unique among active records.</p></div><button type="button" className="jc-icon-button" onClick={onClose} aria-label="Close form"><X size={18}/></button></header><form onSubmit={submit}><label className="jc-form-field"><span>Person Name</span><input autoFocus required maxLength={255} value={name} onChange={(event) => setName(event.target.value)} placeholder="Enter person's name"/></label><label className="jc-form-field"><span>Status</span><select value={status} onChange={(event) => setStatus(event.target.value as Person["status"])}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>{error && <p className="jc-error" role="alert">{error}</p>}<footer className="jc-modal-actions"><button type="button" className="jc-button jc-button-muted" onClick={onClose} disabled={saving}>Cancel</button><button type="submit" className="jc-button jc-button-primary" disabled={saving}>{saving ? "Saving…" : "Save Person"}</button></footer></form></section></div>;
}
