"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  acceptConsentAction,
  declineConsentAction,
  type ConsentActionState,
} from "@/modules/artists/actions/consent-actions";

const INITIAL_STATE: ConsentActionState = { ok: false };

export function ConsentResponseActions({ requestId, csrfToken }: { requestId: string; csrfToken: string }) {
  const router = useRouter();
  const [acceptState, accept, accepting] = useActionState<ConsentActionState, FormData>(
    acceptConsentAction,
    INITIAL_STATE
  );
  const [declineState, decline, declining] = useActionState<ConsentActionState, FormData>(
    declineConsentAction,
    INITIAL_STATE
  );

  useEffect(() => {
    if (acceptState.ok || declineState.ok) router.refresh();
  }, [acceptState.ok, declineState.ok, router]);

  const message = acceptState.message ?? declineState.message;

  return (
    <div className="av-consent-actions">
      <form action={accept}>
        <input type="hidden" name="csrfToken" value={csrfToken} />
        <input type="hidden" name="requestId" value={requestId} />
        <button type="submit" className="av-btn av-btn-primary" disabled={accepting || declining}>
          {accepting ? "Recording consent…" : "Accept Consent"}
        </button>
      </form>
      <form action={decline}>
        <input type="hidden" name="csrfToken" value={csrfToken} />
        <input type="hidden" name="requestId" value={requestId} />
        <button type="submit" className="av-btn av-btn-secondary" disabled={accepting || declining}>
          {declining ? "Declining…" : "Decline"}
        </button>
      </form>
      {message ? (
        <p className={acceptState.ok || declineState.ok ? "av-confirmed-note-text" : "av-error"} role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}
