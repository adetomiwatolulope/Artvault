"use client";

import { useState } from "react";
import Link from "next/link";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const trimmed = email.trimEnd();
  const error = trimmed.trim() === ""
    ? "Email field cannot be empty"
    : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed.trim())
      ? "Enter a valid email address"
      : "";
  const showError = touched && !!error;
  const isValid = !error;

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTouched(true);
    if (error) return;
    setEmail(trimmed);
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div>
        <p className="av-help" role="status" style={{ marginTop: 0, marginBottom: 16, color: "var(--av-primitives-neutral-tonal-palette-neutral-30, #4d4d4d)" }}>
          If an account exists for <strong>{trimmed}</strong>, password reset instructions will be sent. For now, please contact support if you need help accessing your account.
        </p>
        <Link className="av-btn av-btn-primary" href="/login" style={{ width: "100%" }}>Back to sign in</Link>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit}>
      {showError ? <p className="av-error" role="alert" style={{ marginTop: 0, marginBottom: 16 }}>{error}</p> : null}
      <div className="av-field">
        <label className="av-label" htmlFor="reset-email">Email</label>
        <input
          className={`av-input${!showError && touched && isValid ? " av-input-success" : ""}`}
          id="reset-email"
          name="email"
          type="email"
          autoComplete="off"
          required
          maxLength={320}
          autoFocus
          value={email}
          onChange={(e) => { setEmail(e.target.value); if (touched) setTouched(true); }}
          onBlur={() => { setEmail(email.trimEnd()); setTouched(true); }}
          aria-invalid={showError ? true : undefined}
          aria-describedby={showError ? "reset-email-error" : undefined}
        />
        {showError ? <p className="av-field-error" id="reset-email-error" role="alert">{error}</p> : null}
      </div>
      <div style={{ marginTop: 24 }}>
        <button className="av-btn av-btn-primary" type="submit" style={{ width: "100%" }}>Send reset link</button>
      </div>
      <p className="av-help" style={{ marginTop: 16, textAlign: "center" }}>
        Remembered your password? <Link href="/login" style={{ textDecoration: "underline" }}>Back to sign in</Link>
      </p>
    </form>
  );
}
