"use client";

import { FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

const apiBase = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";
const lastLoginEmailKey = "victoria_last_login_email";
type ApiError = { message?: string; errors?: Record<string, string[]> };

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let timer: number | undefined;
    try {
      const savedEmail = window.localStorage.getItem(lastLoginEmailKey);
      if (savedEmail) timer = window.setTimeout(() => setEmail(savedEmail), 0);
    } catch {
      // Storage may be disabled by browser privacy settings; login still works normally.
    }
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;

    const nextErrors: Record<string, string> = {};
    if (!email.trim()) nextErrors.email = "Enter your email address.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = "Enter a valid email address.";
    if (!password) nextErrors.password = "Enter your password.";
    setFieldErrors(nextErrors);
    setError("");
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    try {
      if (!apiBase) throw new Error("The API address is not configured. Set NEXT_PUBLIC_API_URL and restart the frontend.");
      const csrfResponse = await fetch(`${apiBase}/sanctum/csrf-cookie`, { credentials: "include", headers: { Accept: "application/json" } });
      if (!csrfResponse.ok) throw new Error("The sign-in service is not ready. Please contact your administrator.");
      const csrf = decodeURIComponent(document.cookie.split(";").map((part) => part.trim()).find((part) => part.startsWith("XSRF-TOKEN="))?.slice("XSRF-TOKEN=".length) ?? "");
      const loginEmail = email.trim();
      const response = await fetch(`${apiBase}/api/login`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json", "Content-Type": "application/json", "X-XSRF-TOKEN": csrf },
        body: JSON.stringify({ email: loginEmail, password, remember }),
      });
      const data = (await response.json().catch(() => ({}))) as ApiError;
      if (!response.ok) {
        if (response.status === 422 && data.errors) {
          const mapped: Record<string, string> = {};
          for (const [key, messages] of Object.entries(data.errors)) mapped[key] = messages[0] ?? "Check this field.";
          setFieldErrors(mapped);
        } else setError(data.message ?? "We couldn’t sign you in. Please check your details and try again.");
        return;
      }
      try {
        window.localStorage.setItem(lastLoginEmailKey, loginEmail);
      } catch {
        // Storage may be disabled; a successful login should still continue.
      }
      router.push("/dashboard");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to reach the sign-in service. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return <main className="premium-login">
    <section className="login-stage" aria-labelledby="login-title">
      <div className="portal-card">
        <div className="portal-logo-frame">
          <Image className="portal-logo" src="/images/logo.png" alt="Victoria Apparel logo" width={86} height={86} priority />
        </div>
        <h1 id="login-title">Victoria Apparel</h1>
        <p className="portal-subtitle">Sign in to continue</p>
        <form className="portal-form" onSubmit={submit} noValidate>
          <div className="portal-field">
            <label htmlFor="email">Email</label>
            <input className={`portal-input ${fieldErrors.email ? "invalid" : ""}`} id="email" name="email" type="email" autoComplete="username" inputMode="email" placeholder="you@company.com" value={email} onChange={(event) => setEmail(event.target.value)} aria-invalid={!!fieldErrors.email} aria-describedby={fieldErrors.email ? "email-error" : undefined}/>
            {fieldErrors.email && <p id="email-error" className="portal-field-error">{fieldErrors.email}</p>}
          </div>
          <div className="portal-field">
            <label htmlFor="password">Password</label>
            <div className={`portal-password-input ${fieldErrors.password ? "invalid" : ""}`}>
              <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} aria-invalid={!!fieldErrors.password} aria-describedby={fieldErrors.password ? "password-error" : undefined}/>
              <button className="password-toggle" type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
            </div>
            {fieldErrors.password && <p id="password-error" className="portal-field-error">{fieldErrors.password}</p>}
          </div>
          <div className="portal-options">
            <label className="portal-remember"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)}/><span className="portal-checkbox" aria-hidden="true"/><span>Remember Me</span></label>
            <a className="portal-forgot" href="mailto:hello@victoriaapparel.com?subject=Password%20assistance">Forgot Password?</a>
          </div>
          {error && <div className="portal-alert" role="alert"><span>!</span>{error}</div>}
          <button className="portal-submit" type="submit" disabled={loading}>{loading ? <><span className="portal-spinner"/> Signing in</> : "Sign in"}</button>
        </form>
      </div>
      <p className="login-help">Need access? Contact your administrator.</p>
    </section>
  </main>;
}
