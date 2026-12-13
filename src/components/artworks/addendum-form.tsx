"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addArtworkAddendumAction,
  type AddendumActionState,
} from "@/modules/artworks/actions/addendum-actions";

const INITIAL: AddendumActionState = { ok: false };

export function AddendumForm({ csrfToken, artworkId }: { csrfToken: string; artworkId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [state, dispatch, pending] = useActionState<AddendumActionState, FormData>(
    addArtworkAddendumAction,
    INITIAL
  );

  useEffect(() => {
    if (state.ok) {
      setNote("");
      router.refresh();
    }
  }, [state, router]);

  return (
    <form action={dispatch} className="av-addendum-form">
      <input type="hidden" name="csrfToken" value={csrfToken} />
      <input type="hidden" name="artworkId" value={artworkId} />
      <label className="av-label" htmlFor="addendum-note">Add clarification</label>
      <textarea
        id="addendum-note"
        name="note"
        className="av-input av-addendum-textarea"
        rows={4}
        minLength={10}
        maxLength={2000}
        required
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Record a correction or clarification. The original verified record is preserved; this note is appended to the provenance history."
      />
      <div className="av-addendum-form-foot">
        <span className="av-help">{note.trim().length} / 2000 characters</span>
        <button type="submit" className="av-btn av-btn-primary" disabled={pending}>
          {pending ? "Recording…" : "Record addendum"}
        </button>
      </div>
      {state.message ? (
        <p className={state.ok ? "av-confirmed-note-text" : "av-error"} role="status">{state.message}</p>
      ) : null}
    </form>
  );
}
