"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";

function dateValue(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function displayDate(value: string): string {
  if (!value) return "Select date";
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(date);
}

export default function CalendarDatePicker({ value, onChange, label, min, max }: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  min?: string;
  max?: string;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => value ? new Date(`${value}T12:00:00`) : new Date());
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
  useEffect(() => {
    function closeOnOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (!root.current?.contains(target) && !popover.current?.contains(target)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("mousedown", closeOnOutside); document.removeEventListener("keydown", closeOnEscape); };
  }, []);
  useEffect(() => {
    if (!open || !trigger.current) return;
    const rect = trigger.current.getBoundingClientRect();
    const popoverHeight = 335;
    const top = rect.bottom + popoverHeight + 12 > window.innerHeight ? Math.max(12, rect.top - popoverHeight - 8) : rect.bottom + 8;
    const left = Math.min(Math.max(12, rect.left), window.innerWidth - 284);
    setPosition({ top, left });
  }, [open]);
  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day;
    });
  }, [month]);
  const monthLabel = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(month);
  const today = dateValue(new Date());
  return <div className="va-date-picker" ref={root}>
    <span className="va-date-label">{label}</span>
    <button ref={trigger} type="button" className={`va-date-trigger${open ? " is-open" : ""}`} onClick={() => setOpen((current) => !current)} aria-expanded={open} aria-haspopup="dialog" aria-label={`${label}: ${displayDate(value)}`}>
      <CalendarDays size={16}/><span>{displayDate(value)}</span>{value && <i className="va-date-dot"/>}
    </button>
    {open && typeof document !== "undefined" && createPortal(<div ref={popover} className="va-calendar-popover" style={{ top: position.top, left: position.left }} role="dialog" aria-label={`${label} calendar`}>
      <div className="va-calendar-head"><button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft size={17}/></button><strong>{monthLabel}</strong><button type="button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight size={17}/></button></div>
      <div className="va-calendar-weekdays">{["S", "M", "T", "W", "T", "F", "S"].map((day, index) => <span key={`${day}-${index}`}>{day}</span>)}</div>
      <div className="va-calendar-days">{days.map((day) => {
        const valueForDay = dateValue(day);
        const outside = day.getMonth() !== month.getMonth();
        const disabled = (!!min && valueForDay < min) || (!!max && valueForDay > max);
        return <button type="button" key={valueForDay} disabled={disabled} className={`${outside ? "is-outside " : ""}${valueForDay === value ? "is-selected " : ""}${valueForDay === today ? "is-today" : ""}`} onClick={() => { onChange(valueForDay); setOpen(false); }}>{day.getDate()}</button>;
      })}</div>
      <div className="va-calendar-foot"><button type="button" onClick={() => { onChange(today); setMonth(new Date()); setOpen(false); }}>Today</button>{value && <button type="button" onClick={() => { onChange(""); setOpen(false); }}><X size={13}/> Clear</button>}</div>
    </div>, document.body)}
  </div>;
}
