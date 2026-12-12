"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  acceptTransferAction,
  cancelTransferAction,
  markPossiblyOutdatedAction,
  type TransferActionState,
} from "@/modules/ownership/actions/transfer-actions";

const INITIAL: TransferActionState = { ok: false };

type Props = {
  csrfToken: string;
  transferId: string;
  canAccept: boolean;
  acceptLabel: string;
  canCancel: boolean;
  canMarkOutdated: boolean;
  ownershipRecordId: string | null;
};

function useConfirmableAction(action: (prev: TransferActionState, formData: FormData) => Promise<TransferActionState>) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [state, dispatch, pending] = useActionState<TransferActionState, FormData>(action, INITIAL);

  useEffect(() => {
    if (state.ok) {
      setConfirming(false);
      router.refresh();
    }
  }, [state, router]);

  return { confirming, setConfirming, state, dispatch, pending };
}

export function TransferActions({ csrfToken, transferId, canAccept, acceptLabel, canCancel, canMarkOutdated, ownershipRecordId }: Props) {
  const accept = useConfirmableAction(acceptTransferAction);
  const cancel = useConfirmableAction(cancelTransferAction);
  const outdated = useConfirmableAction(markPossiblyOutdatedAction);

  const acceptMessage = accept.state.ok ? accept.state.message : accept.state.message;
  const cancelMessage = cancel.state.ok ? cancel.state.message : cancel.state.message;
  const outdatedMessage = outdated.state.ok ? outdated.state.message : outdated.state.message;

  return (
    <div className="av-transfer-actions">
      {canAccept ? (
        <div className="av-transfer-action-block">
          {accept.confirming ? (
            <div className="av-confirm-row">
              <span className="av-confirm-text">Accept this transfer request?</span>
              <form action={accept.dispatch} className="av-confirm-actions">
                <input type="hidden" name="csrfToken" value={csrfToken} />
                <input type="hidden" name="transferId" value={transferId} />
                <button type="submit" className="av-btn av-btn-primary" disabled={accept.pending}>
                  {accept.pending ? "Processing…" : "Confirm accept"}
                </button>
                <button type="button" className="av-btn av-btn-secondary" onClick={() => accept.setConfirming(false)}>
                  Cancel
                </button>
              </form>
            </div>
          ) : (
            <button type="button" className="av-btn av-btn-primary" onClick={() => accept.setConfirming(true)}>
              {acceptLabel}
            </button>
          )}
          {acceptMessage ? <p className={accept.state.ok ? "av-help" : "av-error"} role="status">{acceptMessage}</p> : null}
        </div>
      ) : null}

      {canCancel ? (
        <div className="av-transfer-action-block">
          {cancel.confirming ? (
            <div className="av-confirm-row">
              <span className="av-confirm-text">Cancel this transfer request? Ownership will not change.</span>
              <form action={cancel.dispatch} className="av-confirm-actions">
                <input type="hidden" name="csrfToken" value={csrfToken} />
                <input type="hidden" name="transferId" value={transferId} />
                <button type="submit" className="av-btn av-btn-secondary" disabled={cancel.pending}>
                  {cancel.pending ? "Processing…" : "Confirm cancel"}
                </button>
                <button type="button" className="av-btn av-btn-secondary" onClick={() => cancel.setConfirming(false)}>
                  Keep request
                </button>
              </form>
            </div>
          ) : (
            <button type="button" className="av-btn av-btn-secondary" onClick={() => cancel.setConfirming(true)}>
              Cancel Transfer
            </button>
          )}
          {cancelMessage ? <p className={cancel.state.ok ? "av-help" : "av-error"} role="status">{cancelMessage}</p> : null}
        </div>
      ) : null}

      {canMarkOutdated && ownershipRecordId ? (
        <div className="av-transfer-action-block">
          {outdated.confirming ? (
            <div className="av-confirm-row">
              <span className="av-confirm-text">Mark your ownership record as possibly outdated? This does not change ownership.</span>
              <form action={outdated.dispatch} className="av-confirm-actions">
                <input type="hidden" name="csrfToken" value={csrfToken} />
                <input type="hidden" name="ownershipRecordId" value={ownershipRecordId} />
                <button type="submit" className="av-btn av-btn-secondary" disabled={outdated.pending}>
                  {outdated.pending ? "Processing…" : "Confirm"}
                </button>
                <button type="button" className="av-btn av-btn-secondary" onClick={() => outdated.setConfirming(false)}>
                  Cancel
                </button>
              </form>
            </div>
          ) : (
            <button type="button" className="av-btn av-btn-secondary" onClick={() => outdated.setConfirming(true)}>
              Mark as Possibly Outdated
            </button>
          )}
          {outdatedMessage ? <p className={outdated.state.ok ? "av-help" : "av-error"} role="status">{outdatedMessage}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
