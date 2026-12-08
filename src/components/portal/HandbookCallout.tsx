import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FadeIn } from "@/components/portal/FadeIn";
import { HANDBOOK_CONFIG } from "@/config/handbook";

export function HandbookCallout({ className = "mb-8" }: { className?: string }) {
  return (
    <FadeIn
      className={`rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3.5 sm:px-5 sm:py-4 shadow-soft ${className}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/15 text-primary">
            <BookOpen className="size-4" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <p dir="rtl" className="urdu text-base sm:text-lg text-foreground leading-[2.1]">
              مکمل تصویری رہنمائی کے لیے آفیشل رائٹر ہینڈ بک پڑھیں یا ڈاؤن لوڈ کریں
            </p>
            <p className="text-xs text-muted-foreground">
              {HANDBOOK_CONFIG.chaptersCount} Chapters &middot; {HANDBOOK_CONFIG.visualGuidesCount}{" "}
              Visual Guides &middot; Free Urdu PDF
            </p>
          </div>
        </div>
        <Button
          asChild
          size="sm"
          variant="outline"
          className="shrink-0 bg-card self-start sm:self-center"
        >
          <Link to="/handbook">
            Writer&apos;s Handbook <ArrowRight className="ml-1.5 size-3.5" />
          </Link>
        </Button>
      </div>
    </FadeIn>
  );
}
