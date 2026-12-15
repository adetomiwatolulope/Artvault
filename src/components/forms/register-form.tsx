"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { signupAction, type ActionState } from "@/modules/artists";

type FieldName = "fullName" | "galleryName" | "email" | "password";

const labels: Record<FieldName, string> = {
  fullName: "Full name",
  galleryName: "Gallery name",
  email: "Email",
  password: "Password",
};

const NAME_LETTERS_ONLY = "Name Must Use Only Letters";
const NAME_TWO_WORDS = "Enter at least 2 words for your name";
const EMAIL_INVALID = "Enter A Valid Email Address";
const PASSWORD_REQUIREMENT = "Password does not meet requirements";

function hasInvalidNameCharacter(value: string) {
  return /[^A-Za-z\s]/.test(value);
}

function hasAtLeastTwoWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length >= 2;
}

function hasEmailDomain(value: string) {
  const at = value.indexOf("@");
  return at > 0 && at < value.trimEnd().length - 1;
}

function isPasswordValid(value: string) {
  return value.length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value) && /[#@>^]/.test(value);
}

function Submit({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return <button className="av-btn av-btn-primary" type="submit" disabled={disabled || pending} style={{width:"100%"}}>{pending ? "Creating account..." : "Create account"}</button>;
}

export function RegisterForm({ idempotencyKey, csrfToken }: { idempotencyKey: string; csrfToken: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(signupAction, { ok: false });
  const [role, setRole] = useState("ARTIST");
  const [values, setValues] = useState({ fullName: "", galleryName: "", email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [showPassword, setShowPassword] = useState(false);

  function validateField(name: FieldName, value: string) {
    if (value.trim() === "") return `${labels[name]} field cannot be empty`;
    if ((name === "fullName" || name === "galleryName") && hasInvalidNameCharacter(value)) return NAME_LETTERS_ONLY;
    if (name === "fullName" && !hasAtLeastTwoWords(value)) return NAME_TWO_WORDS;
    if (name === "email" && !hasEmailDomain(value)) return EMAIL_INVALID;
    if (name === "password" && !isPasswordValid(value)) return PASSWORD_REQUIREMENT;
    return "";
  }

  function isFieldValid(name: FieldName, value: string) {
    return validateField(name, value) === "";
  }

  function handleBlur(name: FieldName) {
    const trimmed = values[name].trimEnd();
    if (trimmed !== values[name]) setValues((prev) => ({ ...prev, [name]: trimmed }));
    setTouched((prev) => ({ ...prev, [name]: true }));
    setErrors((prev) => ({ ...prev, [name]: validateField(name, trimmed) }));
  }

  function handleChange(name: FieldName, value: string) {
    setValues((prev) => ({ ...prev, [name]: value }));
    if (name === "fullName" || name === "galleryName") {
      if (hasInvalidNameCharacter(value)) {
        setErrors((prev) => ({ ...prev, [name]: NAME_LETTERS_ONLY }));
        return;
      }
      setErrors((prev) => {
        if (!prev[name]) return prev;
        if (prev[name] === NAME_LETTERS_ONLY) return { ...prev, [name]: "" };
        if (prev[name] === NAME_TWO_WORDS && hasAtLeastTwoWords(value)) return { ...prev, [name]: "" };
        if (prev[name]?.includes("cannot be empty") && value.trim() !== "") return { ...prev, [name]: "" };
        return prev;
      });
      return;
    }
    if (name === "email") {
      setErrors((prev) => ({ ...prev, [name]: value.trim() === "" ? "" : hasEmailDomain(value) ? "" : EMAIL_INVALID }));
      return;
    }
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  }

  const requiredFields: FieldName[] = role === "ARTIST" ? ["fullName", "email", "password"] : role === "GALLERY" ? ["galleryName", "email", "password"] : ["email", "password"];
  const isComplete = requiredFields.every((field) => values[field].trim() !== "");

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const nextValues = {
      fullName: values.fullName.trimEnd(),
      galleryName: values.galleryName.trimEnd(),
      email: values.email.trimEnd(),
      password: values.password.trimEnd(),
    };
    if ((Object.keys(nextValues) as FieldName[]).some((key) => nextValues[key] !== values[key])) {
      setValues(nextValues);
      const form = event.currentTarget;
      for (const key of Object.keys(nextValues) as FieldName[]) {
        const el = form.elements.namedItem(key);
        if (el instanceof HTMLInputElement) el.value = nextValues[key];
      }
    }
    const nextErrors: Partial<Record<FieldName, string>> = {};
    for (const field of requiredFields) {
      const message = validateField(field, nextValues[field]);
      if (message) nextErrors[field] = message;
    }
    setErrors((prev) => ({ ...prev, ...nextErrors }));
    if (Object.keys(nextErrors).length > 0) event.preventDefault();
  }

  return (
    <form action={formAction} noValidate onSubmit={handleSubmit}>
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="csrfToken" value={csrfToken} />
      <div className="av-field">
        <label className="av-label" htmlFor="role">Account type</label>
        <select className="av-select" id="role" name="role" value={role} onChange={(e) => { setRole(e.target.value); setErrors((prev) => ({ ...prev, fullName: "", galleryName: "" })); setTouched((prev) => ({ ...prev, fullName: false, galleryName: false })); }} required>
          <option value="ARTIST">Artist</option>
          <option value="GALLERY">Gallery</option>
          <option value="COLLECTOR">Collector</option>
        </select>
        <p className="av-help">Platform reviewer and admin accounts are not self-registered.</p>
      </div>
      {role === "ARTIST" ? (
        <div className="av-field">
          <label className="av-label" htmlFor="fullName">Full name</label>
          <input className={`av-input${!errors.fullName && touched.fullName && isFieldValid("fullName", values.fullName) ? " av-input-success" : ""}`} id="fullName" name="fullName" type="text" autoComplete="name" required minLength={2} maxLength={120} value={values.fullName} onChange={(e) => handleChange("fullName", e.target.value)} onBlur={() => handleBlur("fullName")} aria-invalid={errors.fullName ? true : undefined} aria-describedby={errors.fullName ? "fullName-error" : undefined} />
          {errors.fullName ? <p className="av-field-error" id="fullName-error" role="alert">{errors.fullName}</p> : null}
        </div>
      ) : null}
      {role === "GALLERY" ? (
        <div className="av-field">
          <label className="av-label" htmlFor="galleryName">Gallery name</label>
          <input className={`av-input${!errors.galleryName && touched.galleryName && isFieldValid("galleryName", values.galleryName) ? " av-input-success" : ""}`} id="galleryName" name="galleryName" type="text" required minLength={2} maxLength={120} value={values.galleryName} onChange={(e) => handleChange("galleryName", e.target.value)} onBlur={() => handleBlur("galleryName")} aria-invalid={errors.galleryName ? true : undefined} aria-describedby={errors.galleryName ? "galleryName-error" : undefined} />
          {errors.galleryName ? <p className="av-field-error" id="galleryName-error" role="alert">{errors.galleryName}</p> : null}
        </div>
      ) : null}
      <div className="av-field">
        <label className="av-label" htmlFor="email">Email</label>
        <input className={`av-input${!errors.email && touched.email && isFieldValid("email", values.email) ? " av-input-success" : ""}`} id="email" name="email" type="email" autoComplete="email" required maxLength={320} value={values.email} onChange={(e) => handleChange("email", e.target.value)} onBlur={() => handleBlur("email")} aria-invalid={errors.email ? true : undefined} aria-describedby={errors.email ? "email-error" : undefined} />
        {errors.email ? <p className="av-field-error" id="email-error" role="alert">{errors.email}</p> : null}
      </div>
      <div className="av-field">
        <label className="av-label" htmlFor="password">Password</label>
        <div style={{ position: "relative" }}>
          <input className={`av-input${!errors.password && touched.password && isFieldValid("password", values.password) ? " av-input-success" : ""}`} id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="new-password" required minLength={8} maxLength={64} value={values.password} onChange={(e) => handleChange("password", e.target.value)} onBlur={() => handleBlur("password")} aria-invalid={errors.password ? true : undefined} aria-describedby={errors.password ? "password-error password-help" : "password-help"} style={{ paddingRight: 44 }} />
          <button type="button" className="av-password-toggle" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", background: "none", border: 0, padding: 4, cursor: "pointer", color: "var(--av-primitives-neutral-tonal-palette-neutral-40, #666)", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
            {showPassword ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.58 10.58a2 2 0 102.83 2.83"/><path d="M9.88 5.09A9.77 9.77 0 0112 4.86c5 0 9.27 3.11 11 7.14a11.83 11.83 0 01-4.13 5.19M6.61 6.61A11.82 11.82 0 001 12c1.73 4.03 6 7.14 11 7.14 1.68 0 3.3-.35 4.76-.99"/></svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.64-7 10-7 10 7 10 7-3.64 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/></svg>
            )}
          </button>
        </div>
        {values.password.length > 0 ? (() => {
          const unmet = [
            !/[a-z]/.test(values.password) ? "Password must contain a lowercase letter" : null,
            !/[A-Z]/.test(values.password) ? "Password must contain an uppercase letter" : null,
            !/[0-9]/.test(values.password) ? "Password must contain a number" : null,
            !/[#@>^]/.test(values.password) ? "Password must contain a special character(#@>^)" : null,
            values.password.length < 8 ? "Minimum Of 8 Characters" : null,
          ].find((item): item is string => item !== null);
          return unmet ? <p className="av-help" id="password-help" role="status" aria-live="polite">{unmet}</p> : null;
        })() : null}
        {errors.password ? <p className="av-field-error" id="password-error" role="alert">{errors.password}</p> : null}
      </div>
      {state.message ? <p className="av-error" role="alert">{state.message}</p> : null}
      <div style={{marginTop:24}}><Submit disabled={!isComplete} /></div>
      <p className="av-help" style={{marginTop:16, textAlign:"center"}}>Already have an account? <Link href="/login" style={{textDecoration:"underline"}}>Sign in</Link></p>
    </form>
  );
}