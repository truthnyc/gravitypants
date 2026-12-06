import { useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { subscribeNewsletter } from "@/lib/site/newsletter.functions";
import { pastFirstPage, popupBlocked } from "@/components/site/Newsletter";
import {
  AIMANTE_NEWSLETTER_DELAY_MS,
  AIMANTE_NEWSLETTER_STORAGE_KEY,
  aimanteNewsletterPathAllowed,
  aimanteReelAspect,
  shouldShowAimanteNewsletter,
  type AimanteNewsletterContent,
} from "@/lib/site/aimante-newsletter";
import type { AimanteNewsletterReel } from "@/lib/site/aimante-newsletter.functions";
import { cn } from "@/lib/utils";

type Source = "aimante_popup" | "aimante_footer";
type SubscribeState = "idle" | "busy" | "done" | "error";

function subscribedBefore() {
  try {
    return localStorage.getItem(AIMANTE_NEWSLETTER_STORAGE_KEY) === "subscribed";
  } catch {
    return false;
  }
}

function useAimanteSubscribe(source: Source) {
  const subscribe = useServerFn(subscribeNewsletter);
  const [state, setState] = useState<SubscribeState>("idle");
  const [error, setError] = useState("");
  useEffect(() => {
    if (subscribedBefore()) setState("done");
  }, []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 255) {
      setState("error");
      setError("Enter a valid email address.");
      return;
    }
    setState("busy");
    setError("");
    try {
      await subscribe({ data: { email, source } });
      try {
        localStorage.setItem(AIMANTE_NEWSLETTER_STORAGE_KEY, "subscribed");
      } catch {
        /* storage is optional */
      }
      window.__lovableEvents?.track?.("project.aimante_newsletter_subscribed", {});
      setState("done");
    } catch {
      setState("error");
      setError("We couldn't sign you up. Please try again.");
    }
  };
  return { state, error, submit };
}

