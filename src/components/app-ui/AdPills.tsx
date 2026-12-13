import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { projectKeys, saveEditorDoc, useBrandKit, type EditorDoc } from "@/lib/stillframe/data";
import { refitForMainSize, sizeLabel } from "@/lib/stillframe/main-size";
import type { Format } from "@/lib/stillframe/types";

/** Main-size change with re-fit, toast and 6-second Undo. `set` replaces the whole doc. */
export function useMainSizeChange(doc: EditorDoc, set: (next: EditorDoc) => void, images?: Map<string, HTMLImageElement>) {
  const { data: settings } = useBrandKit();
  return (format: Format) => {
    if (format === doc.project.primary_format) return;
    const prev = doc;
    set(refitForMainSize(doc, format, settings?.default_logo_positions, images));
    toast(`${sizeLabel(format)} is now your main size. It looks the same; other sizes adapt from it.`, {
      duration: 6000,
      action: { label: "Undo", onClick: () => set(prev) },
    });
  };
}

/** For steps that show a saved ad without an editable doc (Export, Share). */
export function useSaveDoc(doc: EditorDoc) {
  const qc = useQueryClient();
  return (next: EditorDoc) => {
    void saveEditorDoc(doc, next)
      .then(() => qc.invalidateQueries({ queryKey: projectKeys.detail(doc.project.id) }))
      .catch(() => toast.error("Couldn't save the size. Try again."));
  };
}
