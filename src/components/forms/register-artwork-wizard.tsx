"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  saveDraftAction,
  submitArtworkAction,
  type RegistrationActionState,
} from "@/modules/artworks/actions/registration-actions";
import {
  SUPPORTED_CURRENCIES,
  isSupportedCurrency,
  parseMajorAmountToMinor,
} from "@/lib/constants/currencies";

type DraftImage = {
  id: string;
  originalName: string;
  createdAt: string;
  sizeBytes: number | null;
  previewUrl: string;
  hasPendingDuplicateFlag: boolean;
};

type DraftCertificate = {
  id: string;
  originalName: string;
  uploadedAt: string;
  sizeBytes: number | null;
  previewUrl: string;
};

type Draft = {
  id: string;
  title: string;
  medium: string;
  creationDate: string;
  width: string;
  height: string;
  dimensionUnit: "cm" | "in";
  priceAmount: string;
  priceCurrency: string;
  priceType: "" | "ASKING_PRICE" | "ESTIMATED_VALUE" | "NOT_FOR_SALE";
  status: "DRAFT";
  images: DraftImage[];
  certificate: DraftCertificate | null;
} | null;

type Props = {
  csrfToken: string;
  artistName: string;
  verificationStatus: string;
  canRegisterFirstArtwork: boolean;
  isFirstRegistration: boolean;
  initialStep?: 1 | 2 | 3;
  draft: Draft;
};

type UploadTask = {
  localId: string;
  file: File;
  name: string;
  size: number;
  progress: number;
  status: "uploading" | "processing" | "error";
  errorMessage?: string;
};

type CertUploadState = {
  file: File;
  name: string;
  size: number;
  progress: number;
  status: "uploading" | "processing" | "error";
  errorMessage?: string;
  replace: boolean;
} | null;

const STEPS = [
  { id: 1, label: "Artwork Details" },
  { id: 2, label: "Images & Evidence" },
  { id: 3, label: "Review & Submit" },
] as const;

type Step = 1 | 2 | 3;

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_CERT_MIME = new Set(["application/pdf", "image/jpeg", "image/png"]);

const PHOTO_TIPS = [
  "Photograph the entire artwork.",
  "Use good, even lighting.",
  "Avoid strong glare and shadows.",
  "Keep the camera straight when possible.",
  "Ensure important details are visible.",
  "Avoid filters or edits that materially alter the artwork's appearance.",
] as const;

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function hasValue(v: string) {
  return v.trim().length > 0;
}

function validDate(v: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + "T00:00:00.000Z");
  if (Number.isNaN(d.getTime())) return false;
  return v <= todayIso();
}

function validDim(v: string) {
  return /^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) > 0;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "Private file";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function validateClientImage(file: File): string | null {
  if (file.size === 0) return "Selected file is empty.";
  if (file.size > MAX_UPLOAD_BYTES) return "Image exceeds the 10 MB maximum file size.";
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    return "Unsupported file format. Accepted formats: JPEG, PNG, WebP.";
  }
  return null;
}

function formatPriceDisplay(
  priceType: "" | "ASKING_PRICE" | "ESTIMATED_VALUE" | "NOT_FOR_SALE",
  priceCurrency: string,
  priceAmount: string
): string {
  if (priceType === "NOT_FOR_SALE") return "Not for sale";
  if ((priceType === "ASKING_PRICE" || priceType === "ESTIMATED_VALUE") && priceAmount.trim()) {
    const label = priceType === "ASKING_PRICE" ? "Asking price" : "Estimated value";
    return `${label}: ${priceCurrency} ${priceAmount.trim()}`;
  }
  return "Not disclosed";
}

function validateClientCert(file: File): string | null {
  if (file.size === 0) return "Selected document is empty.";
  if (file.size > MAX_UPLOAD_BYTES) return "Document exceeds the 10 MB maximum file size.";
  if (!ALLOWED_CERT_MIME.has(file.type)) {
    return "Unsupported file format. Accepted formats: PDF, JPEG, PNG.";
  }
  return null;
}

function uploadWithProgress<T>(params: {
  url: string;
  formData: FormData;
  csrfToken: string;
  onProgress: (percent: number, phase: "uploading" | "processing") => void;
}): Promise<T> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", params.url);
    xhr.setRequestHeader("x-csrf-token", params.csrfToken);
    xhr.responseType = "json";

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        params.onProgress(pct, pct >= 99 ? "processing" : "uploading");
      }
    };

    xhr.upload.onload = () => {
      params.onProgress(100, "processing");
    };

    xhr.onload = () => {
      const payload = xhr.response as { ok?: boolean; message?: string } | null;
      if (xhr.status >= 200 && xhr.status < 300 && payload?.ok) {
        resolve(payload as T);
      } else {
        reject(new Error(payload?.message || "Upload failed. Please try again."));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network interruption during upload. Your draft is preserved — retry when ready."));
    };

    xhr.onabort = () => {
      reject(new Error("Upload was interrupted. Retry to upload this file."));
    };

    xhr.send(params.formData);
  });
}

