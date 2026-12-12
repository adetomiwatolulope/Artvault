"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { initiateTransferAction, type TransferActionState } from "@/modules/ownership/actions/transfer-actions";
import type { TransferableArtwork } from "@/modules/ownership/services/transfers";
import { CloseIcon, TransfersIcon } from "@/components/ui/icons";

const INITIAL_STATE: TransferActionState = { ok: false };

function InitiateModal({
  csrfToken,
  userEmail,
  artworks,
  onClose,
}: {
  csrfToken: string;
  userEmail: string;
  artworks: TransferableArtwork[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [artworkId, setArtworkId] = useState("");
  const [newOwnerEmail, setNewOwnerEmail] = useState("");
  const [state, action, pending] = useActionState<TransferActionState, FormData>(initiateTransferAction, INITIAL_STATE);

  useEffect(() => {
    if (state.ok) {
      onClose();
      router.refresh();
    }
  }, [state, onClose, router]);

  const selected = useMemo(() => artworks.find((a) => a.id === artworkId) ?? null, [artworks, artworkId]);

  return (
    <div className="av-modal-root" role="dialog" aria-modal="true" aria-labelledby="initiate-transfer-title">
      <button className="av-modal-scrim" aria-label="Close" onClick={onClose} />
      <div className="av-modal-panel">
        <div className="av-modal-head">
          <div>
            <p className="av-overview-eyebrow">Ownership transfer</p>
            <h2 id="initiate-transfer-title" className="av-section-title">Initiate Transfer</h2>
          </div>
          <button type="button" className="av-icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <form action={action} className="av-modal-form">
          <input type="hidden" name="csrfToken" value={csrfToken} />

          <div className="av-field">
            <label className="av-label" htmlFor="transfer-artwork">Select Artwork</label>
            <select
              id="transfer-artwork"
              name="artworkId"
              className="av-select"
              required
              value={artworkId}
              onChange={(e) => setArtworkId(e.target.value)}
            >
              <option value="">Choose an artwork you own…</option>
              {artworks.map((a) => (
                <option key={a.id} value={a.id}>{a.title}</option>
              ))}
            </select>
            {selected ? (
              <p className="av-help">{selected.medium} · Record {selected.id.slice(0, 8).toUpperCase()}</p>
            ) : null}
          </div>

          <div className="av-field">
            <label className="av-label" htmlFor="transfer-email">New Owner Email</label>
            <input
              id="transfer-email"
              name="newOwnerEmail"
              className="av-input"
              type="email"
              required
              maxLength={320}
              placeholder="name@example.com"
              value={newOwnerEmail}
              onChange={(e) => setNewOwnerEmail(e.target.value)}
            />
            <p className="av-help">The intended new owner must have an eligible ArtVault artist or collector account.</p>
          </div>

          {selected ? (
            <div className="av-transfer-summary">
              <p className="av-overview-eyebrow">Transfer summary</p>
              <dl className="av-transfer-summary-list">
                <div><dt>Artwork</dt><dd>{selected.title}</dd></div>
                <div><dt>Current owner</dt><dd>{userEmail}</dd></div>
                <div><dt>New owner</dt><dd>{newOwnerEmail.trim() || "—"}</dd></div>
              </dl>
              <p className="av-help">Both the current owner and the new owner must explicitly accept before ownership changes.</p>
            </div>
          ) : null}

          {!state.ok && state.message ? (
            <p className="av-error" role="alert">{state.message}</p>
          ) : null}

          <div className="av-modal-actions">
            <button type="button" className="av-btn av-btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="av-btn av-btn-primary" disabled={pending}>
              {pending ? "Sending…" : "Send Transfer Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function InitiateTransferButton({ csrfToken, userEmail, artworks }: { csrfToken: string; userEmail: string; artworks: TransferableArtwork[] }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="av-btn av-btn-primary" onClick={() => setOpen(true)}>
        <TransfersIcon width={18} height={18} />
        <span>Initiate Transfer</span>
      </button>

      {open ? (
        <InitiateModal csrfToken={csrfToken} userEmail={userEmail} artworks={artworks} onClose={() => setOpen(false)} />
      ) : null}
    </>
  );
}
