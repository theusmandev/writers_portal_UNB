import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Loader2,
  Search,
  ExternalLink,
  AlertCircle,
  Send,
  CheckCircle2,
  BookOpen,
  Calendar,
  XCircle,
  FileText,
  Plus,
  Trash2,
  Copy,
  Check,
  Share,
  MessageCircle,
  MessageSquare,
  Twitter,
  Facebook,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PageHero } from "@/components/portal/PageHero";
import { processStages, submissionStatuses, getMissingFileMessage } from "@/data/content";
import {
  trackSubmission,
  submitResponse,
  getSubmissionsByEmail,
  addEpisodesToSubmission,
  uploadEpisodeFile,
  sendNotificationEmail,
  type SubmissionRecord,
  type WriterSubmissionSummary,
} from "@/services/portalApi";
import { FadeIn } from "@/components/portal/FadeIn";
import { SEO } from "@/components/SEO";
import { formatDateTime } from "@/lib/utils";

/**
 * Maps every possible admin-set current_status value to its 0-based index
 * in the processStages array. This is the single source of truth for
 * how far along the progress timeline should show as complete.
 *
 * NOTE: "Rejected" and "Withdrawn" are terminal states — no progress steps
 * are highlighted (-1) so the timeline doesn't imply a publication path.
 */
const STATUS_TO_STAGE_INDEX: Partial<Record<(typeof submissionStatuses)[number], number>> = {
  Received: 1, // Submission Confirmation
  "Under Initial Review": 2, // Initial Screening
  "Under Editorial Review": 3, // Editorial Review
  "Action Required": 4, // Corrections / Information Required
  Approved: 5, // Approval
  Formatting: 6, // Formatting & Preparation
  "Scheduled for Publication": 7, // Publication Scheduling
  Published: 8, // Publication
  // Rejected / Withdrawn intentionally omitted → resolves to undefined → -1
};

const statusColors: Record<string, string> = {
  Received: "bg-blue-500/10 text-blue-600",
  "Under Initial Review": "bg-yellow-500/10 text-yellow-600",
  "Under Editorial Review": "bg-purple-500/10 text-purple-600",
  "Action Required": "bg-orange-500/10 text-orange-600",
  Approved: "bg-green-500/10 text-green-600",
  Formatting: "bg-teal-500/10 text-teal-600",
  "Scheduled for Publication": "bg-indigo-500/10 text-indigo-600",
  Published: "bg-primary/10 text-primary",
  Rejected: "bg-destructive/10 text-destructive",
  Withdrawn: "bg-muted text-muted-foreground",
};

/** Statuses that replace the progress timeline with a special card */
const SPECIAL_STATUSES = ["Published", "Rejected"] as const;

/** Statuses indicating a submission has moved past initial screening and editorial corrections */
const POST_APPROVAL_STATUSES = ["Approved", "Formatting", "Scheduled for Publication", "Published"];

/**
 * Checks whether an admin/editorial note contains a file/format request or correction
 * that has become stale because the submission has already progressed past approval.
 * Prevents resolved Action Required messages (e.g. asking for .docx) from lingering
 * indefinitely on approved or published novel tracking pages.
 */
function isStaleActionNote(note: string | undefined | null, status: string): boolean {
  if (!note || !note.trim()) return false;
  if (!POST_APPROVAL_STATUSES.includes(status)) return false;

  const stalePatterns = [
    /editable/i,
    /\.docx/i,
    /word file/i,
    /word document/i,
    /send (the )?file/i,
    /send us (the )?file/i,
    /action required/i,
    /correction/i,
    /email us/i,
    /please email/i,
    /inpage/i,
    /attach (the )?file/i,
    /attach word/i,
    /resubmit/i,
    /missing file/i,
    /format.*not supported/i,
    /upload.*again/i,
    /re-upload/i,
  ];

  return stalePatterns.some((pattern) => pattern.test(note));
}

// ── Confetti dot definitions — hardcoded positions for pure-CSS burst ──────────
const CONFETTI_PIECES: Array<{
  cx: string;
  cy: string;
  cr: string;
  color: string;
  size: number;
  shape: "circle" | "square";
  delay: number;
}> = [
  { cx: "-95px", cy: "-65px", cr: "40deg", color: "#818cf8", size: 8, shape: "circle", delay: 0 },
  { cx: "80px", cy: "-85px", cr: "-25deg", color: "#f472b6", size: 6, shape: "square", delay: 50 },
  { cx: "-65px", cy: "-105px", cr: "70deg", color: "#fb923c", size: 7, shape: "circle", delay: 30 },
  { cx: "105px", cy: "-50px", cr: "-50deg", color: "#4ade80", size: 5, shape: "square", delay: 80 },
  { cx: "-120px", cy: "-25px", cr: "15deg", color: "#facc15", size: 9, shape: "circle", delay: 20 },
  { cx: "65px", cy: "-115px", cr: "35deg", color: "#60a5fa", size: 6, shape: "square", delay: 60 },
  {
    cx: "-45px",
    cy: "-130px",
    cr: "-60deg",
    color: "#e879f9",
    size: 8,
    shape: "circle",
    delay: 40,
  },
  { cx: "115px", cy: "-80px", cr: "55deg", color: "#34d399", size: 5, shape: "square", delay: 10 },
  {
    cx: "-105px",
    cy: "-80px",
    cr: "-35deg",
    color: "#f87171",
    size: 7,
    shape: "circle",
    delay: 70,
  },
  { cx: "45px", cy: "-140px", cr: "25deg", color: "#a78bfa", size: 6, shape: "square", delay: 35 },
  { cx: "-75px", cy: "-115px", cr: "80deg", color: "#fbbf24", size: 8, shape: "circle", delay: 55 },
  { cx: "95px", cy: "-120px", cr: "-45deg", color: "#38bdf8", size: 5, shape: "circle", delay: 25 },
];

// ── Sub-components ─────────────────────────────────────────────────────────────

const MAX_FILE_MB = 25;
const ALLOWED_DOC = [".doc", ".docx", ".pdf", ".txt", ".rtf", ".inp", ".ipf"];

