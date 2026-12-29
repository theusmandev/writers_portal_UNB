import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  CalendarClock,
  Eye,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  GREETINGS_ACTIVE_QUERY_KEY,
  GREETINGS_ADMIN_QUERY_KEY,
  bumpSeasonalGreetingVersion,
  deleteSeasonalGreeting,
  listSeasonalGreetings,
  normalizeCampaignKey,
  saveSeasonalGreeting,
  toggleSeasonalGreetingActive,
} from "./greetingsApi";
import { GREETING_THEME_LIST, getGreetingTheme } from "./themes";
import {
  containsUrduScript,
  getGreetingRuntimeStatus,
  type GreetingAnimationStyle,
  type GreetingRuntimeStatus,
  type GreetingThemeId,
  type SeasonalGreeting,
} from "./types";
import { SeasonalGreetingModal } from "./SeasonalGreetingModal";

interface GreetingDraft {
  id?: string | undefined;
  campaign_key: string;
  name: string;
  is_active: boolean;
  theme_id: GreetingThemeId;
  animation_style: GreetingAnimationStyle;
  eyebrow: string;
  title: string;
  message: string;
  signature: string;
  cta_label: string;
  starts_at_local: string;
  ends_at_local: string;
  display_version: number;
}

const ANIMATION_OPTIONS: ReadonlyArray<{
  id: GreetingAnimationStyle;
  label: string;
  hint: string;
}> = [
  { id: "confetti", label: "Confetti", hint: "Metallic foil & paper ribbons" },
  { id: "sparkles", label: "Sparkles", hint: "Soft rising gold motes" },
  { id: "none", label: "None", hint: "Clean modal without particles" },
];

const STATUS_BADGE_MAP: Record<
  GreetingRuntimeStatus,
  { label: string; badgeClass: string; description: string }
> = {
  live: {
    label: "Live",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    description: "Currently live on the homepage for visitors who have not dismissed this version.",
  },
  scheduled: {
    label: "Scheduled",
    badgeClass: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30",
    description:
      "Switch is ON and queued — it will appear automatically once the start time arrives.",
  },
  expired: {
    label: "Expired",
    badgeClass: "bg-stone-500/15 text-stone-700 dark:text-stone-300 border-stone-500/30",
    description:
      "Switch is ON, but the scheduled end time has passed so it is hidden from visitors.",
  },
  off: {
    label: "Off",
    badgeClass: "bg-muted text-muted-foreground border-border",
    description: "Hidden from homepage visitors. Turn ON whenever you are ready to go live.",
  },
};

function isoToLocalInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function localInputToIso(localStr: string): string | null {
  const trimmed = localStr.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function greetingToDraft(greeting: SeasonalGreeting): GreetingDraft {
  return {
    id: greeting.id,
    campaign_key: greeting.campaign_key,
    name: greeting.name,
    is_active: greeting.is_active,
    theme_id: greeting.theme_id,
    animation_style: greeting.animation_style,
    eyebrow: greeting.eyebrow,
    title: greeting.title,
    message: greeting.message,
    signature: greeting.signature,
    cta_label: greeting.cta_label,
    starts_at_local: isoToLocalInput(greeting.starts_at),
    ends_at_local: isoToLocalInput(greeting.ends_at),
    display_version: greeting.display_version,
  };
}

function createEmptyDraft(): GreetingDraft {
  return {
    campaign_key: "",
    name: "",
    is_active: false,
    theme_id: "new_year_gold",
    animation_style: "confetti",
    eyebrow: "",
    title: "",
    message: "",
    signature: "اردو ناول بینک",
    cta_label: "شکریہ، آگے بڑھیں",
    starts_at_local: "",
    ends_at_local: "",
    display_version: 1,
  };
}

export default function AdminGreetingsManager() {
  const queryClient = useQueryClient();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [keyManuallyEdited, setKeyManuallyEdited] = useState(false);
  const [draft, setDraft] = useState<GreetingDraft>(createEmptyDraft);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmBumpOpen, setConfirmBumpOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const {
    data: campaigns = [],
    isLoading,
    error: loadError,
  } = useQuery<SeasonalGreeting[]>({
    queryKey: GREETINGS_ADMIN_QUERY_KEY,
    queryFn: async () => {
      const res = await listSeasonalGreetings();
      if (!res.success) {
        throw new Error(res.error);
      }
      return res.data;
    },
    refetchOnWindowFocus: false,
  });

  // Select initial campaign once loaded
  useEffect(() => {
    if (isCreatingNew || campaigns.length === 0) return;

    const currentMatch = selectedId ? campaigns.find((c) => c.id === selectedId) : undefined;
    if (currentMatch) return;

    const first = campaigns[0];
    if (first) {
      setSelectedId(first.id);
      setDraft(greetingToDraft(first));
      setKeyManuallyEdited(true);
    }
  }, [campaigns, isCreatingNew, selectedId]);

  const invalidateGreetingQueries = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: GREETINGS_ADMIN_QUERY_KEY }),
      queryClient.invalidateQueries({ queryKey: GREETINGS_ACTIVE_QUERY_KEY }),
    ]);
  };

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await toggleSeasonalGreetingActive(id, isActive);
      if (!res.success) throw new Error(res.error);
      return res.data;
    },
    onSuccess: async (updated) => {
      await invalidateGreetingQueries();
      if (draft.id === updated.id) {
        setDraft((prev) => ({ ...prev, is_active: updated.is_active }));
      }
      toast.success(
        updated.is_active
          ? `"${updated.name}" is now active on the homepage.`
          : `"${updated.name}" turned off.`,
      );
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to toggle greeting.");
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (currentDraft: GreetingDraft) => {
      const res = await saveSeasonalGreeting({
        id: currentDraft.id,
        campaign_key: currentDraft.campaign_key,
        name: currentDraft.name,
        is_active: currentDraft.is_active,
        theme_id: currentDraft.theme_id,
        animation_style: currentDraft.animation_style,
        eyebrow: currentDraft.eyebrow,
        title: currentDraft.title,
        message: currentDraft.message,
        signature: currentDraft.signature,
        cta_label: currentDraft.cta_label,
        starts_at: localInputToIso(currentDraft.starts_at_local),
        ends_at: localInputToIso(currentDraft.ends_at_local),
        display_version: currentDraft.display_version,
      });
      if (!res.success) throw new Error(res.error);
      return res.data;
    },
    onSuccess: async (saved) => {
      setIsCreatingNew(false);
      setSelectedId(saved.id);
      setDraft(greetingToDraft(saved));
      setKeyManuallyEdited(true);
      await invalidateGreetingQueries();
      toast.success(`Saved "${saved.name}".`);
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to save greeting.");
    },
  });

  const bumpMutation = useMutation({
    mutationFn: async ({ id, nextVersion }: { id: string; nextVersion: number }) => {
      const res = await bumpSeasonalGreetingVersion(id, nextVersion);
      if (!res.success) throw new Error(res.error);
      return res.data;
    },
    onSuccess: async (updated) => {
      setConfirmBumpOpen(false);
      if (draft.id === updated.id) {
        setDraft((prev) => ({ ...prev, display_version: updated.display_version }));
      }
      await invalidateGreetingQueries();
      toast.success(
        `"${updated.name}" bumped to v${updated.display_version} — visitors will see it once again.`,
      );
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to bump greeting version.");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await deleteSeasonalGreeting(id);
      if (!res.success) throw new Error(res.error);
      return id;
    },
    onSuccess: async (deletedId) => {
      setConfirmDeleteOpen(false);
      if (selectedId === deletedId) {
        setSelectedId(null);
      }
      setIsCreatingNew(false);
      const remaining = campaigns.filter((c) => c.id !== deletedId);
      const nextFirst = remaining[0];
      if (nextFirst) {
        setIsCreatingNew(false);
        setSelectedId(nextFirst.id);
        setDraft(greetingToDraft(nextFirst));
        setKeyManuallyEdited(true);
      } else {
        setIsCreatingNew(true);
        setDraft(createEmptyDraft());
        setKeyManuallyEdited(false);
      }
      await invalidateGreetingQueries();
      toast.success("Greeting campaign deleted.");
    },
    onError: (err: unknown) => {
      toast.error(err instanceof Error ? err.message : "Failed to delete greeting.");
    },
  });

  const activeSummary = useMemo(() => {
    const active = campaigns.find((c) => c.is_active);
    if (!active) {
      return {
        label: "All Greetings Off",
        badgeClass: "bg-muted text-muted-foreground border-border",
      };
    }
    const status = getGreetingRuntimeStatus(active);
    const meta = STATUS_BADGE_MAP[status];
    return {
      label: `${meta.label}: ${active.name}`,
      badgeClass: meta.badgeClass,
    };
  }, [campaigns]);

  const draftRuntimeStatus: GreetingRuntimeStatus = getGreetingRuntimeStatus({
    is_active: draft.is_active,
    starts_at: localInputToIso(draft.starts_at_local),
    ends_at: localInputToIso(draft.ends_at_local),
  });
  const draftStatusMeta = STATUS_BADGE_MAP[draftRuntimeStatus];

  const previewGreeting: SeasonalGreeting = {
    id: draft.id ?? "preview-greeting",
    campaign_key: draft.campaign_key || "preview",
    name: draft.name || "Preview Greeting",
    is_active: draft.is_active,
    theme_id: draft.theme_id,
    animation_style: draft.animation_style,
    eyebrow: draft.eyebrow,
    title: draft.title || "نیا سال، نئے خواب، نئی تحریریں",
    message: draft.message || "قلم کی روشنی کبھی ماند نہ پڑے، خیالوں کے دریچے کبھی بند نہ ہوں۔",
    signature: draft.signature,
    cta_label: draft.cta_label || "شکریہ، آگے بڑھیں",
    starts_at: localInputToIso(draft.starts_at_local),
    ends_at: localInputToIso(draft.ends_at_local),
    display_version: draft.display_version,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  function handleSelectCampaign(campaign: SeasonalGreeting) {
    setIsCreatingNew(false);
    setSelectedId(campaign.id);
    setDraft(greetingToDraft(campaign));
    setKeyManuallyEdited(true);
  }

  function handleStartNew() {
    setIsCreatingNew(true);
    setSelectedId(null);
    setDraft(createEmptyDraft());
    setKeyManuallyEdited(false);
  }

  function handleNameChange(value: string) {
    setDraft((prev) => ({
      ...prev,
      name: value,
      ...(isCreatingNew && !keyManuallyEdited ? { campaign_key: normalizeCampaignKey(value) } : {}),
    }));
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    saveMutation.mutate(draft);
  }

  const anyPending =
    saveMutation.isPending ||
    toggleMutation.isPending ||
    bumpMutation.isPending ||
    deleteMutation.isPending;

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-6xl">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-primary shrink-0" />
              <span>Seasonal Greetings</span>
            </h1>
            <span
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${activeSummary.badgeClass}`}
            >
              {activeSummary.label}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            Manage homepage seasonal celebration popups, themes, Urdu copy, and optional schedules.
          </p>
        </div>

        <Button onClick={handleStartNew} className="w-full sm:w-auto shrink-0">
          <Plus className="mr-2 h-4 w-4" />
          New Greeting
        </Button>
      </div>

      {isLoading ? (
        <div className="flex h-48 items-center justify-center rounded-xl border bg-card">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : loadError ? (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            {loadError instanceof Error ? loadError.message : "Could not load seasonal greetings."}
          </span>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[330px_1fr] items-start">
          {/* Left Pane: Campaign List */}
          <div className="rounded-xl border bg-card shadow-sm overflow-hidden">
            <div className="border-b px-4 py-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Saved Campaigns</h2>
              <span className="text-xs text-muted-foreground">{campaigns.length} total</span>
            </div>

            {campaigns.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                No greeting campaigns yet. Click &quot;New Greeting&quot; to create one.
              </div>
            ) : (
              <div className="divide-y">
                {campaigns.map((campaign) => {
                  const status = getGreetingRuntimeStatus(campaign);
                  const statusMeta = STATUS_BADGE_MAP[status];
                  const theme = getGreetingTheme(campaign.theme_id);
                  const isSelected = !isCreatingNew && selectedId === campaign.id;

                  return (
                    <div
                      key={campaign.id}
                      className={`p-3.5 transition-colors ${
                        isSelected ? "bg-primary/5" : "hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => handleSelectCampaign(campaign)}
                          className="min-w-0 flex-1 text-left focus-visible:outline-none"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                              style={{ backgroundColor: theme.swatchColors[1] }}
                            />
                            <span className="font-medium text-sm truncate">{campaign.name}</span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta.badgeClass}`}
                            >
                              {statusMeta.label}
                            </span>
                            <span className="text-[11px] font-mono text-muted-foreground truncate">
                              {campaign.campaign_key}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              · v{campaign.display_version}
                            </span>
                          </div>
                        </button>

                        <div
                          className="flex flex-col items-end gap-1 pt-0.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Switch
                            checked={campaign.is_active}
                            onCheckedChange={(checked) =>
                              toggleMutation.mutate({ id: campaign.id, isActive: checked })
                            }
                            disabled={anyPending}
                            aria-label={`Toggle ${campaign.name}`}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Pane: Campaign Editor */}
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Master Switch & Status */}
            <div className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">
                      {isCreatingNew ? "New Greeting Campaign" : draft.name || "Edit Campaign"}
                    </h2>
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${draftStatusMeta.badgeClass}`}
                    >
                      {draftStatusMeta.label}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">{draftStatusMeta.description}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <Label htmlFor="greeting-master-toggle" className="text-sm">
                    Active
                  </Label>
                  <Switch
                    id="greeting-master-toggle"
                    checked={draft.is_active}
                    onCheckedChange={(checked) =>
                      setDraft((prev) => ({ ...prev, is_active: checked }))
                    }
                    disabled={anyPending}
                  />
                </div>
              </div>

              <p className="text-xs text-muted-foreground border-t pt-3">
                Only one campaign can be active at a time — turning one ON automatically turns off
                any previously active campaign.
              </p>
            </div>

            {/* Theme & Animation */}
            <div className="rounded-xl border bg-card p-5 shadow-sm space-y-5">
              <div className="space-y-2.5">
                <Label className="text-sm font-semibold">Theme Preset</Label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {GREETING_THEME_LIST.map((theme) => {
                    const selected = draft.theme_id === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, theme_id: theme.id }))}
                        className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                          selected
                            ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                            : "border-border hover:border-primary/40 hover:bg-muted/30"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 mb-2">
                          {theme.swatchColors.map((hex) => (
                            <span
                              key={hex}
                              className="h-4 w-4 rounded-full border border-black/15"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                        <p className="text-sm font-semibold leading-tight">{theme.label}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">{theme.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5 border-t pt-4">
                <Label className="text-sm font-semibold">Particle Animation</Label>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {ANIMATION_OPTIONS.map((opt) => {
                    const selected = draft.animation_style === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((prev) => ({ ...prev, animation_style: opt.id }))}
                        className={`rounded-lg border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                          selected
                            ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                            : "border-border hover:border-primary/40 hover:bg-muted/30"
                        }`}
                      >
                        <p className="text-sm font-medium">{opt.label}</p>
                        <p className="text-xs text-muted-foreground">{opt.hint}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Campaign Metadata & Urdu-Friendly Copy */}
            <div className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
              <h3 className="text-sm font-semibold">Greeting Content</h3>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="greeting-name">Campaign Name (Admin Label) *</Label>
                  <Input
                    id="greeting-name"
                    placeholder="e.g. New Year 2027"
                    value={draft.name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    disabled={anyPending}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="greeting-key">Campaign Key (Slug) *</Label>
                  <Input
                    id="greeting-key"
                    placeholder="e.g. new-year-2027"
                    value={draft.campaign_key}
                    onChange={(e) => {
                      setKeyManuallyEdited(true);
                      setDraft((prev) => ({
                        ...prev,
                        campaign_key: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
                      }));
                    }}
                    disabled={anyPending}
                    className="font-mono text-sm"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="greeting-eyebrow">Eyebrow / Badge (Optional)</Label>
                <Input
                  id="greeting-eyebrow"
                  dir="auto"
                  placeholder="خوش آمدید 2027!"
                  value={draft.eyebrow}
                  onChange={(e) => setDraft((prev) => ({ ...prev, eyebrow: e.target.value }))}
                  disabled={anyPending}
                  className={
                    containsUrduScript(draft.eyebrow) ? "urdu leading-[1.9] text-base" : ""
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="greeting-title">Greeting Title *</Label>
                <Input
                  id="greeting-title"
                  dir="auto"
                  placeholder="نیا سال، نئے خواب، نئی تحریریں"
                  value={draft.title}
                  onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                  disabled={anyPending}
                  className={containsUrduScript(draft.title) ? "urdu leading-[1.9] text-lg" : ""}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="greeting-message">Greeting Message *</Label>
                <Textarea
                  id="greeting-message"
                  dir="auto"
                  rows={4}
                  placeholder="Write your Urdu or English greeting message..."
                  value={draft.message}
                  onChange={(e) => setDraft((prev) => ({ ...prev, message: e.target.value }))}
                  disabled={anyPending}
                  className={
                    containsUrduScript(draft.message)
                      ? "urdu leading-[2.1] text-base min-h-[120px]"
                      : "min-h-[110px]"
                  }
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="greeting-signature">Signature (Optional)</Label>
                  <Input
                    id="greeting-signature"
                    dir="auto"
                    placeholder="اردو ناول بینک"
                    value={draft.signature}
                    onChange={(e) => setDraft((prev) => ({ ...prev, signature: e.target.value }))}
                    disabled={anyPending}
                    className={
                      containsUrduScript(draft.signature) ? "urdu leading-[1.9] text-base" : ""
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="greeting-cta">Button Label</Label>
                  <Input
                    id="greeting-cta"
                    dir="auto"
                    placeholder="شکریہ، آگے بڑھیں"
                    value={draft.cta_label}
                    onChange={(e) => setDraft((prev) => ({ ...prev, cta_label: e.target.value }))}
                    disabled={anyPending}
                    className={
                      containsUrduScript(draft.cta_label) ? "urdu leading-[1.9] text-base" : ""
                    }
                  />
                </div>
              </div>
            </div>

            {/* Optional Auto-Schedule */}
            <div className="rounded-xl border bg-card p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-primary" />
                  <h3 className="text-sm font-semibold">Optional Auto-Schedule</h3>
                </div>
                {(draft.starts_at_local || draft.ends_at_local) && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        starts_at_local: "",
                        ends_at_local: "",
                      }))
                    }
                    className="h-7 px-2.5 text-xs text-muted-foreground"
                  >
                    <X className="mr-1 h-3.5 w-3.5" />
                    Clear dates
                  </Button>
                )}
              </div>

              <p className="text-xs text-muted-foreground">
                Leave blank to control manually with the ON/OFF switch.
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="greeting-starts-at">Starts At (Local Time)</Label>
                  <Input
                    id="greeting-starts-at"
                    type="datetime-local"
                    value={draft.starts_at_local}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, starts_at_local: e.target.value }))
                    }
                    disabled={anyPending}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="greeting-ends-at">Ends At (Local Time)</Label>
                  <Input
                    id="greeting-ends-at"
                    type="datetime-local"
                    value={draft.ends_at_local}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, ends_at_local: e.target.value }))
                    }
                    disabled={anyPending}
                  />
                </div>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPreviewOpen(true)}
                  className="flex-1 sm:flex-initial"
                >
                  <Eye className="mr-2 h-4 w-4" />
                  Live Preview
                </Button>

                <Button type="submit" disabled={anyPending} className="flex-1 sm:flex-initial">
                  {saveMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-2 h-4 w-4" />
                  )}
                  {isCreatingNew ? "Create Campaign" : "Save Changes"}
                </Button>
              </div>

              {!isCreatingNew && draft.id && (
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setConfirmBumpOpen(true)}
                    disabled={anyPending}
                    className="flex-1 sm:flex-initial"
                  >
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Show Again to Everyone
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setConfirmDeleteOpen(true)}
                    disabled={anyPending}
                    className="text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </Button>
                </div>
              )}
            </div>
          </form>
        </div>
      )}

      {/* Live Preview Modal (never touches localStorage) */}
      {previewOpen && (
        <SeasonalGreetingModal
          greeting={previewGreeting}
          onDismiss={() => setPreviewOpen(false)}
          isPreview
        />
      )}

      {/* Show Again to Everyone Confirmation */}
      <AlertDialog open={confirmBumpOpen} onOpenChange={setConfirmBumpOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Show greeting again to all visitors?</AlertDialogTitle>
            <AlertDialogDescription>
              This increments the display version from v{draft.display_version} to v
              {draft.display_version + 1}. Visitors who previously dismissed &quot;{draft.name}
              &quot; will see it once again when it is live on the homepage.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!draft.id) return;
                bumpMutation.mutate({
                  id: draft.id,
                  nextVersion: draft.display_version + 1,
                });
              }}
            >
              Bump to v{draft.display_version + 1}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Confirmation */}
      <AlertDialog open={confirmDeleteOpen} onOpenChange={setConfirmDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete greeting campaign?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to permanently delete &quot;{draft.name}&quot;? This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!draft.id) return;
                deleteMutation.mutate(draft.id);
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