export function RegisterArtworkWizard(props: Props) {
  const router = useRouter();
  const search = useSearchParams();
  const [step, setStep] = useState<Step>(props.initialStep ?? 1);
  const [artworkId, setArtworkId] = useState<string>(props.draft?.id ?? "");
  const [title, setTitle] = useState(props.draft?.title ?? "");
  const [medium, setMedium] = useState(props.draft?.medium ?? "");
  const [creationDate, setCreationDate] = useState(props.draft?.creationDate ?? "");
  const [width, setWidth] = useState(props.draft?.width ?? "");
  const [height, setHeight] = useState(props.draft?.height ?? "");
  const [dimensionUnit, setDimensionUnit] = useState<"cm" | "in">(props.draft?.dimensionUnit ?? "cm");
  const [priceAmount, setPriceAmount] = useState(props.draft?.priceAmount ?? "");
  const [priceCurrency, setPriceCurrency] = useState(props.draft?.priceCurrency ?? "NGN");
  const [priceType, setPriceType] = useState<"" | "ASKING_PRICE" | "ESTIMATED_VALUE" | "NOT_FOR_SALE">(props.draft?.priceType ?? "");

  const [images, setImages] = useState<DraftImage[]>(props.draft?.images ?? []);
  const [certificate, setCertificate] = useState<DraftCertificate | null>(props.draft?.certificate ?? null);
  const [clientFileNames, setClientFileNames] = useState<Record<string, string>>({});

  const [imageQueue, setImageQueue] = useState<UploadTask[]>([]);
  const [imageDropError, setImageDropError] = useState<string | null>(null);
  const [imageNotice, setImageNotice] = useState<string | null>(null);
  const [removingImageIds, setRemovingImageIds] = useState<Record<string, boolean>>({});
  const [imageDragActive, setImageDragActive] = useState(false);

  const [certUpload, setCertUpload] = useState<CertUploadState>(null);
  const [certError, setCertError] = useState<string | null>(null);
  const [certNotice, setCertNotice] = useState<string | null>(null);
  const [certDragActive, setCertDragActive] = useState(false);
  const [removingCert, setRemovingCert] = useState(false);

  const [localError, setLocalError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [submissionConfirmed, setSubmissionConfirmed] = useState(false);

  const advanceAfterSaveRef = useRef(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const certInputRef = useRef<HTMLInputElement>(null);
  const certReplaceModeRef = useRef(false);
  const initialRef = useRef(
    JSON.stringify({ title, medium, creationDate, width, height, dimensionUnit, priceAmount, priceCurrency, priceType })
  );

  const [saveState, saveDraft, savePending] = useActionState<RegistrationActionState, FormData>(saveDraftAction, { ok: false });
  const [submitState, submitArtwork, submitPending] = useActionState<RegistrationActionState, FormData>(submitArtworkAction, { ok: false });

  useEffect(() => {
    setImages(props.draft?.images ?? []);
  }, [props.draft?.images]);

  useEffect(() => {
    setCertificate(props.draft?.certificate ?? null);
  }, [props.draft?.certificate]);

  function syncUrlState(nextDraftId: string, nextStep: Step) {
    if (!nextDraftId) return;
    const params = new URLSearchParams(search.toString());
    params.set("draft", nextDraftId);
    params.set("step", String(nextStep));
    router.replace(`/register-artwork?${params.toString()}`, { scroll: false });
  }

  useEffect(() => {
    if (saveState.ok && saveState.artworkId) {
      setArtworkId(saveState.artworkId);
      setDirty(false);
      initialRef.current = JSON.stringify({ title, medium, creationDate, width, height, dimensionUnit, priceAmount, priceCurrency, priceType });
      const targetStep: Step = advanceAfterSaveRef.current ? 2 : step;
      syncUrlState(saveState.artworkId, targetStep);
      if (advanceAfterSaveRef.current) {
        advanceAfterSaveRef.current = false;
        setLocalError(null);
        setStep(2);
      }
    } else if (saveState.message && !saveState.ok) {
      advanceAfterSaveRef.current = false;
    }
  }, [saveState]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const detailsValid =
    hasValue(title) &&
    hasValue(medium) &&
    validDate(creationDate) &&
    validDim(width) &&
    validDim(height) &&
    (dimensionUnit === "cm" || dimensionUnit === "in");
  const hasImage = images.length > 0;
  const isImageUploading = imageQueue.some((t) => t.status === "uploading" || t.status === "processing");
  const isCertUploading = certUpload?.status === "uploading" || certUpload?.status === "processing";
  const isAnyUploadInProgress = isImageUploading || isCertUploading;
  const canProceedToReview = detailsValid && hasImage && !isAnyUploadInProgress;

  const blockedFirst = props.isFirstRegistration && !props.canRegisterFirstArtwork;
  const registrationBlocked = blockedFirst;

  function markDirty(
    next: Partial<{
      title: string;
      medium: string;
      creationDate: string;
      width: string;
      height: string;
      dimensionUnit: "cm" | "in";
      priceAmount: string;
      priceCurrency: string;
      priceType: "" | "ASKING_PRICE" | "ESTIMATED_VALUE" | "NOT_FOR_SALE";
    }>
  ) {
    const snapshot = { title, medium, creationDate, width, height, dimensionUnit, priceAmount, priceCurrency, priceType, ...next };
    setDirty(JSON.stringify(snapshot) !== initialRef.current);
  }

  function goToStep(nextStep: Step) {
    setLocalError(null);
    setStep(nextStep);
    if (artworkId) syncUrlState(artworkId, nextStep);
  }

  function handleStep1Continue(e: React.MouseEvent<HTMLButtonElement>) {
    setLocalError(null);
    if (!detailsValid) {
      e.preventDefault();
      setLocalError("Complete all required artwork details before continuing.");
      return;
    }
    if (artworkId && !dirty) {
      e.preventDefault();
      goToStep(2);
      return;
    }
    advanceAfterSaveRef.current = true;
  }

  function goToReview() {
    setLocalError(null);
    if (isAnyUploadInProgress) {
      setLocalError("Wait for active file uploads to complete before continuing.");
      return;
    }
    if (!hasImage) {
      setLocalError("Upload at least one artwork image to continue.");
      return;
    }
    if (!detailsValid) {
      setLocalError("Artwork details are incomplete. Return to Step 1.");
      goToStep(1);
      return;
    }
    goToStep(3);
  }

  function goBack() {
    setLocalError(null);
    goToStep(step === 1 ? 1 : ((step - 1) as Step));
  }

  const stepState = (id: number): "current" | "complete" | "upcoming" => {
    if (id === step) return "current";
    if (id === 1 && detailsValid && artworkId && step > 1) return "complete";
    if (id === 2 && hasImage && step > 2) return "complete";
    return "upcoming";
  };

  async function runSingleImageUpload(task: UploadTask) {
    if (!artworkId || registrationBlocked) return;
    const fd = new FormData();
    fd.set("csrfToken", props.csrfToken);
    fd.set("file", task.file);

    try {
      const res = await uploadWithProgress<{
        ok: true;
        imageId: string;
        artworkId: string;
        sizeBytes: number;
        createdAt: string;
        previewUrl: string;
        hasPendingDuplicateFlag: boolean;
      }>({
        url: `/api/artworks/${encodeURIComponent(artworkId)}/images`,
        formData: fd,
        csrfToken: props.csrfToken,
        onProgress: (progress, status) => {
          setImageQueue((prev) =>
            prev.map((item) => (item.localId === task.localId ? { ...item, progress, status } : item))
          );
        },
      });

      setImageQueue((prev) => prev.filter((item) => item.localId !== task.localId));
      setClientFileNames((prev) => ({ ...prev, [res.imageId]: task.name }));
      setImages((prev) => {
        if (prev.some((img) => img.id === res.imageId)) return prev;
        return [
          ...prev,
          {
            id: res.imageId,
            originalName: task.name,
            createdAt: res.createdAt,
            sizeBytes: res.sizeBytes,
            previewUrl: res.previewUrl,
            hasPendingDuplicateFlag: res.hasPendingDuplicateFlag,
          },
        ];
      });
      setImageNotice(
        res.hasPendingDuplicateFlag
          ? `"${task.name}" uploaded and hashed. A possible visual similarity was detected and routed for human review.`
          : `"${task.name}" uploaded, hashed, and stored privately.`
      );
      setLocalError(null);
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed. Please try again.";
      setImageQueue((prev) =>
        prev.map((item) =>
          item.localId === task.localId ? { ...item, status: "error", errorMessage: message } : item
        )
      );
    }
  }

  function handleImageFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0 || registrationBlocked || !artworkId) return;
    setImageDropError(null);
    setImageNotice(null);
    setLocalError(null);

    const errors: string[] = [];
    const tasks: UploadTask[] = [];
    for (const file of Array.from(fileList)) {
      const err = validateClientImage(file);
      if (err) {
        errors.push(`${file.name}: ${err}`);
      } else {
        tasks.push({
          localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          file,
          name: file.name,
          size: file.size,
          progress: 0,
          status: "uploading",
        });
      }
    }

    if (errors.length > 0) {
      setImageDropError(errors[0]);
    }
    if (imageInputRef.current) imageInputRef.current.value = "";
    if (tasks.length === 0) return;

    setImageQueue((prev) => [...prev, ...tasks]);
    for (const task of tasks) {
      void runSingleImageUpload(task);
    }
  }

  async function handleRemoveImage(imageId: string) {
    if (!artworkId) return;
    setRemovingImageIds((prev) => ({ ...prev, [imageId]: true }));
    setImageDropError(null);
    setImageNotice(null);
    try {
      const response = await fetch(`/api/artworks/${encodeURIComponent(artworkId)}/images/${encodeURIComponent(imageId)}`, {
        method: "DELETE",
        headers: { "x-csrf-token": props.csrfToken },
      });
      const payload = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      if (!response.ok || !payload?.ok) {
        setImageDropError(payload?.message || "Unable to remove image.");
        return;
      }
      setImages((prev) => prev.filter((img) => img.id !== imageId));
      router.refresh();
    } catch {
      setImageDropError("Network error while removing image. Please try again.");
    } finally {
      setRemovingImageIds((prev) => {
        const next = { ...prev };
        delete next[imageId];
        return next;
      });
    }
  }

  async function runCertificateUpload(file: File, replace: boolean) {
    if (!artworkId || registrationBlocked) return;
    setCertError(null);
    setCertNotice(null);

    const nextState: CertUploadState = {
      file,
      name: file.name,
      size: file.size,
      progress: 0,
      status: "uploading",
      replace,
    };
    setCertUpload(nextState);

    const fd = new FormData();
    fd.set("csrfToken", props.csrfToken);
    fd.set("file", file);
    if (replace) fd.set("replace", "true");

    try {
      const res = await uploadWithProgress<{
        ok: true;
        certificateId: string;
        artworkId: string;
        sizeBytes: number;
        uploadedAt: string;
        previewUrl: string;
      }>({
        url: `/api/artworks/${encodeURIComponent(artworkId)}/certificate`,
        formData: fd,
        csrfToken: props.csrfToken,
        onProgress: (progress, status) => {
          setCertUpload((prev) => (prev ? { ...prev, progress, status } : prev));
        },
      });

      setCertUpload(null);
      setClientFileNames((prev) => ({ ...prev, [res.certificateId]: file.name }));
      setCertificate({
        id: res.certificateId,
        originalName: file.name,
        uploadedAt: res.uploadedAt,
        sizeBytes: res.sizeBytes,
        previewUrl: res.previewUrl,
      });
      setCertNotice(`"${file.name}" uploaded and hashed privately.`);
      router.refresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Certificate upload failed.";
      setCertUpload((prev) => (prev ? { ...prev, status: "error", errorMessage: message } : prev));
    }
  }

  function handleCertificateFile(fileList: FileList | null, replace: boolean) {
    const file = fileList?.[0];
    if (certInputRef.current) certInputRef.current.value = "";
    if (!file || registrationBlocked || !artworkId) return;
    const err = validateClientCert(file);
    if (err) {
      setCertError(err);
      return;
    }
    void runCertificateUpload(file, replace);
  }

  async function handleRemoveCertificate() {
    if (!artworkId || !certificate) return;
    setRemovingCert(true);
    setCertError(null);
    setCertNotice(null);
    try {
      const response = await fetch(
        `/api/artworks/${encodeURIComponent(artworkId)}/certificate?certificateId=${encodeURIComponent(certificate.id)}`,
        {
          method: "DELETE",
          headers: { "x-csrf-token": props.csrfToken },
        }
      );
      const payload = (await response.json().catch(() => null)) as { ok?: boolean; message?: string } | null;
      if (!response.ok || !payload?.ok) {
        setCertError(payload?.message || "Unable to remove certificate.");
        return;
      }
      setCertificate(null);
      router.refresh();
    } catch {
      setCertError("Network error while removing certificate. Please try again.");
    } finally {
      setRemovingCert(false);
    }
  }

  const verificationLabel =
    props.verificationStatus === "PASSED"
      ? "Passed"
      : props.verificationStatus === "FAILED"
        ? "Failed"
        : "Pending";

  const stepHeader =
    step === 2
      ? {
          eyebrow: "ARTWORK REGISTRATION",
          title: "Images & evidence",
          subtitle:
            "Add clear photographs of your artwork and any supporting documentation. These help establish its digital identity and support the verification process.",
          privacyNote: "Your uploaded files are stored securely and are not publicly accessible by default.",
        }
      : step === 3
        ? {
            eyebrow: "ARTWORK REGISTRATION",
            title: "Review & Submit",
            subtitle:
              "Confirm your artwork metadata, uploaded images, and optional supporting documentation before submitting for human review.",
            privacyNote: "Core artwork details become immutable after verification.",
          }
        : {
            eyebrow: "ARTWORK REGISTRATION",
            title: "Register an artwork",
            subtitle:
              "Create a digital identity for your physical artwork and begin building its provenance record.",
            privacyNote: null,
          };

  return (
    <main className="av-reg-page">
      <section className="av-reg-header">
        <div className="av-reg-header-copy">
          <p className="av-overview-eyebrow">{stepHeader.eyebrow}</p>
          <h1 className="av-page-title">{stepHeader.title}</h1>
          <p className="av-page-subtitle">{stepHeader.subtitle}</p>
          {stepHeader.privacyNote ? (
            <p className="av-reg-privacy-note">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4" y="11" width="16" height="9" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              <span>{stepHeader.privacyNote}</span>
            </p>
          ) : null}
        </div>
        <div className="av-reg-header-action">
          <Link className="av-btn av-btn-secondary" href="/collections">
            Back to Collection
          </Link>
        </div>
      </section>

      <div className="av-card av-reg-stepper" aria-label="Registration progress">
        <div className="av-reg-progress">
          {STEPS.map((s, idx) => {
            const state = stepState(s.id);
            const canClick =
              s.id < step ||
              (s.id === 2 && detailsValid && Boolean(artworkId)) ||
              (s.id === 3 && canProceedToReview && Boolean(artworkId));
            return (
              <div key={s.id} className={`av-reg-step ${state}`}>
                <button
                  type="button"
                  className="av-reg-step-btn"
                  onClick={() => {
                    if (canClick) goToStep(s.id as Step);
                  }}
                  aria-current={state === "current" ? "step" : undefined}
                  aria-disabled={!canClick && state !== "current"}
                >
                  <span className="av-reg-step-num" aria-hidden="true">
                    {state === "complete" ? "✓" : s.id}
                  </span>
                  <span className="av-reg-step-label">
                    <span className="av-reg-step-kicker">Step {s.id}</span>
                    {s.label}
                  </span>
                </button>
                {idx < STEPS.length - 1 ? <span className="av-reg-step-line" aria-hidden="true" /> : null}
              </div>
            );
          })}
        </div>
      </div>

      {blockedFirst ? (
        <div className="av-card av-reg-gate" role="alert">
          <p className="av-reg-gate-title">Identity verification required before first registration</p>
          <p className="av-reg-gate-text">
            {props.verificationStatus === "FAILED"
              ? "Your identity verification did not pass. Resolve the verification issue before registering your first artwork."
              : "Your identity verification is currently pending. You can preview these fields, but your first artwork draft cannot be saved or submitted until identity verification passes."}
          </p>
        </div>
      ) : null}

      <div className="av-reg-workspace">
        <div className="av-reg-main">
          {step === 1 ? (
            <section className="av-card av-reg-card">
              <div className="av-reg-card-head">
                <h2 className="av-reg-card-title">Artwork details</h2>
                <p className="av-reg-card-sub">
                  Provide the core metadata that identifies this physical piece. Core details become immutable once verified.
                </p>
              </div>

              <form action={saveDraft} className="av-reg-form" onSubmit={() => setLocalError(null)}>
                <input type="hidden" name="csrfToken" value={props.csrfToken} />
                <input type="hidden" name="artworkId" value={artworkId} />

                <div className="av-field">
                  <label className="av-label" htmlFor="title">
                    Artwork title <span className="av-req">*</span>
                  </label>
                  <input
                    id="title"
                    name="title"
                    className="av-input"
                    required
                    maxLength={200}
                    placeholder="e.g. Indigo Market, Dusk"
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      markDirty({ title: e.target.value });
                    }}
                  />
                </div>

                <div className="av-field">
                  <label className="av-label" htmlFor="medium">
                    Medium <span className="av-req">*</span>
                  </label>
                  <input
                    id="medium"
                    name="medium"
                    className="av-input"
                    required
                    maxLength={120}
                    placeholder="e.g. Oil on linen"
                    value={medium}
                    onChange={(e) => {
                      setMedium(e.target.value);
                      markDirty({ medium: e.target.value });
                    }}
                  />
                </div>

                <div className="av-reg-grid-2">
                  <div className="av-field">
                    <label className="av-label" htmlFor="creationDate">
                      Creation date <span className="av-req">*</span>
                    </label>
                    <input
                      id="creationDate"
                      name="creationDate"
                      className="av-input"
                      type="date"
                      required
                      max={todayIso()}
                      value={creationDate}
                      onChange={(e) => {
                        setCreationDate(e.target.value);
                        markDirty({ creationDate: e.target.value });
                      }}
                    />
                  </div>
                  <div className="av-field">
                    <label className="av-label" htmlFor="dimensionUnit">
                      Dimension unit <span className="av-req">*</span>
                    </label>
                    <select
                      id="dimensionUnit"
                      name="dimensionUnit"
                      className="av-select"
                      value={dimensionUnit}
                      onChange={(e) => {
                        const v = e.target.value === "in" ? "in" : "cm";
                        setDimensionUnit(v);
                        markDirty({ dimensionUnit: v });
                      }}
                    >
                      <option value="cm">Centimetres (cm)</option>
                      <option value="in">Inches (in)</option>
                    </select>
                  </div>
                </div>

                <div className="av-reg-dim-group">
                  <div className="av-reg-grid-2">
                    <div className="av-field">
                      <label className="av-label" htmlFor="width">
                        Width ({dimensionUnit}) <span className="av-req">*</span>
                      </label>
                      <input
                        id="width"
                        name="width"
                        className="av-input"
                        required
                        inputMode="decimal"
                        placeholder={dimensionUnit === "cm" ? "e.g. 120" : "e.g. 48"}
                        value={width}
                        onChange={(e) => {
                          setWidth(e.target.value);
                          markDirty({ width: e.target.value });
                        }}
                      />
                    </div>
                    <div className="av-field">
                      <label className="av-label" htmlFor="height">
                        Height ({dimensionUnit}) <span className="av-req">*</span>
                      </label>
                      <input
                        id="height"
                        name="height"
                        className="av-input"
                        required
                        inputMode="decimal"
                        placeholder={dimensionUnit === "cm" ? "e.g. 100" : "e.g. 40"}
                        value={height}
                        onChange={(e) => {
                          setHeight(e.target.value);
                          markDirty({ height: e.target.value });
                        }}
                      />
                    </div>
                  </div>
                  <p className="av-help">
                    Stored as normalized physical dimensions (width × height {dimensionUnit}).
                  </p>
                </div>

                <div className="av-reg-dim-group">
                  <div>
                    <h3 className="av-reg-review-title">Artwork pricing</h3>
                    <p className="av-help" style={{ marginTop: 4 }}>
                      Add the asking price or estimated value of your artwork. This information helps document the value associated with your artwork.
                    </p>
                  </div>

                  <div className="av-reg-grid-2">
                    <div className="av-field">
                      <label className="av-label" htmlFor="priceAmount">
                        Artwork price <span className="av-reg-optional" style={{ marginLeft: 6 }}>OPTIONAL</span>
                      </label>
                      <input
                        id="priceAmount"
                        name="priceAmount"
                        className="av-input"
                        inputMode="decimal"
                        maxLength={30}
                        placeholder="Enter artwork price"
                        value={priceAmount}
                        disabled={priceType === "NOT_FOR_SALE"}
                        onChange={(e) => {
                          setPriceAmount(e.target.value);
                          markDirty({ priceAmount: e.target.value });
                        }}
                      />
                    </div>
                    <div className="av-field">
                      <label className="av-label" htmlFor="priceCurrency">
                        Currency
                      </label>
                      <select
                        id="priceCurrency"
                        name="priceCurrency"
                        className="av-select"
                        value={priceCurrency}
                        onChange={(e) => {
                          setPriceCurrency(e.target.value);
                          markDirty({ priceCurrency: e.target.value });
                        }}
                      >
                        {SUPPORTED_CURRENCIES.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="av-field">
                    <label className="av-label" htmlFor="priceType">
                      Price type
                    </label>
                    <select
                      id="priceType"
                      name="priceType"
                      className="av-select"
                      value={priceType}
                      onChange={(e) => {
                        const nextType = e.target.value as "" | "ASKING_PRICE" | "ESTIMATED_VALUE" | "NOT_FOR_SALE";
                        setPriceType(nextType);
                        if (nextType === "" || nextType === "NOT_FOR_SALE") {
                          setPriceAmount("");
                          markDirty({ priceType: nextType, priceAmount: "" });
                        } else {
                          markDirty({ priceType: nextType });
                        }
                      }}
                    >
                      <option value="">Not specified</option>
                      <option value="ASKING_PRICE">Asking Price</option>
                      <option value="ESTIMATED_VALUE">Estimated Value</option>
                      <option value="NOT_FOR_SALE">Not For Sale</option>
                    </select>
                  </div>

                  <p className="av-help">
                    Pricing is optional and can be left blank if you do not wish to disclose a value.
                  </p>
                </div>

                {localError ? (
                  <p className="av-reg-feedback av-reg-feedback-err" role="alert">
                    {localError}
                  </p>
                ) : null}
                {saveState.message ? (
                  <p
                    className={`av-reg-feedback ${saveState.ok ? "av-reg-feedback-ok" : "av-reg-feedback-err"}`}
                    role="status"
                  >
                    {saveState.message}
                  </p>
                ) : null}

                <div className="av-reg-actions">
                  <div className="av-reg-actions-left">
                    <button
                      type="submit"
                      className="av-btn av-btn-secondary"
                      disabled={savePending || registrationBlocked}
                      onClick={() => {
                        advanceAfterSaveRef.current = false;
                      }}
                    >
                      {savePending && !advanceAfterSaveRef.current ? "Saving..." : "Save as Draft"}
                    </button>
                  </div>
                  <div className="av-reg-actions-right">
                    <button
                      type="submit"
                      className="av-btn av-btn-primary"
                      disabled={savePending || !detailsValid || registrationBlocked}
                      onClick={handleStep1Continue}
                    >
                      {savePending && advanceAfterSaveRef.current ? "Saving..." : "Continue"}
                    </button>
                  </div>
                </div>
              </form>
            </section>
          ) : null}

          {step === 2 ? (
            <>
              {/* SECTION A: ARTWORK IMAGES */}
              <section className="av-card av-reg-card" aria-labelledby="section-artwork-images-title">
                <div className="av-reg-card-head">
                  <h2 id="section-artwork-images-title" className="av-reg-card-title">
                    Upload artwork images
                  </h2>
                  <p className="av-reg-card-sub">
                    Photograph your artwork clearly so its details can be seen and recorded.
                  </p>
                </div>

                <div
                  className={`av-upload-zone${imageDragActive ? " is-dragover" : ""}${registrationBlocked ? " is-disabled" : ""}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (!registrationBlocked) setImageDragActive(true);
                  }}
                  onDragLeave={() => setImageDragActive(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setImageDragActive(false);
                    handleImageFiles(e.dataTransfer.files);
                  }}
                >
                  <span className="av-upload-icon" aria-hidden="true">
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="16" rx="2" />
                      <circle cx="8.5" cy="9" r="1.2" />
                      <path d="m21 15-4.8-4.8a1 1 0 0 0-1.4 0L5 20" />
                    </svg>
                  </span>
                  <p className="av-upload-title">Drag and drop your artwork images here</p>
                  <p className="av-upload-text">or browse files from your device.</p>
                  <button
                    type="button"
                    className="av-btn av-btn-secondary av-upload-browse-btn"
                    disabled={registrationBlocked}
                    onClick={() => imageInputRef.current?.click()}
                  >
                    Browse files
                  </button>
                  <p className="av-upload-meta">Supported: JPEG, PNG, WebP · Maximum 10 MB per image</p>
                  <p className="av-upload-quality-note">
                    Include the full artwork in at least one photograph. Additional views can help provide a more complete visual record.
                  </p>
                </div>

                <input
                  ref={imageInputRef}
                  id="artwork-image"
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  aria-label="Upload artwork images"
                  disabled={registrationBlocked}
                  onChange={(e) => handleImageFiles(e.target.files)}
                />

                {imageDropError ? (
                  <p className="av-reg-feedback av-reg-feedback-err" style={{ marginTop: 14 }} role="alert">
                    {imageDropError}
                  </p>
                ) : null}

                {imageNotice ? (
                  <p className="av-reg-feedback av-reg-feedback-ok" style={{ marginTop: 14 }} role="status">
                    {imageNotice}
                  </p>
                ) : null}

                {imageQueue.length > 0 ? (
                  <ul className="av-reg-upload-queue" aria-label="Active image uploads">
                    {imageQueue.map((task) => (
                      <li key={task.localId} className={`av-reg-queue-row${task.status === "error" ? " is-error" : ""}`}>
                        <div className="av-reg-queue-top">
                          <div className="av-reg-file-meta">
                            <p className="av-reg-file-name">{task.name}</p>
                            <p className="av-reg-file-sub">
                              {formatBytes(task.size)} ·{" "}
                              {task.status === "uploading"
                                ? `Uploading ${task.progress}%`
                                : task.status === "processing"
                                  ? "Hashing and checking similarity..."
                                  : "Upload failed"}
                            </p>
                          </div>
                          {task.status === "error" ? (
                            <div className="av-upload-selected-actions">
                              <button
                                type="button"
                                className="av-btn av-btn-secondary av-reg-remove-btn"
                                onClick={() => {
                                  setImageQueue((prev) =>
                                    prev.map((item) =>
                                      item.localId === task.localId
                                        ? { ...item, progress: 0, status: "uploading", errorMessage: undefined }
                                        : item
                                    )
                                  );
                                  void runSingleImageUpload({
                                    ...task,
                                    progress: 0,
                                    status: "uploading",
                                    errorMessage: undefined,
                                  });
                                }}
                              >
                                Retry
                              </button>
                              <button
                                type="button"
                                className="av-btn av-btn-secondary av-reg-remove-btn"
                                onClick={() =>
                                  setImageQueue((prev) => prev.filter((item) => item.localId !== task.localId))
                                }
                              >
                                Dismiss
                              </button>
                            </div>
                          ) : null}
                        </div>
                        {task.status !== "error" ? (
                          <div className="av-progress-track" role="progressbar" aria-valuenow={task.progress} aria-valuemin={0} aria-valuemax={100}>
                            <div className="av-progress-fill" style={{ width: `${task.progress}%` }} />
                          </div>
                        ) : (
                          <p className="av-reg-queue-error" role="alert">
                            {task.errorMessage}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : null}

                <div className="av-reg-file-list">
                  <div className="av-reg-file-list-head">
                    <p className="av-reg-file-list-title">Uploaded photographs</p>
                    <p className="av-reg-file-list-meta">
                      {images.length} image{images.length === 1 ? "" : "s"}
                    </p>
                  </div>

                  {images.length === 0 ? (
                    <div className="av-reg-empty-files">
                      <p className="av-reg-empty-files-title">No artwork images uploaded yet</p>
                      <p className="av-reg-empty-files-text">
                        Upload at least one clear photograph of the artwork before continuing to review.
                      </p>
                    </div>
                  ) : (
                    <div className="av-reg-preview-grid">
                      {images.map((img, index) => {
                        const displayName = clientFileNames[img.id] ?? img.originalName;
                        const isPrimary = index === 0;
                        const isRemoving = Boolean(removingImageIds[img.id]);
                        return (
                          <article key={img.id} className="av-reg-preview-card">
                            <div className="av-reg-preview-media">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={img.previewUrl}
                                alt={displayName}
                                className="av-reg-preview-img"
                              />
                              {isPrimary ? (
                                <span className="av-reg-primary-tag">Primary display</span>
                              ) : null}
                            </div>
                            <div className="av-reg-preview-body">
                              <div className="av-reg-preview-head">
                                <p className="av-reg-file-name" title={displayName}>
                                  {displayName}
                                </p>
                                <span className="av-reg-uploaded-pill">Uploaded</span>
                              </div>
                              <p className="av-reg-file-sub">
                                {formatBytes(img.sizeBytes)} · Hashed &amp; stored privately
                              </p>
                              {img.hasPendingDuplicateFlag ? (
                                <p className="av-reg-flag-note" role="note">
                                  <strong>Flagged for human review:</strong> A similar image exists in the registry. A reviewer will examine this match.
                                </p>
                              ) : null}
                              <div className="av-reg-preview-actions">
                                <button
                                  type="button"
                                  className="av-btn av-btn-secondary av-reg-remove-btn"
                                  disabled={isRemoving}
                                  onClick={() => void handleRemoveImage(img.id)}
                                >
                                  {isRemoving ? "Removing..." : "Remove"}
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="av-reg-guidance-grid">
                  <div className="av-reg-subtle-panel av-reg-subtle-panel-muted">
                    <p className="av-reg-subtle-title">Tips for better artwork photographs</p>
                    <ul className="av-reg-tips-list">
                      {PHOTO_TIPS.map((tip) => (
                        <li key={tip} className="av-reg-tip-item">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="m5 12 5 5L20 7" />
                          </svg>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="av-reg-subtle-panel">
                    <p className="av-reg-subtle-title">How ArtVault checks image similarity</p>
                    <p className="av-reg-subtle-text">
                      ArtVault compares uploaded images with images already in the registry to identify possible similarities. If a possible match is detected, a human reviewer examines it. A similarity match does not automatically mean an artwork is fraudulent.
                    </p>
                  </div>
                </div>
              </section>

              {/* SECTION B: CERTIFICATE & SUPPORTING EVIDENCE */}
              <section className="av-card av-reg-card av-reg-card-secondary" aria-labelledby="section-certificate-title">
                <div className="av-reg-card-head av-reg-card-head-tight">
                  <div className="av-reg-evidence-title-row">
                    <h2 id="section-certificate-title" className="av-reg-card-title">
                      Certificate of authenticity
                    </h2>
                    <span className="av-reg-optional">OPTIONAL</span>
                  </div>
                  <p className="av-reg-card-sub">
                    If you have a certificate or supporting document for this artwork, you can upload it here.
                  </p>
                </div>

                <div className="av-reg-disclosure" role="note">
                  <p className="av-reg-disclosure-title">Important: Certificate verification</p>
                  <p className="av-reg-disclosure-text">
                    ArtVault securely stores and hashes uploaded certificates, but does not verify whether the organization that issued a certificate is legitimate.
                  </p>
                </div>

                <input
                  ref={certInputRef}
                  id="certificate-file"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  className="sr-only"
                  aria-label="Upload certificate of authenticity"
                  disabled={registrationBlocked}
                  onChange={(e) => handleCertificateFile(e.target.files, certReplaceModeRef.current)}
                />

                {!certificate ? (
                  <div
                    className={`av-reg-cert-drop${certDragActive ? " is-dragover" : ""}${registrationBlocked ? " is-disabled" : ""}`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (!registrationBlocked) setCertDragActive(true);
                    }}
                    onDragLeave={() => setCertDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setCertDragActive(false);
                      certReplaceModeRef.current = false;
                      handleCertificateFile(e.dataTransfer.files, false);
                    }}
                  >
                    <div className="av-reg-cert-drop-left">
                      <span className="av-reg-file-thumb" aria-hidden="true">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <path d="M14 2v6h6" />
                          <path d="M12 18v-6" />
                          <path d="m9.5 14.5 2.5-2.5 2.5 2.5" />
                        </svg>
                      </span>
                      <div>
                        <p className="av-reg-file-name">Drag and drop a certificate document here</p>
                        <p className="av-reg-file-sub">Supported: PDF, JPEG, PNG · Maximum 10 MB</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="av-btn av-btn-secondary av-reg-remove-btn"
                      disabled={registrationBlocked || isCertUploading}
                      onClick={() => {
                        certReplaceModeRef.current = false;
                        certInputRef.current?.click();
                      }}
                    >
                      Browse files
                    </button>
                  </div>
                ) : (
                  <div className="av-reg-file-row">
                    <div className="av-reg-file-thumb" aria-hidden="true">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <path d="M14 2v6h6" />
                      </svg>
                    </div>
                    <div className="av-reg-file-meta">
                      <p className="av-reg-file-name">{clientFileNames[certificate.id] ?? certificate.originalName}</p>
                      <p className="av-reg-file-sub">
                        {formatBytes(certificate.sizeBytes)} · Uploaded &amp; hashed for integrity (not issuer-verified)
                      </p>
                    </div>
                    <div className="av-upload-selected-actions">
                      <button
                        type="button"
                        className="av-btn av-btn-secondary av-reg-remove-btn"
                        disabled={removingCert || isCertUploading}
                        onClick={() => {
                          certReplaceModeRef.current = true;
                          certInputRef.current?.click();
                        }}
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        className="av-btn av-btn-secondary av-reg-remove-btn"
                        disabled={removingCert || isCertUploading}
                        onClick={() => void handleRemoveCertificate()}
                      >
                        {removingCert ? "Removing..." : "Remove"}
                      </button>
                    </div>
                  </div>
                )}

                {certUpload ? (
                  <div className={`av-reg-queue-row${certUpload.status === "error" ? " is-error" : ""}`} style={{ marginTop: 14 }}>
                    <div className="av-reg-queue-top">
                      <div className="av-reg-file-meta">
                        <p className="av-reg-file-name">{certUpload.name}</p>
                        <p className="av-reg-file-sub">
                          {formatBytes(certUpload.size)} ·{" "}
                          {certUpload.status === "uploading"
                            ? `Uploading ${certUpload.progress}%`
                            : certUpload.status === "processing"
                              ? "Hashing & storing privately..."
                              : "Upload failed"}
                        </p>
                      </div>
                      {certUpload.status === "error" ? (
                        <div className="av-upload-selected-actions">
                          <button
                            type="button"
                            className="av-btn av-btn-secondary av-reg-remove-btn"
                            onClick={() => void runCertificateUpload(certUpload.file, certUpload.replace)}
                          >
                            Retry
                          </button>
                          <button
                            type="button"
                            className="av-btn av-btn-secondary av-reg-remove-btn"
                            onClick={() => setCertUpload(null)}
                          >
                            Dismiss
                          </button>
                        </div>
                      ) : null}
                    </div>
                    {certUpload.status !== "error" ? (
                      <div className="av-progress-track" role="progressbar" aria-valuenow={certUpload.progress} aria-valuemin={0} aria-valuemax={100}>
                        <div className="av-progress-fill" style={{ width: `${certUpload.progress}%` }} />
                      </div>
                    ) : (
                      <p className="av-reg-queue-error" role="alert">
                        {certUpload.errorMessage}
                      </p>
                    )}
                  </div>
                ) : null}

                {certError ? (
                  <p className="av-reg-feedback av-reg-feedback-err" style={{ marginTop: 14 }} role="alert">
                    {certError}
                  </p>
                ) : null}

                {certNotice ? (
                  <p className="av-reg-feedback av-reg-feedback-ok" style={{ marginTop: 14 }} role="status">
                    {certNotice}
                  </p>
                ) : null}
              </section>

              {/* BOTTOM ACTION BAR */}
              <section className="av-card av-reg-actions-card" aria-label="Step navigation">
                {localError ? (
                  <p className="av-reg-feedback av-reg-feedback-err" style={{ marginBottom: 16 }} role="alert">
                    {localError}
                  </p>
                ) : null}
                {saveState.message ? (
                  <p
                    className={`av-reg-feedback ${saveState.ok ? "av-reg-feedback-ok" : "av-reg-feedback-err"}`}
                    style={{ marginBottom: 16 }}
                    role="status"
                  >
                    {saveState.message}
                  </p>
                ) : null}

                <div className="av-reg-actions av-reg-actions-flush">
                  <div className="av-reg-actions-left">
                    <button type="button" className="av-btn av-btn-secondary" onClick={goBack}>
                      Back
                    </button>
                  </div>
                  <div className="av-reg-actions-right">
                    <form action={saveDraft}>
                      <input type="hidden" name="csrfToken" value={props.csrfToken} />
                      <input type="hidden" name="artworkId" value={artworkId} />
                      <input type="hidden" name="title" value={title} />
                      <input type="hidden" name="medium" value={medium} />
                      <input type="hidden" name="creationDate" value={creationDate} />
                      <input type="hidden" name="width" value={width} />
                      <input type="hidden" name="height" value={height} />
                      <input type="hidden" name="dimensionUnit" value={dimensionUnit} />
                    <input type="hidden" name="priceType" value={priceType} />
                    <input type="hidden" name="priceCurrency" value={priceType === "ASKING_PRICE" || priceType === "ESTIMATED_VALUE" ? priceCurrency : ""} />
                    <input type="hidden" name="priceAmount" value={priceType === "ASKING_PRICE" || priceType === "ESTIMATED_VALUE" ? priceAmount : ""} />
                      <button
                        type="submit"
                        className="av-btn av-btn-secondary"
                        disabled={savePending || registrationBlocked}
                        onClick={() => {
                          advanceAfterSaveRef.current = false;
                        }}
                      >
                        {savePending ? "Saving..." : "Save as Draft"}
                      </button>
                    </form>
                    <button
                      type="button"
                      className="av-btn av-btn-primary"
                      disabled={isAnyUploadInProgress || registrationBlocked || !detailsValid}
                      onClick={goToReview}
                    >
                      {isAnyUploadInProgress ? "Uploading..." : "Continue"}
                    </button>
                  </div>
                </div>
              </section>
            </>
          ) : null}

          {step === 3 ? (
            <section className="av-card av-reg-card">
              <div className="av-reg-card-head">
                <h2 className="av-reg-card-title">Review & submit</h2>
                <p className="av-reg-card-sub">
                  Confirm that all artwork metadata and uploaded files are accurate before submitting for verification.
                </p>
              </div>

              <div className="av-reg-review">
                <div className="av-reg-review-section">
                  <div className="av-reg-review-section-head">
                    <h3 className="av-reg-review-title">Artwork details</h3>
                    <button type="button" className="av-link-btn" onClick={() => goToStep(1)}>
                      Edit Details
                    </button>
                  </div>
                  <dl className="av-reg-review-dl">
                    <div>
                      <dt>Artwork title</dt>
                      <dd>{title || "—"}</dd>
                    </div>
                    <div>
                      <dt>Medium</dt>
                      <dd>{medium || "—"}</dd>
                    </div>
                    <div>
                      <dt>Creation date</dt>
                      <dd>{creationDate || "—"}</dd>
                    </div>
                    <div>
                      <dt>Dimensions</dt>
                      <dd>{width && height ? `${width.trim()} × ${height.trim()} ${dimensionUnit}` : "—"}</dd>
                    </div>
                    <div>
                      <dt>Current owner</dt>
                      <dd>{props.artistName}</dd>
                    </div>
                    <div>
                      <dt>Price</dt>
                      <dd>{formatPriceDisplay(priceType, priceCurrency, priceAmount)}</dd>
                    </div>
                  </dl>
                </div>

                <div className="av-reg-review-section">
                  <div className="av-reg-review-section-head">
                    <h3 className="av-reg-review-title">Artwork images</h3>
                    <button type="button" className="av-link-btn" onClick={() => goToStep(2)}>
                      Edit Images
                    </button>
                  </div>
                  {images.length === 0 ? (
                    <p className="av-reg-empty-files-text">No images uploaded.</p>
                  ) : (
                    <ul className="av-reg-files">
                      {images.map((img, index) => (
                        <li key={img.id} className="av-reg-file-row av-reg-file-row-static">
                          <div className="av-reg-file-thumb" aria-hidden="true">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={img.previewUrl} alt="" className="av-reg-file-thumb-img" />
                          </div>
                          <div className="av-reg-file-meta">
                            <p className="av-reg-file-name">
                              {clientFileNames[img.id] ?? img.originalName} {index === 0 ? "(Primary display)" : ""}
                            </p>
                            <p className="av-reg-file-sub">
                              {formatBytes(img.sizeBytes)} · Stored privately · Hashed for duplicate detection
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="av-reg-review-section">
                  <div className="av-reg-review-section-head">
                    <h3 className="av-reg-review-title">Certificate / Supporting Evidence</h3>
                    <button type="button" className="av-link-btn" onClick={() => goToStep(2)}>
                      Edit Evidence
                    </button>
                  </div>
                  {certificate ? (
                    <>
                      <div className="av-reg-file-row av-reg-file-row-static">
                        <div className="av-reg-file-thumb" aria-hidden="true">
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <path d="M14 2v6h6" />
                          </svg>
                        </div>
                        <div className="av-reg-file-meta">
                          <p className="av-reg-file-name">{clientFileNames[certificate.id] ?? certificate.originalName}</p>
                          <p className="av-reg-file-sub">{formatBytes(certificate.sizeBytes)} • Uploaded &amp; hashed for integrity</p>
                        </div>
                        <span className="av-reg-uploaded-pill">Uploaded</span>
                      </div>
                      <div className="av-reg-disclosure" role="note" style={{ marginTop: 12, marginBottom: 0 }}>
                        <p className="av-reg-disclosure-title">Important: Certificate verification</p>
                        <p className="av-reg-disclosure-text">
                          ArtVault securely stores and hashes uploaded certificates, but does not verify whether the organization that issued a certificate is legitimate.
                        </p>
                      </div>
                    </>
                  ) : (
                    <div>
                      <p className="av-reg-review-muted">No certificate uploaded.</p>
                      <div className="av-reg-disclosure" role="note" style={{ marginTop: 12, marginBottom: 0 }}>
                        <p className="av-reg-disclosure-title">Important: Certificate verification</p>
                        <p className="av-reg-disclosure-text">
                          ArtVault securely stores and hashes uploaded certificates, but does not verify whether the organization that issued a certificate is legitimate.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="av-reg-notice" role="note">
                <p className="av-reg-notice-title">Important registration notice</p>
                <p className="av-reg-notice-text">
                  Once an artwork is verified, its core information becomes immutable. Corrections after verification must be submitted as linked addenda. Submitting an artwork places it in Pending Verification until an authorized human reviewer completes verification.
                </p>
              </div>

              <div className="av-reg-declaration" aria-labelledby="submission-declaration-label">
                <p id="submission-declaration-label" className="av-reg-notice-title">Submission declaration</p>
                <label className="av-reg-declaration-label">
                  <input
                    type="checkbox"
                    checked={submissionConfirmed}
                    onChange={(e) => setSubmissionConfirmed(e.target.checked)}
                  />
                  <span>I confirm that the information and supporting materials submitted for this artwork are accurate to the best of my knowledge and that I am authorized to submit this registration.</span>
                </label>
                <p className="av-help" style={{ marginTop: 8 }}>You must confirm this declaration before submitting.</p>
              </div>

              {saveState.message ? (
                <p
                  className={`av-reg-feedback ${saveState.ok ? "av-reg-feedback-ok" : "av-reg-feedback-err"}`}
                  style={{ marginTop: 16 }}
                  role="status"
                >
                  {saveState.message}
                </p>
              ) : null}
              {submitState.message && !submitState.ok ? (
                <p className="av-reg-feedback av-reg-feedback-err" style={{ marginTop: 16 }} role="alert">
                  {submitState.message}
                </p>
              ) : null}
              {localError ? (
                <p className="av-reg-feedback av-reg-feedback-err" style={{ marginTop: 16 }} role="alert">
                  {localError}
                </p>
              ) : null}

              <div className="av-reg-actions" style={{ marginTop: 24 }}>
                <div className="av-reg-actions-left">
                  <button type="button" className="av-btn av-btn-secondary" onClick={goBack}>
                    Back
                  </button>
                </div>
                <div className="av-reg-actions-right">
                  <form action={saveDraft}>
                    <input type="hidden" name="csrfToken" value={props.csrfToken} />
                    <input type="hidden" name="artworkId" value={artworkId} />
                    <input type="hidden" name="title" value={title} />
                    <input type="hidden" name="medium" value={medium} />
                    <input type="hidden" name="creationDate" value={creationDate} />
                    <input type="hidden" name="width" value={width} />
                    <input type="hidden" name="height" value={height} />
                    <input type="hidden" name="dimensionUnit" value={dimensionUnit} />
                    <input type="hidden" name="priceType" value={priceType} />
                    <input type="hidden" name="priceCurrency" value={priceType === "ASKING_PRICE" || priceType === "ESTIMATED_VALUE" ? priceCurrency : ""} />
                    <input type="hidden" name="priceAmount" value={priceType === "ASKING_PRICE" || priceType === "ESTIMATED_VALUE" ? priceAmount : ""} />
                    <button
                      type="submit"
                      className="av-btn av-btn-secondary"
                      disabled={savePending || registrationBlocked}
                      onClick={() => {
                        advanceAfterSaveRef.current = false;
                      }}
                    >
                      {savePending ? "Saving..." : "Save as Draft"}
                    </button>
                  </form>
                  <form action={submitArtwork}>
                    <input type="hidden" name="csrfToken" value={props.csrfToken} />
                    <input type="hidden" name="artworkId" value={artworkId} />
                    <input type="hidden" name="title" value={title} />
                    <input type="hidden" name="medium" value={medium} />
                    <input type="hidden" name="creationDate" value={creationDate} />
                    <input type="hidden" name="width" value={width} />
                    <input type="hidden" name="height" value={height} />
                    <input type="hidden" name="dimensionUnit" value={dimensionUnit} />
                    <input type="hidden" name="priceType" value={priceType} />
                    <input type="hidden" name="priceCurrency" value={priceType === "ASKING_PRICE" || priceType === "ESTIMATED_VALUE" ? priceCurrency : ""} />
                    <input type="hidden" name="priceAmount" value={priceType === "ASKING_PRICE" || priceType === "ESTIMATED_VALUE" ? priceAmount : ""} />
                    <input type="hidden" name="submissionConfirmed" value={submissionConfirmed ? "true" : ""} />
                    <button
                      type="submit"
                      className="av-btn av-btn-primary"
                      disabled={submitPending || registrationBlocked || !detailsValid || !hasImage || !artworkId || !submissionConfirmed || isAnyUploadInProgress}
                    >
                      {submitPending ? "Submitting..." : "Submit Artwork for Review"}
                    </button>
                  </form>
                </div>
              </div>
            </section>
          ) : null}
        </div>

        <aside className="av-reg-aside" aria-label="Registration summary">
          <section className="av-card av-reg-aside-card">
            <div className="av-reg-aside-head">
              <h2 className="av-reg-aside-title">Record summary</h2>
              <span
                className="av-status-badge"
                style={{
                  background: "var(--av-primitives-neutral-colors-neutral-95, #f2f2f2)",
                  color: "var(--av-primitives-neutral-colors-neutral-30, #4d4d4d)",
                  borderColor: "var(--av-primitives-neutral-colors-neutral-80, #cccccc)",
                }}
              >
                {artworkId ? "Draft" : "Unsaved"}
              </span>
            </div>

            <dl className="av-reg-aside-dl">
              <div>
                <dt>Artwork title</dt>
                <dd>{title.trim() || "Untitled draft"}</dd>
              </div>
                    <div>
                      <dt>Current owner</dt>
                      <dd>{props.artistName}</dd>
                    </div>
              <div>
                <dt>Identity verification</dt>
                <dd>{verificationLabel}</dd>
              </div>
              <div>
                <dt>Draft record ID</dt>
                <dd className={artworkId ? "av-reg-mono" : undefined}>
                  {artworkId ? artworkId.slice(0, 8).toUpperCase() : "Created on save"}
                </dd>
              </div>
              <div>
                <dt>Images attached</dt>
                <dd>{images.length}</dd>
              </div>
              <div>
                <dt>Certificate</dt>
                <dd>{certificate ? "Attached (optional)" : "None (optional)"}</dd>
              </div>
            </dl>

            <ul className="av-reg-checklist" aria-label="Submission requirements">
              <li className={`av-reg-check-item${detailsValid ? " is-done" : ""}`}>
                <span className="av-reg-check-dot" aria-hidden="true">{detailsValid ? "✓" : "1"}</span>
                <span>Required artwork metadata</span>
              </li>
              <li className={`av-reg-check-item${hasImage ? " is-done" : ""}`}>
                <span className="av-reg-check-dot" aria-hidden="true">{hasImage ? "✓" : "2"}</span>
                <span>At least one artwork image</span>
              </li>
              <li className={`av-reg-check-item${!blockedFirst ? " is-done" : ""}`}>
                <span className="av-reg-check-dot" aria-hidden="true">{!blockedFirst ? "✓" : "!"}</span>
                <span>Identity verification passed</span>
              </li>
            </ul>
          </section>

          <section className="av-card av-reg-aside-card">
            <h2 className="av-reg-aside-title">Before you submit</h2>
            <ul className="av-reg-guide-list">
              <li className="av-reg-guide-item">
                <strong>Immutable once verified</strong>
                Core metadata cannot be edited after verification. Later corrections are recorded as linked addenda.
              </li>
              <li className="av-reg-guide-item">
                <strong>Private storage by default</strong>
                Uploaded artwork photographs and certificates are stored privately with server-generated cryptographic hashes.
              </li>
              <li className="av-reg-guide-item">
                <strong>Human-reviewed verification</strong>
                Automated image hashing checks for possible similarities, and an authorized reviewer makes all verification decisions.
              </li>
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}
