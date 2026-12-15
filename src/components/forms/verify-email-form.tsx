"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { verifyEmailCodeAction, resendVerificationCodeAction, type VerifyEmailActionState } from "@/modules/artists/actions/email-verification-actions";

const CODE_LENGTH = 8;
const CODE_TTL_SECONDS = 30;

function SubmitVerify({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();
  return <button className="av-btn av-btn-primary" type="submit" disabled={disabled || pending} style={{ width: "100%" }}>{pending ? "Verifying..." : "Verify email"}</button>;
}

function SubmitResend() {
  const { pending } = useFormStatus();
  return <button className="av-btn av-btn-secondary" type="submit" disabled={pending} style={{ width: "100%" }}>{pending ? "Sending..." : "Resend code"}</button>;
}

export function VerifyEmailForm({ sent, csrfToken }: { sent: boolean; csrfToken: string }) {
  const [verifyState, verifyAction] = useActionState<VerifyEmailActionState, FormData>(verifyEmailCodeAction, { ok: false });
  const [resendState, resendAction] = useActionState<VerifyEmailActionState, FormData>(resendVerificationCodeAction, { ok: false });
  const [code, setCode] = useState("");
  const [touched, setTouched] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(sent ? CODE_TTL_SECONDS : 0);
  const lastResendMessage = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const id = window.setInterval(() => setSecondsLeft((s) => (s > 0 ? s - 1 : 0)), 1000);
    return () => window.clearInterval(id);
  }, [secondsLeft]);

  useEffect(() => {
    if (resendState.ok && resendState.message && resendState.message !== lastResendMessage.current) {
      lastResendMessage.current = resendState.message;
      setSecondsLeft(CODE_TTL_SECONDS);
      setCode("");
      setTouched(false);
    } else if (resendState.message && resendState.message !== lastResendMessage.current) {
      lastResendMessage.current = resendState.message;
    }
  }, [resendState]);

  const expired = sent || lastResendMessage.current ? secondsLeft <= 0 : false;
  const trimmed = code.trimEnd();
  const empty = trimmed.trim() === "";
  const incomplete = !empty && trimmed.length < CODE_LENGTH;
  const fieldError = touched && empty ? "Verification code field cannot be empty" : touched && incomplete ? `Enter the ${CODE_LENGTH}-character code from your email` : "";
  const canSubmit = !expired && trimmed.length >= CODE_LENGTH;

  return (
    <div>
      {sent && !verifyState.message && !resendState.message ? <p className="av-help" role="status" style={{ marginTop: 0 }}>A verification code was sent to your email.</p> : null}
      {(sent || secondsLeft > 0 || expired) ? (
        <p className={expired ? "av-error" : "av-help"} role="status" style={{ marginTop: 0 }}>
          {expired ? "This verification code has expired. Request a new one." : `Code expires in ${secondsLeft}s.`}
        </p>
      ) : null}
      {verifyState.message ? <p className={verifyState.ok ? "av-help" : "av-error"} role={verifyState.ok ? "status" : "alert"}>{verifyState.message}</p> : null}
      <form action={verifyAction} noValidate onSubmit={(e) => {
        const next = code.trimEnd();
        if (next !== code) {
          setCode(next);
          const el = e.currentTarget.elements.namedItem("code");
          if (el instanceof HTMLInputElement) el.value = next;
        }
        setTouched(true);
        if (expired || next.trim() === "" || next.length < CODE_LENGTH) e.preventDefault();
      }} style={{ marginTop: 16 }}>
        <input type="hidden" name="csrfToken" value={csrfToken} />
        <div className="av-field">
          <label className="av-label" htmlFor="code">Verification code</label>
          <input
            className={`av-input${!fieldError && touched && canSubmit ? " av-input-success" : ""}`}
            id="code"
            name="code"
            type="text"
            inputMode="text"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            required
            maxLength={64}
            value={code}
            onChange={(e) => { setCode(e.target.value); if (touched) setTouched(true); }}
            onBlur={() => { setCode((v) => v.trimEnd()); setTouched(true); }}
            aria-invalid={fieldError ? true : undefined}
            aria-describedby={fieldError ? "code-error" : undefined}
          />
          {fieldError ? <p className="av-field-error" id="code-error" role="alert">{fieldError}</p> : null}
        </div>
        <div style={{ marginTop: 24 }}><SubmitVerify disabled={!canSubmit} /></div>
      </form>
      <form action={resendAction} style={{ marginTop: 12 }}>
        <input type="hidden" name="csrfToken" value={csrfToken} />
        <SubmitResend />
      </form>
      {resendState.message ? <p className={resendState.ok ? "av-help" : "av-error"} role={resendState.ok ? "status" : "alert"} style={{ marginTop: 12 }}>{resendState.message}</p> : null}
    </div>
  );
}