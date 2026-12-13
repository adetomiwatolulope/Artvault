"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  beginIdentityVerificationAction,
  type IdentityVerificationActionState,
} from "@/modules/verification/actions/identity-actions";

const INITIAL: IdentityVerificationActionState = { ok: false };

export function IdentityVerificationForm({
  csrfToken,
  status,
}: {
  csrfToken: string;
  status: "PENDING" | "PASSED" | "FAILED";
}) {
  const router = useRouter();
  const [state, dispatch, pending] = useActionState<IdentityVerificationActionState, FormData>(
    beginIdentityVerificationAction,
    INITIAL
  );

  useEffect(() => {
    if (state.ok) router.refresh();
  }, [state, router]);

  if (status === "PASSED") {
    return (
      <div className="av-reg-subtle-panel" role="status">
        <p className="av-reg-subtle-title">Identity verification passed</p>
        <p className="av-reg-subtle-text">
          Your account meets the identity gate for artwork registration. This status is stored on your account and checked on the server.
        </p>
      </div>
    );
  }

  return (
    <form action={dispatch} className="av-reg-form" style={{ gap: 12 }}>
      <input type="hidden" name="csrfToken" value={csrfToken} />
      <p className="av-help" style={{ marginTop: 0 }}>
        A production identity provider has not been selected yet. In this local environment a simulation provider records the
        verification status so the Phase 1 registration gate can be exercised. No identity documents are collected or stored here.
      </p>
      {status === "FAILED" ? (
        <p className="av-error" role="status" style={{ marginTop: 0 }}>
          The last verification attempt did not pass. You can retry.
        </p>
      ) : null}
      <div className="av-reg-actions-left">
        <button type="submit" className="av-btn av-btn-primary" disabled={pending}>
          {pending ? "Checking…" : status === "FAILED" ? "Retry verification" : "Start verification"}
        </button>
      </div>
      {state.message ? (
        <p className={state.ok ? "av-help" : "av-error"} role="status" style={{ marginTop: 0 }}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
