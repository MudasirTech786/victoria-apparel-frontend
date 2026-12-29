"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Clock3 } from "lucide-react";

type ClockValue = { hour: string; minute: string; second: string; period: string; date: string };

function getKarachiClock(): ClockValue {
  const now = new Date();
  const timeParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => timeParts.find((item) => item.type === type)?.value ?? "--";
  return {
    hour: part("hour"),
    minute: part("minute"),
    second: part("second"),
    period: part("dayPeriod"),
    date: new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi",
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(now),
  };
}

export default function DashboardWelcome({ name }: { name: string }) {
  const [clock, setClock] = useState<ClockValue | null>(null);

  useEffect(() => {
    const firstTick = window.setTimeout(() => setClock(getKarachiClock()), 0);
    const interval = window.setInterval(() => setClock(getKarachiClock()), 1000);
    return () => {
      window.clearTimeout(firstTick);
      window.clearInterval(interval);
    };
  }, []);

  return <main className="dashboard-welcome">
    <section className="welcome-glass" aria-label="Victoria Apparel dashboard welcome">
      <header className="welcome-topline">
        <div className="welcome-brand"><span className="welcome-logo-frame"><Image src="/images/logo.png" alt="Victoria Apparel logo" width={56} height={56} priority/></span><span><b>VICTORIA APPAREL</b><small>ADMIN WORKSPACE</small></span></div>
        <span className="welcome-live"><i/>LIVE WORKSPACE</span>
      </header>
      <div className="welcome-divider"/>
      <div className="welcome-body">
        <div className="welcome-copy">
          <span className="welcome-eyebrow">YOUR WORKSPACE</span>
          <h1>Welcome Back,<strong>{name}</strong></h1>
          <p>Welcome to Victoria Apparel.</p>
          <Link className="welcome-cta" href="/job-cards">Open Job Cards<ArrowRight size={16}/></Link>
        </div>
        <section className="welcome-clock-panel" aria-label="Current time in Pakistan">
          <div className="welcome-clock-head"><span><Clock3 size={15}/>PAKISTAN STANDARD TIME</span><i aria-hidden="true"/></div>
          <div className="welcome-clock" role="timer" aria-label={clock ? `${clock.hour}:${clock.minute}:${clock.second} ${clock.period} Pakistan Standard Time` : "Pakistan Standard Time clock loading"}>
            <span className="clock-number">{clock?.hour ?? "--"}</span><span className="clock-colon">:</span><span className="clock-number">{clock?.minute ?? "--"}</span><span className="clock-colon">:</span><span className="clock-number">{clock?.second ?? "--"}</span><span className="clock-period">{clock?.period ?? "--"}</span>
          </div>
          <div className="welcome-date"><CalendarDays size={16}/><span>{clock?.date ?? "Loading local date…"}</span></div>
        </section>
      </div>
      <footer className="welcome-footer"><span>Victoria Apparel <i>·</i> Manufacturing &amp; Branding</span><span>Asia/Karachi <i>·</i> UTC+05:00</span></footer>
    </section>
  </main>;
}
