"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  resolveDuplicateFlagAction,
  type ReviewActionState,
} from "@/modules/verification/actions/review-actions";

const INITIAL: ReviewActionState = { ok: false };

type Verdict = "CONFIRMED_MATCH" | "FALSE_POSITIVE";

export function DuplicateFlagActions({
  csrfToken,
  flagId,
}: {
  csrfToken: string;
  flagId: string;
}) {
  const router = useRouter();
  const [choice, setChoice] = useState<Verdict | null>(null);
  const [state, dispatch, pending] = useActionState<ReviewActionState, FormData>(
    resolveDuplicateFlagAction,
    INITIAL
  );

  useEffect(() => {
    if (state.ok) {
      setChoice(null);
      router.refresh();
    }
  }, [state, router]);

  if (choice) {
    return (
      <div className="av-confirm-row">
        <span className="av-confirm-text">
          {choice === "CONFIRMED_MATCH"
            ? "Confirm this is a duplicate match? This block is preserved and the artwork cannot be verified."
            : "Mark this duplicate flag as a false positive? This records your reviewer verdict."}
        </span>
        <form action={dispatch} className="av-confirm-actions">
          <input type="hidden" name="csrfToken" value={csrfToken} />
          <input type="hidden" name="flagId" value={flagId} />
          <input type="hidden" name="verdict" value={choice} />
          <button type="submit" className="av-btn av-btn-primary" disabled={pending}>
            {pending ? "Saving…" : "Confirm verdict"}
          </button>
          <button type="button" className="av-btn av-btn-secondary" onClick={() => setChoice(null)} disabled={pending}>
            Cancel
          </button>
        </form>
        {state.message ? (
          <p className={state.ok ? "av-help" : "av-error"} role="status">{state.message}</p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="av-review-flag-actions">
      <button type="button" className="av-btn av-btn-secondary" onClick={() => setChoice("CONFIRMED_MATCH")}>
        Confirm match
      </button>
      <button type="button" className="av-btn av-btn-primary" onClick={() => setChoice("FALSE_POSITIVE")}>
        Mark false positive
      </button>
      {state.message ? (
        <p className={state.ok ? "av-help" : "av-error"} role="status">{state.message}</p>
      ) : null}
    </div>
  );
}
