"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createRegistrationRequestAction,
  type ConsentActionState,
} from "@/modules/artists/actions/consent-actions";
import { CloseIcon, PlusIcon } from "@/components/ui/icons";

const INITIAL_STATE: ConsentActionState = { ok: false };

function CreateConsentModal({ csrfToken, onClose }: { csrfToken: string; onClose: () => void }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ConsentActionState, FormData>(
    createRegistrationRequestAction,
    INITIAL_STATE
  );

  useEffect(() => {
    if (state.ok) {
      onClose();
      router.refresh();
    }
  }, [state, onClose, router]);

  return (
    <div className="av-modal-root" role="dialog" aria-modal="true" aria-labelledby="create-consent-title">
      <button className="av-modal-scrim" aria-label="Close" onClick={onClose} />
      <div className="av-modal-panel">
        <div className="av-modal-head">
          <div>
            <p className="av-overview-eyebrow">Gallery-assisted registration</p>
            <h2 id="create-consent-title" className="av-section-title">Request Artist Consent</h2>
          </div>
          <button type="button" className="av-icon-btn" aria-label="Close" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <form action={action} className="av-modal-form">
          <input type="hidden" name="csrfToken" value={csrfToken} />

          <div className="av-field">
            <label className="av-label" htmlFor="consent-artist-email">Artist Email</label>
            <input
              id="consent-artist-email"
              name="artistEmail"
              className="av-input"
              type="email"
              required
              maxLength={320}
              placeholder="artist@example.com"
            />
            <p className="av-help">The artist must have an ArtVault artist account and approve this specific request.</p>
          </div>

          <div className="av-field">
            <label className="av-label" htmlFor="consent-title">Proposed Title</label>
            <input id="consent-title" name="proposedTitle" className="av-input" type="text" required maxLength={200} />
          </div>

          <div className="av-field">
            <label className="av-label" htmlFor="consent-medium">Proposed Medium</label>
            <input id="consent-medium" name="proposedMedium" className="av-input" type="text" required maxLength={120} />
          </div>

          <div className="av-field">
            <label className="av-label" htmlFor="consent-dimensions">Proposed Dimensions</label>
            <input
              id="consent-dimensions"
              name="proposedDimensions"
              className="av-input"
              type="text"
              required
              maxLength={120}
              placeholder="e.g. 60 × 90 cm"
            />
          </div>

          <div className="av-field">
            <label className="av-label" htmlFor="consent-created">Creation Date</label>
            <input
              id="consent-created"
              name="proposedCreationDate"
              className="av-input"
              type="date"
              required
              max={new Date().toISOString().slice(0, 10)}
            />
          </div>

          <p className="av-help">
            A consent request creates no artwork record. An artwork draft is created only after the artist accepts,
            and verification still requires a reviewer.
          </p>

          {!state.ok && state.message ? <p className="av-error" role="alert">{state.message}</p> : null}

          <div className="av-modal-actions">
            <button type="button" className="av-btn av-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="av-btn av-btn-primary" disabled={pending}>
              {pending ? "Sending…" : "Send Consent Request"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CreateConsentRequestButton({ csrfToken }: { csrfToken: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" className="av-btn av-btn-primary" onClick={() => setOpen(true)}>
        <PlusIcon width={18} height={18} />
        <span>Request Consent</span>
      </button>
      {open ? <CreateConsentModal csrfToken={csrfToken} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
