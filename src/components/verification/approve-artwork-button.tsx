"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  approveArtworkAction,
  type ReviewActionState,
} from "@/modules/verification/actions/review-actions";

const INITIAL: ReviewActionState = { ok: false };

export function ApproveArtworkButton({
  csrfToken,
  artworkId,
}: {
  csrfToken: string;
  artworkId: string;
}) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [state, dispatch, pending] = useActionState<ReviewActionState, FormData>(
    approveArtworkAction,
    INITIAL
  );

  useEffect(() => {
    if (state.ok) {
      setConfirming(false);
      router.refresh();
    }
  }, [state, router]);

  return (
    <div className="av-transfer-action-block">
      {confirming ? (
        <div className="av-confirm-row">
          <span className="av-confirm-text">
            Approve verification for this artwork? This marks the record verified and makes its core fields immutable.
          </span>
          <form action={dispatch} className="av-confirm-actions">
            <input type="hidden" name="csrfToken" value={csrfToken} />
            <input type="hidden" name="artworkId" value={artworkId} />
            <button type="submit" className="av-btn av-btn-primary" disabled={pending}>
              {pending ? "Approving…" : "Confirm approval"}
            </button>
            <button type="button" className="av-btn av-btn-secondary" onClick={() => setConfirming(false)} disabled={pending}>
              Cancel
            </button>
          </form>
        </div>
      ) : (
        <button type="button" className="av-btn av-btn-primary" onClick={() => setConfirming(true)}>
          Approve verification
        </button>
      )}
      {state.message ? (
        <p className={state.ok ? "av-help" : "av-error"} role="status">{state.message}</p>
      ) : null}
    </div>
  );
}
