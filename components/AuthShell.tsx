"use client";
import { useState } from "react";
import Link from "next/link";

/** The shared frame of the sign-in pages. */
export default function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="auth">
      <div className="auth-brand">
        <div className="rings" aria-hidden><i /><i /><i /></div>
        <Link href="/" className="auth-logo">circle</Link>
        <p className="muted">Share with the people who matter</p>
      </div>
      <div className="auth-card">
        <h1>{title}</h1>
        <p className="muted">{subtitle}</p>
        {children}
      </div>
      <div className="auth-foot">{footer}</div>
    </div>
  );
}

export function Field({ label, hint, ...input }: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  const [show, setShow] = useState(false);
  const password = input.type === "password";
  return (
    <label className="field">
      <span>{label}</span>
      <div>
        <input {...input} type={password && show ? "text" : input.type} />
        {password && <button type="button" className="peek" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? "Hide" : "Show"}</button>}
      </div>
      {hint && <small>{hint}</small>}
    </label>
  );
}
