import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import type { EditorDoc } from "@/lib/stillframe/data";
import type { NamedBrandKit } from "@/lib/stillframe/types";
import { applyKitToDoc, needsKitRepair } from "@/lib/stillframe/apply-kit";
import { applyKitStyleToDoc, hasKitStyle } from "@/lib/stillframe/kit-style";

export function useKitApplication(doc: EditorDoc, kits: NamedBrandKit[] | undefined,
  apply: (change: (doc: EditorDoc) => EditorDoc) => void, undo: () => void, readOnly: boolean) {
  const checked = useRef(new Set<string>());
  const named = kits?.find((kit) => kit.id === doc.project.brand_kit_id);
  const applyKit = useCallback((kit: NamedBrandKit | null) => {
    if (readOnly) return;
    if (kit) checked.current.add(`${kit.id}:${kit.updated_at}`);
    apply((current) => applyKitToDoc(current, kit));
    if (!kit) return;
    const styleIt = () => {
      apply((current) => applyKitStyleToDoc(current, kit));
      toast(`${kit.name} style applied.`, { duration: 6000, action: { label: "Undo", onClick: undo } });
    };
    // Existing reels are never restyled silently: the kit's style is a separate, explicit step.
    toast(`${kit.name} applied: logo and fonts.`, {
      duration: 8000,
      action: { label: "Undo", onClick: undo },
      ...(hasKitStyle(kit.style) ? { cancel: { label: `Apply ${kit.name} style to this reel`, onClick: styleIt } } : {}),
    });
  }, [apply, undo, readOnly]);

  useEffect(() => {
    if (readOnly || !named) return;
    const key = `${named.id}:${named.updated_at}`;
    if (checked.current.has(key)) return;
    checked.current.add(key);
    if (doc.project.logo.kit_stamp !== named.updated_at || needsKitRepair(doc, named)) {
      apply((current) => applyKitToDoc(current, named));
    }
    // Inspect once per kit revision; undo must not immediately trigger another repair.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [named?.id, named?.updated_at, readOnly]);
  return applyKit;
}