"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Factory,
  FileText,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import CalendarDatePicker from "@/components/inputs/CalendarDatePicker";

const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
type Company = {
  code: string;
  name: string;
  total: number;
  inProgress: number;
  completed: number;
  pending: number;
};
type Card = {
  id: string;
  companyName: string;
  issuerCompanyName: string;
  issuerCompanyCode: string;
  jobCardPerson: string;
  cardDate: string;
  status: string;
};
type DashboardData = {
  stats: {
    total: number;
    inProgress: number;
    completed: number;
    pending: number;
    today: number;
    month: number;
  };
  statuses: { name: string; total: number }[];
  companies: Company[];
  monthly: { month: string; total: number }[];
  recent: Card[];
  alerts: {
    type: string;
    id: string;
    company: string;
    status: string;
    cardDate: string;
  }[];
};
const initial: DashboardData = {
  stats: {
    total: 0,
    inProgress: 0,
    completed: 0,
    pending: 0,
    today: 0,
    month: 0,
  },
  statuses: [],
  companies: [],
  monthly: [],
  recent: [],
  alerts: [],
};

export default function DashboardPageClient() {
  const [data, setData] = useState(initial);
  const [period, setPeriod] = useState("month");
  const [company, setCompany] = useState("");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [userName, setUserName] = useState("there");
  useEffect(() => {
    let current = true;
    const params = new URLSearchParams({ period });
    if (company) params.set("company", company);
    if (period === "custom" && custom.from && custom.to) {
      params.set("date_from", custom.from);
      params.set("date_to", custom.to);
    }
    fetch(`${apiBase}/api/dashboard?${params}`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        if (!response.ok)
          throw new Error("Dashboard data could not be loaded.");
        return response.json();
      })
      .then((result: { data: DashboardData }) => {
        if (current) setData(result.data);
      })
      .catch((reason: unknown) => {
        if (current)
          setError(
            reason instanceof Error
              ? reason.message
              : "Dashboard data could not be loaded.",
          );
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [period, company, custom.from, custom.to, refreshKey]);
  useEffect(() => {
    fetch(`${apiBase}/api/user`, {
      credentials: "include",
      headers: { Accept: "application/json" },
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((result: { user?: { name?: string } } | null) => {
        if (result?.user?.name) setUserName(result.user.name.split(" ")[0]);
      })
      .catch(() => undefined);
  }, []);
  const cards = [
    {
      title: "Total Job Cards",
      value: data.stats.total,
      icon: FileText,
      filter: "",
      note: "Across selected period",
    },
    {
      title: "In Progress",
      value: data.stats.inProgress,
      icon: Activity,
      filter: "In Progress",
      note: "Active production",
    },
    {
      title: "Completed",
      value: data.stats.completed,
      icon: CheckCircle2,
      filter: "Completed",
      note: "Closed work orders",
    },
    {
      title: "Pending",
      value: data.stats.pending,
      icon: Clock3,
      filter: "Pending",
      note: "Awaiting production",
    },
    {
      title: "Created Today",
      value: data.stats.today,
      icon: CalendarDays,
      filter: "",
      note: "New work orders",
    },
    {
      title: "This Month",
      value: data.stats.month,
      icon: BriefcaseBusiness,
      filter: "",
      note: "Month to date",
    },
  ];
  const barMaximum = Math.max(1, ...data.monthly.map((item) => item.total));
  const statusTotal = Math.max(
    1,
    data.statuses.reduce((total, item) => total + item.total, 0),
  );
  const statusStops = data.statuses
    .reduce<{ stops: string[]; offset: number }>(
      (result, item, index) => {
        const colors = ["#70243f", "#bd9a59", "#4c7661", "#a99384"];
        const start = result.offset;
        const end = start + (item.total / statusTotal) * 100;
        result.stops.push(`${colors[index % colors.length]} ${start}% ${end}%`);
        result.offset = end;
        return result;
      },
      { stops: [], offset: 0 },
    )
    .stops.join(", ");
  const monthlyPoints = data.monthly
    .map(
      (item, index) =>
        `${data.monthly.length < 2 ? 50 : (index / (data.monthly.length - 1)) * 100},${94 - (item.total / barMaximum) * 76}`,
    )
    .join(" ");
  const today = new Intl.DateTimeFormat("en", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
  return (
    <main className="erp-dashboard">
      <header className="dash-heading">
        <div className="dash-welcome">
          <span className="dash-eyebrow">
            VICTORIA APPAREL <i /> OPERATIONS OVERVIEW
          </span>
          <h1>Good day, {userName}</h1>
          <p>
            Your production activity, company performance and job card status in
            one place.
          </p>
          <span className="dash-current-date">
            <CalendarDays size={14} />
            {today}
          </span>
        </div>
        <div className="dash-toolbar">
          <div className="dash-filters">
            <label>
              <span>PERIOD</span>
              <select
                aria-label="Date period"
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
              >
                <option value="today">Today</option>
                <option value="week">This Week</option>
                <option value="month">This Month</option>
                <option value="year">This Year</option>
                <option value="custom">Custom Range</option>
              </select>
            </label>
            <label>
              <span>COMPANY</span>
              <select
                aria-label="Company"
                value={company}
                onChange={(event) => setCompany(event.target.value)}
              >
                <option value="">All Companies</option>
                {data.companies.map((item) => (
                  <option key={item.code} value={item.code}>
                    {item.name} ({item.code})
                  </option>
                ))}
              </select>
            </label>
            {period === "custom" && (
              <>
                <CalendarDatePicker label="From" value={custom.from} max={custom.to || undefined} onChange={(value) => setCustom({ ...custom, from: value })}/>
                <CalendarDatePicker label="To" value={custom.to} min={custom.from || undefined} onChange={(value) => setCustom({ ...custom, to: value })}/>
              </>
            )}
          </div>
          <button
            className="dash-refresh"
            type="button"
            onClick={() => {
              setLoading(true);
              setRefreshKey((value) => value + 1);
            }}
            aria-label="Refresh dashboard"
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>
        </div>
      </header>
      {error && (
        <div className="dash-error" role="alert">
          {error}{" "}
          <button onClick={() => setPeriod((value) => value)}>
            Retry <RefreshCw size={14} />
          </button>
        </div>
      )}
      <section className="dash-stat-grid" aria-label="Job Card statistics">
        {cards.map(({ title, value, icon: Icon, filter, note }, index) => (
          <Link
            key={title}
            href={`/job-cards${filter ? `?status=${encodeURIComponent(filter)}` : ""}`}
            className={`dash-stat-card dash-stat-${index}`}
          >
            <span className="dash-kpi-top">
              <span className="dash-stat-icon">
                <Icon size={16} />
              </span>
              {index === 0 && (
                <span className="dash-kpi-trend">
                  <TrendingUp size={13} /> Live
                </span>
              )}
            </span>
            <span className="dash-stat-title">{title}</span>
            <strong>{loading ? "—" : value.toLocaleString()}</strong>
            <span className="dash-stat-foot">
              {note}
              <ArrowUpRight size={13} />
            </span>
          </Link>
        ))}
      </section>
      <section className="dash-panel dash-company-panel">
        <div className="dash-section-heading">
          <div>
            <span className="dash-eyebrow">WORKLOAD BY ISSUER</span>
            <h2>Company performance</h2>
          </div>
          <span className="dash-period-note">
            {period === "custom" ? "Custom range" : `Current ${period}`}
          </span>
        </div>
        <div className="dash-company-grid">
          {data.companies.map((item) => (
            <article className="dash-company" key={item.code}>
              <div className="dash-company-mark">{item.code}</div>
              <div>
                <h3>{item.name}</h3>
                <small>{item.total.toLocaleString()} job cards</small>
              </div>
              <div className="dash-company-metrics">
                <span>
                  <b>{item.inProgress}</b> In progress
                </span>
                <span>
                  <b>{item.completed}</b> Completed
                </span>
                <span>
                  <b>{item.pending}</b> Pending
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="dash-chart-grid">
        <article className="dash-panel dash-trend-panel">
          <div className="dash-section-heading">
            <div>
              <span className="dash-eyebrow">PRODUCTION VOLUME</span>
              <h2>Job card creation trend</h2>
              <p>Monthly cards issued over the last twelve months</p>
            </div>
            <span className="dash-chart-mark">
              <TrendingUp size={17} />
            </span>
          </div>
          {data.monthly.length ? (
            <div className="dash-line-chart">
              <div className="dash-y-labels">
                <span>{barMaximum}</span>
                <span>{Math.round(barMaximum * 0.66)}</span>
                <span>{Math.round(barMaximum * 0.33)}</span>
                <span>0</span>
              </div>
              <div className="dash-line-plot">
                <div className="dash-grid-lines">
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Monthly job card creation trend"
                >
                  <defs>
                    <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="#762c48" stopOpacity=".18" />
                      <stop offset="100%" stopColor="#762c48" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <polygon
                    points={`0,100 ${monthlyPoints} 100,100`}
                    fill="url(#trend-fill)"
                  />
                  <polyline
                    points={monthlyPoints}
                    fill="none"
                    stroke="#762c48"
                    strokeWidth="1.6"
                    vectorEffect="non-scaling-stroke"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {data.monthly.map((item, index) => {
                    const x =
                      data.monthly.length < 2
                        ? 50
                        : (index / (data.monthly.length - 1)) * 100;
                    const y = 94 - (item.total / barMaximum) * 76;
                    return (
                      <circle
                        key={item.month}
                        cx={x}
                        cy={y}
                        r="1.4"
                        fill="#fff"
                        stroke="#762c48"
                        strokeWidth="1.1"
                        vectorEffect="non-scaling-stroke"
                      >
                        <title>
                          {item.month}: {item.total} job cards
                        </title>
                      </circle>
                    );
                  })}
                </svg>
                <div className="dash-x-labels">
                  {data.monthly.map((item) => (
                    <span key={item.month}>
                      {new Date(`${item.month}-01T00:00:00`).toLocaleDateString(
                        "en",
                        { month: "short" },
                      )}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="dash-empty">No job cards in this period.</div>
          )}
        </article>
        <article className="dash-panel dash-status-panel">
          <div className="dash-section-heading">
            <div>
              <span className="dash-eyebrow">CURRENT PERIOD</span>
              <h2>Job card status</h2>
              <p>Work order distribution</p>
            </div>
          </div>
          {data.statuses.length ? (
            <>
              <div className="dash-donut-wrap">
                <div
                  className="dash-donut"
                  style={{
                    background: `conic-gradient(${statusStops || "#eee 0 100%"})`,
                  }}
                >
                  <div>
                    <strong>{data.stats.total.toLocaleString()}</strong>
                    <span>Total cards</span>
                  </div>
                </div>
              </div>
              <div className="dash-donut-legend">
                {data.statuses.map((item, index) => (
                  <div key={item.name}>
                    <i className={`dash-legend-${index}`} />
                    <span>{item.name}</span>
                    <b>{item.total}</b>
                  </div>
                ))}
              </div>
              <div className="dash-completion">
                <span>Completed vs in progress</span>
                <b>
                  {data.stats.completed} <ArrowDownRight size={13} />{" "}
                  {data.stats.inProgress}
                </b>
              </div>
            </>
          ) : (
            <div className="dash-empty">No status data yet.</div>
          )}
        </article>
      </section>
      <section className="dash-panel dash-company-chart">
        <div className="dash-section-heading">
          <div>
            <span className="dash-eyebrow">ISSUER WORKLOAD</span>
            <h2>Company comparison</h2>
            <p>Job cards by issuing company for the selected period</p>
          </div>
          <Factory size={18} />
        </div>
        {data.companies.length ? (
          <div className="dash-company-bars">
            {data.companies.map((item) => (
              <div className="dash-company-bar-row" key={item.code}>
                <span className="dash-company-bar-name">
                  <b>{item.code}</b>
                  {item.name}
                </span>
                <div className="dash-company-bar-track">
                  <i
                    style={{
                      width: `${(item.total / Math.max(1, ...data.companies.map((companyItem) => companyItem.total))) * 100}%`,
                    }}
                  />
                </div>
                <strong>{item.total}</strong>
              </div>
            ))}
          </div>
        ) : (
          <div className="dash-empty">No company activity in this period.</div>
        )}
      </section>
      <section className="dash-panel">
        <div className="dash-section-heading">
          <div>
            <span className="dash-eyebrow">LATEST ACTIVITY</span>
            <h2>Recent job cards</h2>
          </div>
          <Link href="/job-cards" className="dash-view-all">
            View all <ArrowUpRight size={15} />
          </Link>
        </div>
        {data.recent.length ? (
          <div className="dash-table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Job Card</th>
                  <th>Company</th>
                  <th>Client</th>
                  <th>Date</th>
                  <th>Job Card Person</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.recent.map((card) => (
                  <tr key={card.id}>
                    <td>
                      <Link
                        href={`/job-cards?view=${encodeURIComponent(card.id)}`}
                      >
                        {card.id}
                      </Link>
                    </td>
                    <td>
                      {card.issuerCompanyName}{" "}
                      <small>({card.issuerCompanyCode})</small>
                    </td>
                    <td>{card.companyName || "—"}</td>
                    <td>{card.cardDate}</td>
                    <td>{card.jobCardPerson || "—"}</td>
                    <td>
                      <span
                        className={`dash-badge ${card.status.toLowerCase().replaceAll(" ", "-")}`}
                      >
                        {card.status}
                      </span>
                    </td>
                    <td>
                      <Link
                        className="dash-open"
                        href={`/job-cards?view=${encodeURIComponent(card.id)}`}
                        aria-label={`View ${card.id}`}
                      >
                        <ArrowUpRight size={16} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="dash-empty">
            {loading
              ? "Loading job cards…"
              : "No job cards have been recorded yet."}
          </div>
        )}
      </section>
      <section className="dash-panel">
        <div className="dash-section-heading">
          <div>
            <span className="dash-eyebrow">SHOP FLOOR FOLLOW-UP</span>
            <h2>Operational alerts</h2>
          </div>
        </div>
        {data.alerts.length ? (
          <div className="dash-alert-list">
            {data.alerts.map((alert) => (
              <Link
                href={`/job-cards?view=${encodeURIComponent(alert.id)}`}
                key={alert.id}
              >
                <span
                  className={
                    alert.type === "completed"
                      ? "dash-alert-check"
                      : "dash-alert-warn"
                  }
                >
                  {alert.type === "completed" ? (
                    <CheckCircle2 size={17} />
                  ) : (
                    <Clock3 size={17} />
                  )}
                </span>
                <span>
                  <b>
                    {alert.type === "completed"
                      ? "Recently completed"
                      : "Pending for 7+ days"}
                  </b>
                  <small>
                    {alert.id} · {alert.company} · Card date {alert.cardDate}
                  </small>
                </span>
                <ArrowUpRight size={15} />
              </Link>
            ))}
          </div>
        ) : (
          <div className="dash-empty">
            No operational alerts based on current job card records.
          </div>
        )}
      </section>
    </main>
  );
}
