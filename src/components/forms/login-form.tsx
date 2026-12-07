"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { loginAction, type ActionState } from "@/modules/artists";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="av-btn av-btn-primary" type="submit" disabled={pending} style={{width:"100%"}}>{pending ? "Signing in..." : "Sign in"}</button>;
}

export function LoginForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(loginAction, { ok: false });
  return (
    <form action={formAction} noValidate>
      <div className="av-field">
        <label className="av-label" htmlFor="email">Email</label>
        <input className="av-input" id="email" name="email" type="email" autoComplete="email" required maxLength={320} />
      </div>
      <div className="av-field">
        <label className="av-label" htmlFor="password">Password</label>
        <input className="av-input" id="password" name="password" type="password" autoComplete="current-password" required minLength={8} />
      </div>
      {state.message ? <p className="av-error" role="alert">{state.message}</p> : null}
      <div style={{marginTop:24}}><Submit /></div>
      <p className="av-help" style={{marginTop:16}}>No account? <Link href="/register" style={{textDecoration:"underline"}}>Create one</Link></p>
    </form>
  );
}
