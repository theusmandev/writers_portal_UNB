import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/portal/PageHero";
import { HandbookCallout } from "@/components/portal/HandbookCallout";
import { guidelines } from "@/data/content";
import { FadeIn } from "@/components/portal/FadeIn";
import { SEO } from "@/components/SEO";

export default function GuidelinesPage() {
  return (
    <div>
      <SEO
        title="Submission Guidelines for Urdu Novel Writers | Urdu Novel Bank"
        description="Read our comprehensive submission guidelines. Learn about our formatting requirements, content policies, and how to prepare your Urdu novel for publication."
      />
      <PageHero
        eyebrow="For Writers"
        title="Submission Guidelines"
        titleUrdu="ناول بھیجنے کی ہدایات"
        description="Please read these before submitting. Manuscripts that follow the guidelines are processed faster and published within 7 days."
      />
      <div className="mx-auto max-w-4xl px-5 py-16">
        <HandbookCallout className="mb-8" />
        <div className="grid gap-6 sm:grid-cols-2">
          {guidelines.map((section, i) => (
            <FadeIn
              as="section"
              key={section.title}
              delayMs={i * 100}
              className="rounded-xl border border-border bg-card p-6 shadow-soft"
            >
              <h2 className="font-display text-lg font-semibold">{section.title}</h2>
              <ul className="mt-4 space-y-2.5">
                {section.items.map((item) => (
                  <li key={item} className="flex gap-2.5 text-sm leading-relaxed">
                    <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span className="text-muted-foreground">{item}</span>
                  </li>
                ))}
              </ul>
              {section.note && (
                <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground italic">
                  {section.note}
                </p>
              )}
            </FadeIn>
          ))}
        </div>

        <FadeIn className="mt-10 rounded-xl border border-border bg-primary/5 p-6">
          <p className="urdu text-lg leading-loose">
            براہِ کرم اپنا مسودہ یونیکوڈ اردو فونٹ میں بھیجیں۔ مکمل ناول کو ترجیح دی جاتی ہے، اور ہر
            مسودے کا جائزہ ادارتی ٹیم خود لیتی ہے۔
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/submit">Submit Your Novel</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/policy">Read the Publication Policy</Link>
            </Button>
          </div>
        </FadeIn>
      </div>
    </div>
  );
}