function formatBytes(bytes: number, decimals = 1) {
  if (!+bytes) return "0 Bytes";
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ["Bytes", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}

function simulateProgress(fileSize: number, setProgress: (p: number) => void): () => void {
  let current = 0;
  const maxFake = 85;
  const expectedSeconds = Math.max(2, Math.min(25, fileSize / (0.5 * 1024 * 1024)));
  const msPerStep = (expectedSeconds * 1000) / maxFake;

  const timer = setInterval(() => {
    current += 1;
    if (current >= maxFake) {
      current = maxFake;
      clearInterval(timer);
    }
    setProgress(current);
  }, msPerStep);

  return () => clearInterval(timer);
}

const WAITING_MESSAGES = [
  "Almost done...",
  "Finishing up...",
  "Just a moment more...",
  "Wrapping things up...",
  "Hang tight, nearly there...",
];

function RotatingWaitText() {
  const [index, setIndex] = useState(0);
  const [fade, setFade] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      setFade(false);
      setTimeout(() => {
        setIndex((i) => (i + 1) % WAITING_MESSAGES.length);
        setFade(true);
      }, 300);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  return (
    <span
      className={`transition-opacity duration-300 ease-in-out ${fade ? "opacity-100" : "opacity-0"}`}
    >
      {WAITING_MESSAGES[index]}
    </span>
  );
}

type EpisodeSlot = {
  id: string;
  file: File | null;
};

/** Form to add new episodes to an ongoing submission */
function AddNewEpisodesSection({
  record,
  submissionCode,
  email,
  onEpisodesAdded,
}: {
  record: SubmissionRecord;
  submissionCode: string;
  email: string;
  onEpisodesAdded: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [episodes, setEpisodes] = useState<EpisodeSlot[]>([
    { id: crypto.randomUUID(), file: null },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  type UploadStepState = "pending" | "uploading" | "done" | "error" | "timeout";
  const [episodeStatuses, setEpisodeStatuses] = useState<Record<string, UploadStepState>>({});
  const [episodeProgresses, setEpisodeProgresses] = useState<Record<string, number>>({});
  const [episodeRetryTriggers, setEpisodeRetryTriggers] = useState<
    Record<string, { resolve: (action: "retry" | "skip") => void }>
  >({});

  const addEpisode = () => {
    setEpisodes((prev) => [...prev, { id: crypto.randomUUID(), file: null }]);
  };

  const removeEpisode = (idToRemove: string) => {
    if (episodes.length <= 1) return;
    setEpisodes((prev) => prev.filter((ep) => ep.id !== idToRemove));
  };

  const setEpisodeFile = (id: string, file: File | null) => {
    setEpisodes((prev) => prev.map((ep) => (ep.id === id ? { ...ep, file } : ep)));
  };

  function validateFile(file: File | null): string | undefined {
    if (!file) return "Please attach your episode file";
    const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
    if (!ALLOWED_DOC.includes(ext)) return `Allowed formats: ${ALLOWED_DOC.join(", ")}`;
    if (file.size > MAX_FILE_MB * 1024 * 1024) return `File must be smaller than ${MAX_FILE_MB} MB`;
    return undefined;
  }

  async function handleAddEpisodes(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    // Validation
    const emptyCount = episodes.filter((ep) => !ep.file).length;
    if (emptyCount > 0) {
      setFormError(`Please attach a file for all episode slots, or remove the empty slots.`);
      return;
    }

    for (const ep of episodes) {
      const err = validateFile(ep.file);
      if (err) {
        setFormError(err);
        return;
      }
    }

    setSubmitting(true);
    setUploadStatus("Starting upload...");

    const scriptUrl = import.meta.env["VITE_PORTAL_API_URL"] as string | undefined;
    const uploadedFiles: Array<{
      driveUrl: string | null;
      driveFileId: string | null;
      fileName: string | null;
      uploadFailed: boolean;
    }> = [];
    const failedFiles: string[] = [];
    const baseEpisodeNumber = record.episodeCount || 0;
    let completedEps = 0;

    async function performEpisodeUpload(ep: EpisodeSlot, displayNum: number) {
      if (!ep.file) return false;
      while (true) {
        setEpisodeStatuses((prev) => ({ ...prev, [ep.id]: "uploading" }));
        setEpisodeProgresses((prev) => ({ ...prev, [ep.id]: 0 }));

        const controller = new AbortController();
        const timeoutMs = 90000 + (ep.file.size / (1024 * 1024)) * 30000;

        let retryResolve: ((action: "retry" | "skip") => void) | null = null;
        const retryPromise = new Promise<"retry" | "skip">((resolve) => {
          retryResolve = resolve;
        });

        const timeoutId = setTimeout(() => {
          setEpisodeStatuses((prev) => ({ ...prev, [ep.id]: "timeout" }));
          setEpisodeRetryTriggers((prev) => ({
            ...prev,
            [ep.id]: {
              resolve: (action) => {
                controller.abort();
                retryResolve!(action);
              },
            },
          }));
        }, timeoutMs);

        const stopSim = simulateProgress(ep.file.size, (p) =>
          setEpisodeProgresses((prev) => ({ ...prev, [ep.id]: p })),
        );

        try {
          const res = await Promise.race([
            // Pass the logical display number to the Apps Script so the file name makes sense
            uploadEpisodeFile(submissionCode, displayNum, ep.file, controller.signal),
            retryPromise.then((action) => {
              throw new Error(action === "skip" ? "SKIP_UPLOAD" : "MANUAL_RETRY");
            }),
          ]);

          clearTimeout(timeoutId);
          stopSim();
          setEpisodeRetryTriggers((prev) => {
            const n = { ...prev };
            delete n[ep.id];
            return n;
          });

          if (res.success) {
            uploadedFiles.push({
              driveUrl: res.fileUrl || null,
              driveFileId: res.fileId || null,
              fileName: ep.file.name,
              uploadFailed: false,
            });
            setEpisodeStatuses((prev) => ({ ...prev, [ep.id]: "done" }));
            setEpisodeProgresses((prev) => ({ ...prev, [ep.id]: 100 }));
            return true;
          } else {
            setEpisodeStatuses((prev) => ({ ...prev, [ep.id]: "timeout" }));
            const action = await new Promise<"retry" | "skip">((resolve) => {
              setEpisodeRetryTriggers((prev) => ({
                ...prev,
                [ep.id]: {
                  resolve: (a) => {
                    controller.abort();
                    resolve(a);
                  },
                },
              }));
            });
            if (action === "skip") {
              setEpisodeStatuses((prev) => ({ ...prev, [ep.id]: "error" }));
              uploadedFiles.push({
                driveUrl: null,
                driveFileId: null,
                fileName: ep.file.name,
                uploadFailed: true,
              });
              return false;
            }
            continue;
          }
        } catch (err: unknown) {
          clearTimeout(timeoutId);
          stopSim();
          setEpisodeRetryTriggers((prev) => {
            const n = { ...prev };
            delete n[ep.id];
            return n;
          });

          const errMessage = err instanceof Error ? err.message : "";
          if (errMessage === "MANUAL_RETRY") {
            continue;
          } else if (errMessage === "SKIP_UPLOAD") {
            setEpisodeStatuses((prev) => ({ ...prev, [ep.id]: "error" }));
            uploadedFiles.push({
              driveUrl: null,
              driveFileId: null,
              fileName: ep.file.name,
              uploadFailed: true,
            });
            return false;
          } else {
            setEpisodeStatuses((prev) => ({ ...prev, [ep.id]: "timeout" }));
            const action = await new Promise<"retry" | "skip">((resolve) => {
              setEpisodeRetryTriggers((prev) => ({
                ...prev,
                [ep.id]: {
                  resolve: (a) => {
                    controller.abort();
                    resolve(a);
                  },
                },
              }));
            });
            if (action === "skip") {
              setEpisodeStatuses((prev) => ({ ...prev, [ep.id]: "error" }));
              uploadedFiles.push({
                driveUrl: null,
                driveFileId: null,
                fileName: ep.file.name,
                uploadFailed: true,
              });
              return false;
            }
            continue;
          }
        }
      }
    }

    if (scriptUrl) {
      setUploadStatus("Uploading episodes...");

      const tasks = episodes.map((ep, i) => async () => {
        if (ep.file) {
          setEpisodeStatuses((prev) => ({ ...prev, [ep.id]: "pending" }));
          const ok = await performEpisodeUpload(ep, baseEpisodeNumber + i + 1);
          if (!ok) failedFiles.push(`episode ${baseEpisodeNumber + i + 1}`);
          completedEps++;
          setUploadStatus(`${completedEps} of ${episodes.length} episodes uploaded`);
        }
      });

      const executing = new Set<Promise<void>>();
      for (const task of tasks) {
        const p = task().finally(() => executing.delete(p));
        executing.add(p);
        if (executing.size >= 3) {
          await Promise.race(executing);
        }
      }
      await Promise.all(executing);

      // Now save them to the database
      setUploadStatus("Saving to database...");
      const saveRes = await addEpisodesToSubmission(submissionCode, email, uploadedFiles);
      if (!saveRes.success) {
        setFormError(saveRes.error);
        setSubmitting(false);
        setUploadStatus(null);
        return;
      }

      setUploadStatus("Sending confirmation email...");
      const emailPayload = {
        writerEmail: email,
        writerName: record.penName,
        novelTitle: record.novelTitle,
        submissionCode: submissionCode,
        episodeCount: record.episodeCount ? record.episodeCount + episodes.length : episodes.length,
        newEpisodesCount: episodes.length,
      };
      await sendNotificationEmail("episodes_added", emailPayload);
    }

    setUploadStatus(null);
    setSubmitting(false);
    setIsOpen(false);
    setEpisodes([{ id: crypto.randomUUID(), file: null }]);
    onEpisodesAdded();
  }

  if (!isOpen) {
    return (
      <div className="mt-6 flex justify-center">
        <Button onClick={() => setIsOpen(true)} variant="outline" className="gap-2">
          <Plus className="h-4 w-4" /> Add New Episodes
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-6 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-5 shadow-sm">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h3 className="font-semibold text-primary">Add New Episodes</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Attach your newly completed episodes below. Formats: .docx, .pdf, .txt, InPage. Max{" "}
            {MAX_FILE_MB} MB per file.
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsOpen(false)}
          className="text-muted-foreground"
          disabled={submitting}
        >
          <XCircle className="h-5 w-5" />
        </Button>
      </div>

      {formError && (
        <div className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
          {formError}
        </div>
      )}

      <form onSubmit={handleAddEpisodes} className="space-y-4">
        <div className="space-y-3">
          {episodes.map((ep, idx) => (
            <div
              key={ep.id}
              className="flex flex-col sm:flex-row gap-3 items-start sm:items-center rounded-lg border border-border bg-card p-3"
            >
              <div className="flex-1 w-full space-y-1.5">
                <Label
                  htmlFor={`new-episode-${ep.id}`}
                  className="text-xs uppercase text-muted-foreground"
                >
                  Episode {(record.episodeCount || 0) + idx + 1}
                </Label>
                <div className="space-y-2">
                  <Input
                    id={`new-episode-${ep.id}`}
                    type="file"
                    accept={ALLOWED_DOC.join(",")}
                    onChange={(e) => setEpisodeFile(ep.id, e.target.files?.[0] ?? null)}
                    disabled={submitting}
                  />
                  {ep.file && (
                    <div className="flex items-center gap-2 rounded-md bg-muted/50 p-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="size-4 text-green-500 shrink-0" />
                      <span className="truncate max-w-[200px]" title={ep.file.name}>
                        {ep.file.name}
                      </span>
                      <span className="text-xs shrink-0">({formatBytes(ep.file.size)})</span>
                    </div>
                  )}
                </div>
              </div>
              {episodes.length > 1 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeEpisode(ep.id)}
                  className="text-muted-foreground hover:text-destructive shrink-0 self-end sm:self-auto sm:mt-7"
                  disabled={submitting}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={addEpisode}
            className="w-full sm:w-auto text-sm"
            disabled={submitting}
          >
            <Plus className="size-4 mr-2" /> Add Another
          </Button>
          <Button type="submit" className="w-full sm:w-auto" disabled={submitting}>
            {submitting ? (
              <Loader2 className="size-4 mr-2 animate-spin" />
            ) : (
              <Send className="size-4 mr-2" />
            )}
            {submitting ? uploadStatus || "Uploading..." : "Submit Episodes"}
          </Button>
        </div>

        {submitting && Object.keys(episodeStatuses).length > 0 && (
          <div className="mt-4 space-y-3">
            {episodes.map((ep, idx) => {
              const status = episodeStatuses[ep.id] || "pending";
              if (status === "pending" && !episodeProgresses[ep.id]) return null;
              const progress = episodeProgresses[ep.id] || 0;
              const retry = episodeRetryTriggers[ep.id];
              const displayNum = (record.episodeCount || 0) + idx + 1;

              return (
                <div key={ep.id} className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <FileText className="h-3.5 w-3.5" />
                      {status === "done" ? (
                        `Episode ${displayNum} uploaded`
                      ) : status === "error" ? (
                        `Episode ${displayNum} failed`
                      ) : status === "timeout" ? (
                        `Episode ${displayNum} stalled`
                      ) : status === "uploading" && progress >= 85 ? (
                        <RotatingWaitText />
                      ) : (
                        `Uploading Episode ${displayNum}...`
                      )}
                    </span>
                    <span
                      className={`font-medium ${status === "error" || status === "timeout" ? "text-destructive" : "text-foreground"}`}
                    >
                      {status === "error" || status === "timeout" ? "Error" : `${progress}%`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-primary/20">
                    <div
                      className={`h-full transition-all duration-300 ease-out ${
                        status === "error" || status === "timeout" ? "bg-destructive" : "bg-primary"
                      } ${status === "uploading" && progress >= 85 ? "progress-waiting" : ""}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  {status === "timeout" && retry && (
                    <div className="mt-1 flex items-center justify-between gap-4 rounded-md bg-muted/50 px-2 py-1.5 text-xs">
                      <span className="text-muted-foreground">Connection slow.</span>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => retry.resolve("skip")}
                          className="h-6 text-[10px]"
                        >
                          Skip
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => retry.resolve("retry")}
                          className="h-6 text-[10px]"
                        >
                          Retry
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </form>
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

/** Celebratory card shown when current_status = "Published" or episodes are published */
function PublishedCard({ record }: { record: SubmissionRecord }) {
  const publishedEpisodes = record.episodes?.filter((e) => e.published) || [];
  const isEpisodeAware =
    record.novelStatus === "Ongoing" && !record.isCompleted && publishedEpisodes.length > 0;

  const [copied, setCopied] = useState(false);
  const url = record.resolvedPublishedUrl || "";
  const novelTitle = record.novelTitle || "a novel";

  const handleCopy = () => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleNativeShare = async () => {
    if (!url) return;
    try {
      await navigator.share({
        title: novelTitle,
        text: `Read "${novelTitle}" on Urdu Novel Bank!`,
        url: url,
      });
    } catch (e) {
      // Ignore abort/cancel errors
    }
  };

  const canNativeShare = typeof navigator !== "undefined" && !!navigator.share;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`Read "${novelTitle}" on Urdu Novel Bank!\n${url}`)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`Read "${novelTitle}" on Urdu Novel Bank!`)}&url=${encodeURIComponent(url)}`;

  let epText = "";
  if (isEpisodeAware) {
    const count = publishedEpisodes.length;
    epText = `${count} episode${count === 1 ? "" : "s"} ${count === 1 ? "is" : "are"}`;
  }

  return (
    <div className="published-card-anim mt-6">
      {/* Card body */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-primary/30 bg-gradient-to-br from-primary/5 to-accent/10 p-5 sm:p-7 text-center shadow-elegant">
        <div className="relative inline-flex items-center justify-center mb-3">
          {/* Confetti dots — absolute, burst outward from behind the emoji */}
          <div className="absolute left-1/2 top-1/2 pointer-events-none" aria-hidden>
            {CONFETTI_PIECES.map((p, i) => (
              <div
                key={i}
                className={`confetti-dot${p.shape === "square" ? " confetti-dot-square" : ""}`}
                style={
                  {
                    "--cx": p.cx,
                    "--cy": p.cy,
                    "--cr": p.cr,
                    width: p.size,
                    height: p.size,
                    backgroundColor: p.color,
                    animationDelay: `${p.delay}ms`,
                    marginLeft: -p.size / 2,
                    marginTop: -p.size / 2,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
          <div className="text-4xl icon-pop-anim relative z-10" role="img" aria-label="Celebration">
            🎉
          </div>
        </div>

        <h3 className="font-display text-xl font-semibold text-foreground">
          {isEpisodeAware
            ? `Congratulations! ${epText} now live.`
            : "Congratulations! Your novel has been published."}
        </h3>
        <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
          {isEpisodeAware
            ? publishedEpisodes.length === 1
              ? "Your latest episode is now available on Urdu Novel Bank and being read by our community."
              : "Your latest episodes are now available on Urdu Novel Bank and being read by our community."
            : "Your work is now live on Urdu Novel Bank and being read by our community. Thank you for sharing your story with us."}
        </p>

        {record.resolvedPublishedUrl && (
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              id="view-your-novel-btn"
              href={record.resolvedPublishedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-all hover:bg-primary/90 hover:shadow-md active:scale-95"
            >
              View Your Novel <ExternalLink className="h-4 w-4" />
            </a>

            <div className="flex w-full sm:w-auto items-center justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="h-10 w-full sm:w-auto rounded-xl gap-2 font-medium bg-background/50 hover:bg-background border-border"
                onClick={handleCopy}
              >
                {copied ? (
                  <Check className="h-4 w-4 text-green-600" />
                ) : (
                  <Copy className="h-4 w-4 text-muted-foreground" />
                )}
                {copied ? "Copied!" : "Copy Link"}
              </Button>

              {canNativeShare ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="h-10 w-full sm:w-auto rounded-xl gap-2 font-medium bg-background/50 hover:bg-background border-border"
                  onClick={handleNativeShare}
                >
                  <Share className="h-4 w-4 text-muted-foreground" />
                  Share
                </Button>
              ) : (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-10 w-full sm:w-auto rounded-xl gap-2 font-medium bg-background/50 hover:bg-background border-border"
                    >
                      <Share className="h-4 w-4 text-muted-foreground" />
                      Share
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="center" className="w-48 rounded-xl">
                    <DropdownMenuItem asChild className="rounded-lg cursor-pointer py-2.5 my-0.5">
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2"
                      >
                        <MessageCircle className="h-4 w-4 text-[#25D366]" />
                        <span className="font-medium">WhatsApp</span>
                      </a>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild className="rounded-lg cursor-pointer py-2.5 my-0.5">
                      <a
                        href={facebookUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2"
                      >
                        <Facebook className="h-4 w-4 text-[#1877F2]" />
                        <span className="font-medium">Facebook</span>
                      </a>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild className="rounded-lg cursor-pointer py-2.5 my-0.5">
                      <a
                        href={twitterUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2"
                      >
                        <Twitter className="h-4 w-4 text-[#1DA1F2]" />
                        <span className="font-medium">Twitter</span>
                      </a>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Rejection card shown when current_status = "Rejected" */
function RejectedCard({ record }: { record: SubmissionRecord }) {
  const rejectionNote = record.statusNote?.trim() || record.note?.trim();

  return (
    <div className="mt-6 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:p-6 shadow-2xs">
      <div className="flex items-start gap-3.5">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-foreground text-base">
            This submission wasn&apos;t approved this time
          </h3>
          {rejectionNote && (
            <div className="mt-3 rounded-lg border border-destructive/20 bg-background/80 dark:bg-card/80 p-3.5 shadow-2xs">
              <p className="text-xs font-semibold uppercase tracking-wider text-destructive">
                Editorial Review Note
              </p>
              <p className="mt-1.5 text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap break-words [word-break:break-word]">
                {rejectionNote}
              </p>
            </div>
          )}
          <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
            We appreciate you submitting your work. You&apos;re welcome to revise and resubmit as a
            new submission in the future.{" "}
            <Link to="/contact" className="text-primary hover:underline underline-offset-2">
              Contact us
            </Link>{" "}
            if you have questions.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Action required card + response form shown when current_status = "Action Required" */
function ActionRequiredSection({
  record,
  submissionCode,
  email,
  onResponseSent,
}: {
  record: SubmissionRecord;
  submissionCode: string;
  email: string;
  onResponseSent: () => void;
}) {
  const [responseText, setResponseText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [responseError, setResponseError] = useState<string | null>(null);
  const [sent, setSent] = useState(record.hasResponse ?? false);
  const actionNote = record.statusNote?.trim() || record.note?.trim();

  async function handleSubmitResponse(e: React.FormEvent) {
    e.preventDefault();
    if (!responseText.trim()) {
      setResponseError("Please write your response before submitting.");
      return;
    }
    setResponseError(null);
    setSubmitting(true);
    const res = await submitResponse(submissionCode, email, responseText);
    setSubmitting(false);
    if (!res.success) {
      setResponseError(res.error);
    } else {
      setSent(true);
      onResponseSent();
    }
  }

  return (
    <div className="mt-6 space-y-4">
      {/* Prominent amber/copper alert card */}
      <div className="rounded-xl border-2 border-amber-500/50 bg-amber-500/10 dark:border-amber-500/40 dark:bg-amber-950/30 p-4 sm:p-5 shadow-sm">
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400">
            <AlertCircle className="h-5 w-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-semibold text-amber-950 dark:text-amber-100 text-base">
                ⚠️ Action Required — Editorial Message
              </h3>
              <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                Response Needed
              </span>
            </div>
            {actionNote ? (
              <div className="mt-3 rounded-lg border border-amber-400/30 bg-background/80 dark:bg-card/80 p-3.5 shadow-2xs">
                <p className="text-sm font-medium text-amber-950 dark:text-amber-100 leading-relaxed whitespace-pre-wrap break-words [word-break:break-word]">
                  {actionNote}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-sm text-amber-950/90 dark:text-amber-200/90 leading-relaxed">
                Our editorial team needs additional information or updated files from you to
                continue reviewing your submission. Please read the instructions or use the form
                below to submit your response.
              </p>
            )}
            <p className="mt-2.5 text-xs text-amber-900/80 dark:text-amber-300/80">
              Please submit your response using the form below so our editors can resume processing
              your submission.
            </p>
          </div>
        </div>
      </div>

      {/* Response form or confirmation */}
      {sent ? (
        <div className="flex items-start gap-3 rounded-xl border border-green-400/30 bg-green-500/5 p-4">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600 dark:text-green-400" />
          <div>
            <p className="text-sm font-semibold text-green-700 dark:text-green-400">
              Your response has been sent.
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              We&apos;ll review it and be in touch. No further action is needed from you right now.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmitResponse} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="response-text">Your response</Label>
            <Textarea
              id="response-text"
              rows={5}
              value={responseText}
              onChange={(e) => setResponseText(e.target.value)}
              placeholder="Write your response or paste file links here…"
              disabled={submitting}
            />
          </div>
          {responseError && (
            <p className="flex items-center gap-1.5 text-sm text-destructive">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {responseError}
            </p>
          )}
          <Button type="submit" disabled={submitting}>
            {submitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Send className="mr-2 h-4 w-4" />
            )}
            {submitting ? "Sending…" : "Submit Response"}
          </Button>
        </form>
      )}
    </div>
  );
}

/** Normal progress timeline — shown for all standard statuses */
function ProgressTimeline({ activeIndex }: { activeIndex: number }) {
  return (
    <div className="mt-6 border-t border-border pt-5">
      <p className="text-xs tracking-[0.2em] text-muted-foreground uppercase">Progress</p>
      <ol className="mt-4 space-y-3">
        {processStages.map((stage, i) => {
          const done = activeIndex >= 0 && i <= activeIndex;
          return (
            <li key={stage.key} className="flex items-center gap-3 text-sm">
              <span className={`size-2.5 rounded-full ${done ? "bg-primary" : "bg-border"}`} />
              <span className={done ? "font-medium" : "text-muted-foreground"}>{stage.title}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

const SHOW_COUNTDOWN_STATUSES = ["Approved", "Formatting", "Scheduled for Publication"];

function PublishCountdown({
  estimatedPublishAt,
  hideOnPast = false,
  isSmall = false,
}: {
  estimatedPublishAt: string;
  hideOnPast?: boolean;
  isSmall?: boolean;
}) {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } | null>(null);
  const [isPast, setIsPast] = useState(false);

  useEffect(() => {
    const targetDate = new Date(estimatedPublishAt).getTime();

    function update() {
      const now = new Date().getTime();
      const diff = targetDate - now;

      if (diff <= 0) {
        setIsPast(true);
        setTimeLeft(null);
      } else {
        setIsPast(false);
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);
        setTimeLeft({ days, hours, minutes, seconds });
      }
    }

    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [estimatedPublishAt]);

  const containerClass = isSmall
    ? "mt-3 flex items-center gap-1.5 rounded bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-700 font-medium"
    : "mt-6 flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 sm:p-5 text-amber-700 shadow-sm";

  if (isPast) {
    if (hideOnPast) return null;

    const textBadgeClass = isSmall
      ? "flex items-center px-2.5 py-0.5 rounded-md bg-white/70 dark:bg-black/20 shadow-sm border border-amber-500/20 dark:border-amber-400/20"
      : "flex items-center px-4 py-1 rounded-lg bg-white/70 dark:bg-black/20 shadow-sm border border-amber-500/20 dark:border-amber-400/20";

    const textStyleClass = isSmall
      ? "font-semibold text-[12px] tracking-[0.02em] bg-gradient-to-r from-amber-700 to-amber-500 dark:from-amber-300 dark:to-amber-100 bg-clip-text text-transparent"
      : "font-semibold text-[15px] tracking-[0.02em] bg-gradient-to-r from-amber-700 to-amber-500 dark:from-amber-300 dark:to-amber-100 bg-clip-text text-transparent";

    return (
      <div className={containerClass}>
        <Calendar
          className={`text-amber-600 ${isSmall ? "h-3.5 w-3.5 shrink-0 icon-pulse-glow" : "h-5 w-5 shrink-0 icon-pulse-glow"}`}
        />
        <div className={textBadgeClass}>
          <span className={textStyleClass}>
            Publishing very soon
            <span className="inline-flex ml-[1px]">
              <span className="publishing-dot">.</span>
              <span className="publishing-dot">.</span>
              <span className="publishing-dot">.</span>
            </span>
          </span>
        </div>
      </div>
    );
  }

  if (!timeLeft) return null;

  if (isSmall) {
    const parts = [];
    if (timeLeft.days > 0) parts.push(`${timeLeft.days}d`);
    if (timeLeft.hours > 0) parts.push(`${timeLeft.hours}h`);
    if (timeLeft.minutes > 0) parts.push(`${timeLeft.minutes}m`);
    parts.push(`${timeLeft.seconds}s`);
    return (
      <div className={containerClass}>
        <Calendar className="h-3.5 w-3.5 shrink-0" />
        <span>
          Est. publish in: <strong>{parts.join(" ")}</strong>
        </span>
      </div>
    );
  }

  const pad = (n: number) => n.toString().padStart(2, "0");

  const TimeUnit = ({ label, value }: { label: string; value: number }) => (
    <div className="flex flex-col items-center justify-center rounded-lg bg-white shadow-sm border border-amber-500/10 px-3 py-2 min-w-[60px]">
      <span className="text-xl font-display font-bold text-amber-600">{pad(value)}</span>
      <span className="text-[10px] font-medium uppercase tracking-wider text-amber-700/70">
        {label}
      </span>
    </div>
  );

  return (
    <div className={containerClass}>
      <div className="flex items-center justify-center gap-2 mb-2 sm:mb-0">
        <Calendar className="h-5 w-5 shrink-0 text-amber-600" />
        <span className="text-sm font-medium">Estimated publish in:</span>
      </div>
      <div className="flex flex-wrap justify-center items-center gap-2">
        <TimeUnit label="Days" value={timeLeft.days} />
        <span className="text-amber-500/30 font-bold pb-4 hidden sm:block">:</span>
        <TimeUnit label="Hours" value={timeLeft.hours} />
        <span className="text-amber-500/30 font-bold pb-4 hidden sm:block">:</span>
        <TimeUnit label="Mins" value={timeLeft.minutes} />
        <span className="text-amber-500/30 font-bold pb-4 hidden sm:block">:</span>
        <TimeUnit label="Secs" value={timeLeft.seconds} />
      </div>
    </div>
  );
}

function getDecodedQueryParam(searchParams: URLSearchParams, key: string): string | null {
  if (typeof window !== "undefined" && window.location.search) {
    const match = window.location.search.match(new RegExp(`[?&]${key}=([^&]*)`));
    if (match) {
      try {
        return decodeURIComponent(match[1]);
      } catch {
        return match[1];
      }
    }
  }
  const param = searchParams.get(key);
  return param ? decodeURIComponent(param) : null;
}

export default function TrackPage() {
  const [searchParams] = useSearchParams();
  const hasAutoLoadedRef = useRef(false);

  const initialCode = getDecodedQueryParam(searchParams, "code")?.trim() || "";
  const initialEmail = getDecodedQueryParam(searchParams, "email")?.trim() || "";

  const hasBoth = Boolean(initialCode && initialEmail);
  const hasEmailOnly = Boolean(initialEmail && !initialCode);

  // Tab 1: Track by ID State
  // Requirement:
  // - If BOTH code and email exist: submissionId = code, email = decodedEmail
  // - If ONLY email exists (no code): Do NOT put the email in Tab 1 email state! (email = "")
  const [submissionId, setSubmissionId] = useState(() =>
    hasBoth ? initialCode : initialCode || "",
  );
  const [email, setEmail] = useState(() => (hasBoth ? initialEmail : ""));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<SubmissionRecord | null>(null);

  // Tab 2: View All My Submissions State
  // Requirement:
  // - If ONLY email exists (no code): activeTab = "by-email", Tab 2's emailForList = decodedEmail
  // - If BOTH code and email exist: activeTab = "by-id", Tab 2's emailForList = ""
  const [emailForList, setEmailForList] = useState(() => (hasEmailOnly ? initialEmail : ""));
  const [activeTab, setActiveTab] = useState<"by-id" | "by-email">(() =>
    hasEmailOnly ? "by-email" : "by-id",
  );
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [submissionsList, setSubmissionsList] = useState<WriterSubmissionSummary[] | null>(null);

  async function loadDetail(code: string, userEmail: string) {
    setError(null);
    setLoading(true);
    const res = await trackSubmission(code, userEmail);
    setLoading(false);
    if (!res.success) {
      setError(res.error);
      return;
    }
    setRecord(res.data);
  }

  async function fetchSubmissionsByEmail(targetEmail: string) {
    setListError(null);
    setSubmissionsList(null);
    if (!targetEmail.trim()) {
      setListError("Please enter your email address.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(targetEmail.trim())) {
      setListError("Please enter a valid email address.");
      return;
    }
    setListLoading(true);
    const res = await getSubmissionsByEmail(targetEmail.trim());
    setListLoading(false);
    if (!res.success) {
      setListError(res.error);
      return;
    }
    setSubmissionsList(res.data);
  }

  useEffect(() => {
    if (hasBoth) {
      setActiveTab("by-id");
      setSubmissionId(initialCode);
      setEmail(initialEmail);
    } else if (hasEmailOnly) {
      setActiveTab("by-email");
      setEmailForList(initialEmail);
      if (!hasAutoLoadedRef.current) {
        hasAutoLoadedRef.current = true;
        void fetchSubmissionsByEmail(initialEmail);
      }
    }
  }, [hasBoth, hasEmailOnly, initialCode, initialEmail]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setRecord(null);
    if (!submissionId.trim() || !email.trim()) {
      setError("Please enter both your Submission ID and your email address.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    await loadDetail(submissionId, email);
  }

  async function handleFindSubmissions(e: React.FormEvent) {
    e.preventDefault();
    await fetchSubmissionsByEmail(emailForList);
  }

  async function handleSelectSubmission(code: string) {
    // Sync states, switch tabs, and trigger lookup directly
    setSubmissionId(code);
    setEmail(emailForList);
    setActiveTab("by-id");
    await loadDetail(code, emailForList);
    setTimeout(() => {
      document
        .getElementById("novel-title")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
  }

  // Derive progress from current_status, not the free-text current_stage field.
  // This ensures the timeline always agrees with the status badge above it.
  const activeIndex = record
    ? (STATUS_TO_STAGE_INDEX[record.status as (typeof submissionStatuses)[number]] ?? -1)
    : -1;

  const isSpecialStatus = record
    ? (SPECIAL_STATUSES as readonly string[]).includes(record.status)
    : false;

  const missingFiles: string[] = [];
  if (record) {
    const isTerminalStatus = ["Published", "Rejected", "Withdrawn"].includes(record.status);
    const timeElapsed = new Date().getTime() - new Date(record.submittedAt).getTime();
    const beyondGracePeriod = record.status !== "Received" || timeElapsed > 15 * 60 * 1000;

    if (!isTerminalStatus) {
      if (
        !record.episodeCount &&
        (record.manuscriptUploadFailed || (!record.manuscriptUrl && beyondGracePeriod))
      ) {
        missingFiles.push("manuscript");
      }
      if (record.episodes) {
        record.episodes.forEach((ep) => {
          if (ep.upload_failed === true) {
            missingFiles.push(`Episode ${ep.episode_number}`);
          }
        });
      }
      if (record.coverUploadFailed || (!record.coverUrl && beyondGracePeriod)) {
        missingFiles.push("cover");
      }
    }
  }

  // ── Optimistic Reveal Logic ──
  const [isOptimisticPast, setIsOptimisticPast] = useState(false);

  useEffect(() => {
    if (!record?.estimatedPublishAt) {
      setIsOptimisticPast(false);
      return;
    }
    const target = new Date(record.estimatedPublishAt).getTime();
    const update = () => setIsOptimisticPast(Date.now() >= target);
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [record?.estimatedPublishAt]);

  const isStatusEligible = record ? SHOW_COUNTDOWN_STATUSES.includes(record.status) : false;
  const showOptimisticReveal =
    isStatusEligible && isOptimisticPast && !!record?.resolvedPublishedUrl;

  const { displayRecord, isOptimisticallyPublished } = useMemo(() => {
    if (!record) return { displayRecord: null, isOptimisticallyPublished: false };
    if (!showOptimisticReveal) return { displayRecord: record, isOptimisticallyPublished: false };

    if (record.novelStatus === "Ongoing" && record.episodes) {
      let virtuallyPublishedCount = 0;
      const virtualEps = record.episodes.map((ep) => {
        if (ep.published === false && ep.upload_failed === false && !!ep.drive_url) {
          virtuallyPublishedCount++;
          return { ...ep, published: true };
        }
        return ep;
      });

      if (virtuallyPublishedCount > 0) {
        return {
          displayRecord: { ...record, episodes: virtualEps },
          isOptimisticallyPublished: true,
        };
      }
      return { displayRecord: record, isOptimisticallyPublished: false };
    }

    // For Complete novels
    return { displayRecord: record, isOptimisticallyPublished: true };
  }, [record, showOptimisticReveal]);

  // Derive active editorial note and filter out stale file requests on approved/published submissions
  const rawNote = record?.note?.trim();
  const isStale = record && rawNote ? isStaleActionNote(rawNote, record.status) : false;
  const activeEditorialNote = rawNote && !isStale ? rawNote : null;

  return (
    <div>
      <SEO
        title="Track Your Novel Submission | Urdu Novel Bank"
        description="Check the status of your submitted Urdu novel. Enter your tracking ID to see real-time updates on our review and publication process."
      />
      <PageHero
        eyebrow="Submission"
        title="Track Submission"
        titleUrdu="اپنی سبمیشن کی صورتحال دیکھیں"
        description="Enter your Submission ID, or lookup all submissions sent from your email address."
      />
      <div className="mx-auto max-w-3xl px-4 sm:px-5 py-12 space-y-6">
        {/* Toggle tabs */}
        <div className="flex border-b border-border">
          <button
            onClick={() => {
              setActiveTab("by-id");
              setError(null);
            }}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === "by-id"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            Track by Submission ID
          </button>
          <button
            onClick={() => {
              setActiveTab("by-email");
              setListError(null);
            }}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === "by-email"
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            View All My Submissions
          </button>
        </div>

        {/* Tab 1: Track by Submission ID */}
        {activeTab === "by-id" && (
          <div className="space-y-6">
            {/* Lookup form */}
            <form
              onSubmit={handleSubmit}
              className="grid gap-5 rounded-xl border border-border bg-card p-4 sm:p-6 shadow-soft sm:grid-cols-2"
            >
              <div className="space-y-1.5">
                <Label htmlFor="sid">Submission ID</Label>
                <Input
                  id="sid"
                  placeholder="UNB-2026-0001"
                  value={submissionId}
                  onChange={(e) => setSubmissionId(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="temail">Email address</Label>
                <Input
                  id="temail"
                  type="email"
                  placeholder="writer@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" disabled={loading}>
                  {loading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Search className="size-4" />
                  )}
                  {loading ? "Checking…" : "Track Submission"}
                </Button>
              </div>
            </form>

            {/* Lookup error */}
            {error && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
                {error}
              </div>
            )}

            {/* Result card */}
            {record && (
              <div className="rounded-xl border border-border bg-card p-4 sm:p-6 shadow-soft">
                {/* Header — always shown */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2
                      id="novel-title"
                      className="font-display text-xl font-semibold break-words [word-break:break-word]"
                    >
                      {record.novelTitle}
                    </h2>
                    <p className="text-sm text-muted-foreground break-words [word-break:break-word]">
                      {record.penName} · {record.genre}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${statusColors[record.status] ?? "bg-muted text-muted-foreground"}`}
                  >
                    {record.status}
                  </span>
                </div>

                {/* Metadata row — always shown */}
                <dl className="mt-5 grid gap-4 border-t border-border pt-5 text-sm sm:grid-cols-3">
                  <div>
                    <dt className="text-xs text-muted-foreground uppercase">Submission ID</dt>
                    <dd className="mt-1 font-medium break-words [word-break:break-word]">
                      {record.submissionId}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground uppercase">Submitted</dt>
                    <dd className="mt-1 font-medium">{formatDateTime(record.submittedAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground uppercase">Last updated</dt>
                    <dd className="mt-1 font-medium">{formatDateTime(record.lastUpdated)}</dd>
                  </div>
                </dl>

                {/* ── Status-specific content ── */}

                {/* ── Editorial Messages & Status Alerts (Placed at the top of the card) ── */}

                {/* Action Required — attention card + response form (top of card) */}
                {record.status === "Action Required" && (
                  <ActionRequiredSection
                    record={record}
                    submissionCode={submissionId}
                    email={email}
                    onResponseSent={() => setRecord((r) => (r ? { ...r, hasResponse: true } : r))}
                  />
                )}

                {/* Rejected — rejection card (replaces progress timeline, top of card) */}
                {displayRecord?.status === "Rejected" && <RejectedCard record={displayRecord} />}

                {/* Editorial Update — active non-stale admin note shown prominently for non-ActionRequired / non-Rejected submissions */}
                {record.status !== "Action Required" &&
                  record.status !== "Rejected" &&
                  activeEditorialNote &&
                  (POST_APPROVAL_STATUSES.includes(record.status) ? (
                    <div className="mt-6 rounded-xl border border-emerald-300/70 bg-emerald-50/70 dark:border-emerald-800/60 dark:bg-emerald-950/30 p-4 sm:p-5 shadow-2xs">
                      <div className="flex items-start gap-3.5">
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                          <MessageSquare className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-emerald-950 dark:text-emerald-200 text-sm sm:text-base">
                              Editorial Update
                            </h3>
                            <span className="rounded-full bg-emerald-100 dark:bg-emerald-900/60 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-300">
                              From Editorial Team
                            </span>
                          </div>
                          <p className="mt-2 text-sm text-emerald-950/90 dark:text-emerald-200/90 leading-relaxed whitespace-pre-wrap break-words [word-break:break-word]">
                            {activeEditorialNote}
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-6 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:p-5 shadow-2xs">
                      <div className="flex items-start gap-3.5">
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <MessageSquare className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-foreground text-sm sm:text-base">
                              Editorial Update
                            </h3>
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
                              From Editorial Team
                            </span>
                          </div>
                          <p className="mt-2 text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap break-words [word-break:break-word]">
                            {activeEditorialNote}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}

                {/* Missing File Warning (shows across all statuses if files failed) */}
                {missingFiles.length > 0 && (
                  <div className="mt-6 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-destructive/10">
                        <AlertCircle className="h-4 w-4 text-destructive" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-foreground">Missing File</h3>
                        <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">
                          {getMissingFileMessage(missingFiles, record!.submissionId)}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {record.episodes && record.episodes.length > 0 && (
                  <div className="mt-6 rounded-xl border border-border bg-muted/30 p-4 sm:p-5 text-left">
                    <p className="font-semibold text-sm mb-3">
                      Episodes:{" "}
                      {
                        record.episodes.filter((e) => e.upload_failed === false && e.drive_url)
                          .length
                      }{" "}
                      of {record.episodeCount} submitted
                    </p>
                    <div className="flex flex-wrap gap-3">
                      {record.episodes.map((ep) => {
                        const isPending = (ep.upload_failed as boolean | null) === null;
                        return (
                          <div
                            key={ep.episode_number}
                            className={`flex items-center gap-1.5 text-sm ${ep.upload_failed === true ? "text-destructive" : ep.upload_failed === false && ep.drive_url ? "text-green-600" : "text-muted-foreground"}`}
                          >
                            {ep.upload_failed === true ? (
                              <XCircle className="size-4 shrink-0" />
                            ) : ep.upload_failed === false && ep.drive_url ? (
                              <CheckCircle2 className="size-4 shrink-0" />
                            ) : (
                              <Loader2 className="size-4 shrink-0 animate-spin" />
                            )}
                            <span
                              className={ep.upload_failed === true ? "line-through opacity-70" : ""}
                            >
                              Episode {ep.episode_number}
                            </span>
                            {ep.upload_failed === true && (
                              <span className="text-xs ml-1 no-underline opacity-100">
                                (failed)
                              </span>
                            )}
                            {isPending && (
                              <span className="text-xs ml-1 no-underline opacity-100">
                                (pending)
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Published — celebration card (replaces progress timeline if status is Published, or shown alongside timeline if only episodes are published) */}
                {displayRecord &&
                  (displayRecord.status === "Published" ||
                    (displayRecord.novelStatus === "Ongoing" &&
                      displayRecord.episodes?.some((ep) => ep.published)) ||
                    (isOptimisticallyPublished && displayRecord.novelStatus !== "Ongoing")) && (
                    <PublishedCard record={displayRecord} />
                  )}

                {/* Add New Episodes (Ongoing novels only) */}
                {record.novelStatus === "Ongoing" &&
                  !isSpecialStatus &&
                  record.status !== "Withdrawn" &&
                  !record.isCompleted && (
                    <AddNewEpisodesSection
                      record={record}
                      submissionCode={submissionId}
                      email={email}
                      onEpisodesAdded={() => {
                        // Refresh the record
                        loadDetail(submissionId, email);
                      }}
                    />
                  )}

                {/* Countdown display */}
                {displayRecord?.estimatedPublishAt &&
                  SHOW_COUNTDOWN_STATUSES.includes(displayRecord.status) && (
                    <PublishCountdown
                      estimatedPublishAt={displayRecord.estimatedPublishAt}
                      hideOnPast={isOptimisticallyPublished}
                    />
                  )}

                {/* Progress timeline — shown for all non-terminal statuses */}
                {!isSpecialStatus && record.status !== "Withdrawn" && (
                  <ProgressTimeline activeIndex={activeIndex} />
                )}

                {/* Withdrawn — simple terminal message */}
                {record.status === "Withdrawn" && (
                  <div className="mt-6 border-t border-border pt-5">
                    <p className="text-sm text-muted-foreground">
                      This submission has been withdrawn.{" "}
                      <Link
                        to="/contact"
                        className="text-primary hover:underline underline-offset-2"
                      >
                        Contact us
                      </Link>{" "}
                      if you have questions.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: View All My Submissions */}
        {activeTab === "by-email" && (
          <div className="space-y-6">
            {/* Search form */}
            <form
              onSubmit={handleFindSubmissions}
              className="flex flex-col sm:flex-row gap-4 sm:gap-3 items-stretch sm:items-end rounded-xl border border-border bg-card p-4 sm:p-6 shadow-soft"
            >
              <div className="flex-1 space-y-1.5 text-left">
                <Label htmlFor="search-email">Email address</Label>
                <Input
                  id="search-email"
                  type="email"
                  placeholder="writer@example.com"
                  value={emailForList}
                  onChange={(e) => setEmailForList(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full sm:w-auto" disabled={listLoading}>
                {listLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Search className="size-4" />
                )}
                {listLoading ? "Searching…" : "Find My Novels"}
              </Button>
            </form>

            {/* List lookup error */}
            {listError && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
                {listError}
              </div>
            )}

            {/* List results */}
            {submissionsList && (
              <div className="space-y-4">
                {submissionsList.length > 0 && submissionsList[0]?.full_name && (
                  <div className="mb-8 text-center">
                    <h2 className="font-display text-2xl font-semibold text-foreground mb-2">
                      Welcome, {submissionsList[0]?.full_name}
                    </h2>
                    <p className="text-muted-foreground text-sm">Here are all your submissions.</p>
                  </div>
                )}

                <div className="text-left">
                  <h3 className="font-semibold text-lg text-foreground">
                    Total Submissions ({submissionsList.length})
                  </h3>
                </div>
                {submissionsList.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-8 text-center bg-card">
                    <BookOpen className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
                    <p className="text-muted-foreground text-sm">
                      No submissions found for this email. Double check the spelling, or submit your
                      first novel.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {submissionsList.map((sub, i) => (
                      <div
                        key={sub.submission_code}
                        onClick={() => void handleSelectSubmission(sub.submission_code)}
                        className="group flex flex-col justify-between rounded-xl border border-border bg-card p-4 sm:p-5 shadow-soft hover:shadow-md hover:border-primary/30 transition-all cursor-pointer h-full"
                      >
                        <div className="space-y-2">
                          <div className="flex flex-wrap justify-between items-start gap-2">
                            <h4 className="font-semibold group-hover:text-primary transition-colors line-clamp-2 leading-snug break-words [word-break:break-word]">
                              {sub.novel_title}
                            </h4>
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${statusColors[sub.current_status] ?? "bg-muted text-muted-foreground"}`}
                            >
                              {sub.current_status}
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            {sub.genre && <span>{sub.genre}</span>}
                            <span className="flex items-center gap-1">
                              <Calendar className="h-3 w-3 shrink-0" />
                              {formatDateTime(sub.submission_date)}
                            </span>
                          </div>

                          {/* Countdown display (list view) */}
                          {sub.estimated_publish_at &&
                            SHOW_COUNTDOWN_STATUSES.includes(sub.current_status) && (
                              <PublishCountdown
                                estimatedPublishAt={sub.estimated_publish_at}
                                isSmall={true}
                              />
                            )}
                        </div>

                        <div className="mt-4 pt-3 border-t border-border/50 flex flex-wrap justify-between items-center gap-2 text-xs">
                          <span className="font-mono text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded">
                            {sub.submission_code}
                          </span>

                          <span className="text-primary group-hover:underline font-medium">
                            Track Status →
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <p className="mt-8 text-sm text-muted-foreground">
          Lost your Submission ID?{" "}
          <Link to="/contact" className="text-primary underline-offset-4 hover:underline">
            Contact us
          </Link>{" "}
          from the email address you submitted with.
        </p>
      </div>
    </div>
  );
}
