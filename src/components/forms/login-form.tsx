"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { loginAction, type ActionState } from "@/modules/artists";

type FieldName = "email" | "password";

const labels: Record<FieldName, string> = {
  email: "Email",
  password: "Password",
};

const PASSWORD_REQUIREMENT = "Password does not meet requirements";

function isPasswordValid(value: string) {
  return value.length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value) && /[#@>^]/.test(value);
}

function Submit() {
  const { pending } = useFormStatus();
  return <button className="av-btn av-btn-primary" type="submit" disabled={pending} style={{width:"100%"}}>{pending ? "Signing in..." : "Sign in"}</button>;
}

export function LoginForm({ csrfToken }: { csrfToken: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(loginAction, { ok: false });
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});

  function validateField(name: FieldName, value: string) {
    if (value.trim() === "") return `${labels[name]} field cannot be empty`;
    if (name === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())) return "Enter a valid email address";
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
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: validateField(name, value) }));
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const nextValues = { email: values.email.trimEnd(), password: values.password.trimEnd() };
    if (nextValues.email !== values.email || nextValues.password !== values.password) {
      setValues(nextValues);
      const form = event.currentTarget;
      for (const key of Object.keys(nextValues) as FieldName[]) {
        const el = form.elements.namedItem(key);
        if (el instanceof HTMLInputElement) el.value = nextValues[key];
      }
    }
    const nextErrors: Partial<Record<FieldName, string>> = {};
    (Object.keys(labels) as FieldName[]).forEach((field) => {
      const message = validateField(field, nextValues[field]);
      if (message) nextErrors[field] = message;
    });
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) event.preventDefault();
  }

  return (
    <form action={formAction} noValidate onSubmit={handleSubmit}>
      <input type="hidden" name="csrfToken" value={csrfToken} />
      {state.message ? <p className="av-error" role="alert" style={{ marginTop: 0, marginBottom: 16 }}>{state.message}</p> : null}
      <div className="av-field">
        <label className="av-label" htmlFor="email">Email</label>
        <input className={"av-input" + (!errors.email && touched.email && isFieldValid("email", values.email) ? " av-input-success" : "")} id="email" name="email" type="email" autoComplete="off" required maxLength={320} autoFocus value={values.email} onChange={(e) => handleChange("email", e.target.value)} onBlur={() => handleBlur("email")} aria-invalid={errors.email ? true : undefined} aria-describedby={errors.email ? "login-email-error" : undefined} />
        {errors.email ? <p className="av-field-error" id="login-email-error" role="alert">{errors.email}</p> : null}
      </div>
      <div className="av-field">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginBottom: 8 }}>
          <label className="av-label" htmlFor="password" style={{ marginBottom: 0 }}>Password</label>
          <Link href="/login?mode=forgot-password" style={{ fontSize: 12, lineHeight: "20px", color: "var(--av-primitives-key-colors-secondary-key-color, #04958d)", textDecoration: "underline" }}>Forgot password?</Link>
        </div>
        <input className={"av-input" + (!errors.password && touched.password && isFieldValid("password", values.password) ? " av-input-success" : "")} id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={64} value={values.password} onChange={(e) => handleChange("password", e.target.value)} onBlur={() => handleBlur("password")} aria-invalid={errors.password ? true : undefined} aria-describedby={errors.password ? "login-password-error login-password-help" : "login-password-help"} />
        {values.password.length > 0 ? (() => {
          const unmet = [
            !/[a-z]/.test(values.password) ? "Password must contain a lowercase letter" : null,
            !/[A-Z]/.test(values.password) ? "Password must contain an uppercase letter" : null,
            !/[0-9]/.test(values.password) ? "Password must contain a number" : null,
            !/[#@>^]/.test(values.password) ? "Password must contain a special character(#@>^)" : null,
            values.password.length < 8 ? "Minimum Of 8 Characters" : null,
          ].find((item): item is string => item !== null);
          return unmet ? <p className="av-help" id="login-password-help" role="status" aria-live="polite">{unmet}</p> : null;
        })() : null}
        {errors.password ? <p className="av-field-error" id="login-password-error" role="alert">{errors.password}</p> : null}
      </div>
      <div style={{marginTop:24}}><Submit /></div>
      <p className="av-help" style={{marginTop:16, textAlign:"center"}}>No account? <Link href="/register" style={{textDecoration:"underline"}}>Create one</Link></p>
    </form>
  );
}