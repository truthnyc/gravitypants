import { useEffect, useRef } from "react";

/** Only accept a portal after this part of the footer has hydrated. */
export function CookieSettingsSlot() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    ref.current?.setAttribute("data-cookie-ready", "");
    window.dispatchEvent(new Event("cookie-settings-slot-ready"));
  }, []);
  return <span ref={ref} data-cookie-settings-slot className="contents" />;
}