function AimanteSubscribeForm({
  source,
  content,
  compact = false,
}: {
  source: Source;
  content: AimanteNewsletterContent;
  compact?: boolean;
}) {
  const { state, error, submit } = useAimanteSubscribe(source);
  const id = `aimante-newsletter-${source}`;
  if (state === "done") {
    return compact ? (
      <p className="text-[14px] font-medium text-ap-ink" role="status">
        You're in. Check your inbox to confirm.
      </p>
    ) : null;
  }
  return (
    <form
      onSubmit={submit}
      noValidate
      className={cn("w-full", compact ? "flex flex-col gap-2 sm:flex-row" : "space-y-3")}
    >
      <label htmlFor={id} className="sr-only">
        Email address
      </label>
      <input
        id={id}
        name="email"
        type="email"
        required
        maxLength={255}
        autoComplete="email"
        placeholder="you@email.com"
        className={cn(
          "min-h-12 min-w-0 rounded-[8px] border border-ap-hairline bg-ap-card px-4 text-[15px] text-ap-ink outline-none placeholder:text-ap-subhead focus:border-ap-blue",
          compact ? "h-12 w-full sm:flex-1" : "h-12 w-full",
        )}
      />
      <button
        type="submit"
        disabled={state === "busy"}
        className={cn(
          "inline-flex h-12 min-h-12 shrink-0 items-center justify-center rounded-[8px] bg-ap-blue px-5 text-[15px] font-semibold text-ap-card transition-colors hover:bg-ap-blue-hover disabled:opacity-60",
          !compact && "w-full",
        )}
      >
        {state === "busy" ? (
          <Loader2 className="size-4 animate-spin" strokeWidth={1.7} aria-label="Subscribing" />
        ) : compact ? (
          "Subscribe"
        ) : (
          content.buttonLabel
        )}
      </button>
      {state === "error" && (
        <p className={cn("text-[13px] text-destructive", compact && "sm:w-full")} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export function AimanteFooterNewsletter({ content }: { content: AimanteNewsletterContent }) {
  return (
    <section
      aria-labelledby="aimante-footer-letter"
      className="rounded-[12px] bg-ap-panel p-5 md:col-span-2"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-8">
        <div className="shrink-0">
          <p className="text-[12px] font-semibold text-ap-blue">{content.eyebrow}</p>
          <h2
            id="aimante-footer-letter"
            className="mt-1 text-[20px] font-semibold tracking-[-0.025em] text-ap-ink"
          >
            {content.line1} <span className="text-ap-subhead">{content.line2}</span>
          </h2>
        </div>
        <div className="w-full max-w-[480px] md:flex-1">
          <AimanteSubscribeForm source="aimante_footer" content={content} compact />
        </div>
      </div>
    </section>
  );
}

export function AimanteNewsletterPopup({
  content,
  reel,
}: {
  content: AimanteNewsletterContent;
  reel: AimanteNewsletterReel | null;
}) {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const subscription = useAimanteSubscribe("aimante_popup");
  const { state, error, submit } = subscription;

  useEffect(() => {
    setOpen(false);
    if (!content.enabled || !aimanteNewsletterPathAllowed(pathname) || subscribedBefore()) return;
    let wanted = false;
    let shown = false;
    const eligibleAt = Date.now() + AIMANTE_NEWSLETTER_DELAY_MS;
    const tryShow = () => {
      wanted = true;
      let seen = false;
      try {
        seen = !!localStorage.getItem(AIMANTE_NEWSLETTER_STORAGE_KEY);
      } catch {
        seen = false;
      }
      if (
        !shouldShowAimanteNewsletter({
          now: Date.now(),
          eligibleAt,
          wanted,
          blocked: popupBlocked(document),
          seen,
        })
      )
        return;
      shown = true;
      try {
        localStorage.setItem(AIMANTE_NEWSLETTER_STORAGE_KEY, "shown");
      } catch {
        /* storage is optional */
      }
      setOpen(true);
      window.__lovableEvents?.track?.("project.aimante_newsletter_shown", {});
      cleanup();
    };
    const onScroll = () => {
      if (!wanted && pastFirstPage(document, window)) tryShow();
    };
    const onLeave = (event: MouseEvent) => {
      if (!event.relatedTarget && event.clientY <= 0) tryShow();
    };
    const desktop = window.matchMedia("(min-width: 768px) and (pointer: fine)").matches;
    const poll = window.setInterval(() => {
      if (wanted && !shown) tryShow();
    }, 250);
    window.addEventListener("scroll", onScroll, { passive: true });
    if (desktop) document.addEventListener("mouseout", onLeave);
    function cleanup() {
      window.clearInterval(poll);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("mouseout", onLeave);
    }
    return cleanup;
  }, [content.enabled, pathname]);

  const close = (next: boolean) => {
    setOpen(next);
    if (!next && state !== "done")
      window.__lovableEvents?.track?.("project.aimante_newsletter_dismissed", {});
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        className={cn(
          "bottom-0 left-0 top-auto block max-h-[92dvh] w-full max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-b-none rounded-t-[12px] border-0 bg-ap-card p-0 font-ap shadow-popover",
          "sm:rounded-none md:bottom-auto md:left-[50%] md:top-[50%] md:max-w-[660px] md:translate-x-[-50%] md:translate-y-[-50%] md:overflow-hidden md:rounded-[12px]",
          "[&>button:last-child]:z-20 [&>button:last-child]:right-4 [&>button:last-child]:top-4 [&>button:last-child]:grid [&>button:last-child]:size-9 [&>button:last-child]:place-items-center [&>button:last-child]:rounded-full [&>button:last-child]:bg-ap-card [&>button:last-child]:text-ap-ink [&>button:last-child]:opacity-100 [&>button:last-child]:shadow-ap-soft",
        )}
      >
        <div
          aria-hidden
          className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-ap-hairline md:hidden"
        />
        {state === "done" ? (
          <div className="px-6 pb-8 pt-10 md:px-9 md:py-10">
            <span className="grid size-12 place-items-center rounded-full bg-ap-soft-blue text-ap-blue">
              <Check className="size-6" strokeWidth={1.7} aria-hidden />
            </span>
            <DialogTitle className="mt-6 text-[30px] font-semibold tracking-[-0.03em] text-ap-ink">
              {content.successTitle}
            </DialogTitle>
            <DialogDescription className="mt-3 max-w-[440px] text-[16px] leading-relaxed text-ap-body">
              {content.successDescription}
            </DialogDescription>
            <button
              type="button"
              onClick={() => close(false)}
              className="mt-7 h-12 w-full rounded-[8px] bg-ap-panel px-5 text-[15px] font-semibold text-ap-ink hover:bg-ap-media"
            >
              Keep browsing
            </button>
          </div>
        ) : (
          <div className="md:grid md:grid-cols-[minmax(0,1fr)_290px]">
            <div className="px-6 pb-7 pt-10 md:px-8 md:py-9">
              <p className="text-[12px] font-semibold text-ap-blue">{content.eyebrow}</p>
              <DialogTitle className="mt-3 whitespace-nowrap text-[clamp(25px,7.4vw,30px)] font-semibold leading-[1.1] tracking-[-0.035em] text-ap-ink">
                {content.line1} <span className="text-ap-subhead">{content.line2}</span>
              </DialogTitle>
              <DialogDescription className="mt-4 max-w-[340px] text-[15px] leading-[1.55] text-ap-body">
                {content.description}
              </DialogDescription>
              <form onSubmit={submit} noValidate className="mt-7 space-y-3">
                <label htmlFor="aimante-newsletter-popup-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="aimante-newsletter-popup-email"
                  name="email"
                  type="email"
                  required
                  maxLength={255}
                  autoComplete="email"
                  placeholder="you@email.com"
                  className="h-12 min-h-12 w-full min-w-0 rounded-[8px] border border-ap-hairline bg-ap-card px-4 text-[15px] text-ap-ink outline-none placeholder:text-ap-subhead focus:border-ap-blue"
                />
                <button
                  type="submit"
                  disabled={state === "busy"}
                  className="inline-flex h-12 min-h-12 w-full items-center justify-center rounded-[8px] bg-ap-blue px-5 text-[15px] font-semibold text-ap-card transition-colors hover:bg-ap-blue-hover disabled:opacity-60"
                >
                  {state === "busy" ? (
                    <Loader2
                      className="size-4 animate-spin"
                      strokeWidth={1.7}
                      aria-label="Subscribing"
                    />
                  ) : (
                    content.buttonLabel
                  )}
                </button>
                {state === "error" && (
                  <p className="text-[13px] text-destructive" role="alert">
                    {error}
                  </p>
                )}
              </form>
              <p className="mt-4 text-center text-[12px] text-ap-muted">{content.note}</p>
            </div>
            {reel && (
              <div className="hidden flex-col justify-center bg-ap-panel p-6 md:flex">
                <div
                  className="w-full overflow-hidden rounded-[8px] bg-ap-media"
                  style={{ aspectRatio: aimanteReelAspect(reel.format) }}
                >
                  <video
                    key={reel.id}
                    src={reel.video}
                    poster={reel.poster ?? undefined}
                    autoPlay
                    muted
                    loop
                    playsInline
                    preload="metadata"
                    aria-hidden
                    className="size-full object-cover"
                  />
                </div>
                <p className="mt-3 text-center text-[12px] text-ap-body">
                  Featured this week ·{" "}
                  <span className="font-semibold text-ap-ink">{reel.brandName}</span>
                </p>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
