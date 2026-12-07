"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { signupAction, type ActionState } from "@/modules/artists";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="av-btn av-btn-primary" type="submit" disabled={pending} style={{width:"100%"}}>{pending ? "Creating account..." : "Create account"}</button>;
}

export function RegisterForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(signupAction, { ok: false });
  const [role, setRole] = useState("ARTIST");
  return (
    <form action={formAction} noValidate>
      <div className="av-field">
        <label className="av-label" htmlFor="role">Account type</label>
        <select className="av-select" id="role" name="role" value={role} onChange={(e) => setRole(e.target.value)} required>
          <option value="ARTIST">Artist</option>
          <option value="GALLERY">Gallery</option>
          <option value="COLLECTOR">Collector</option>
        </select>
        <p className="av-help">Platform reviewer and admin accounts are not self-registered.</p>
      </div>
      {role === "ARTIST" ? (
        <div className="av-field">
          <label className="av-label" htmlFor="fullName">Full name</label>
          <input className="av-input" id="fullName" name="fullName" type="text" autoComplete="name" required minLength={2} maxLength={120} />
        </div>
      ) : null}
      {role === "GALLERY" ? (
        <div className="av-field">
          <label className="av-label" htmlFor="galleryName">Gallery name</label>
          <input className="av-input" id="galleryName" name="galleryName" type="text" required minLength={2} maxLength={120} />
        </div>
      ) : null}
      <div className="av-field">
        <label className="av-label" htmlFor="email">Email</label>
        <input className="av-input" id="email" name="email" type="email" autoComplete="email" required maxLength={320} />
      </div>
      <div className="av-field">
        <label className="av-label" htmlFor="password">Password</label>
        <input className="av-input" id="password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} />
        <p className="av-help">At least 8 characters.</p>
      </div>
      {state.message ? <p className="av-error" role="alert">{state.message}</p> : null}
      <div style={{marginTop:24}}><Submit /></div>
      <p className="av-help" style={{marginTop:16}}>Already have an account? <Link href="/login" style={{textDecoration:"underline"}}>Sign in</Link></p>
    </form>
  );
}
