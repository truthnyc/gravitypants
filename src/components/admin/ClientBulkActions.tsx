import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { MoreHorizontal, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { adminAction } from "@/lib/stillframe/admin.functions";
import { CLIENT_ACTIONS, CLIENT_ACTION_LABELS, CLIENT_BATCH_LIMIT, clientBulkInput, runClientBatch, type BulkClient, type ClientBulkAction } from "@/lib/stillframe/client-bulk";

export function ClientBulkActions({ clients, onClear, onSuccess }: { clients: BulkClient[]; onClear: () => void; onSuccess: (ids: string[]) => void }) {
  const [action, setAction] = useState<ClientBulkAction | null>(null);
  return <div className="mb-4 flex flex-wrap items-center gap-2 border-y border-border py-3">
    <span className="mr-auto text-sm font-medium tabular-nums">{clients.length} selected</span>
    {clients.length > CLIENT_BATCH_LIMIT && <span className="text-xs text-destructive">Choose up to {CLIENT_BATCH_LIMIT} clients per batch.</span>}
    <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="sm" disabled={!clients.length || clients.length > CLIENT_BATCH_LIMIT}><MoreHorizontal className="size-4" strokeWidth={1.7} />Update selected</Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">{CLIENT_ACTIONS.filter((value) => value !== "delete").map((value) => <DropdownMenuItem key={value} onSelect={() => setAction(value)}>{CLIENT_ACTION_LABELS[value]}…</DropdownMenuItem>)}</DropdownMenuContent>
    </DropdownMenu>
    <Button variant="outline" size="sm" disabled={!clients.length || clients.length > CLIENT_BATCH_LIMIT} className="text-destructive" onClick={() => setAction("delete")}><Trash2 className="size-4" strokeWidth={1.7} />Delete selected</Button>
    <Button variant="ghost" size="sm" onClick={onClear}>Clear selection</Button>
    {action && <BatchDialog key={action} action={action} clients={clients} onClose={() => setAction(null)} onSuccess={onSuccess} />}
  </div>;
}

function BatchDialog({ action, clients, onClose, onSuccess }: { action: ClientBulkAction; clients: BulkClient[]; onClose: () => void; onSuccess: (ids: string[]) => void }) {
  const perform = useServerFn(adminAction);
  const qc = useQueryClient();
  // Snapshot the reviewed selection; changing list filters cannot change this batch.
  const [targets] = useState(clients);
  const [reason, setReason] = useState("");
  const [plan, setPlan] = useState<"starter" | "simple" | "business" | "team">("business");
  const [until, setUntil] = useState(() => new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10));
  const [days, setDays] = useState(7);
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [result, setResult] = useState<Awaited<ReturnType<typeof runClientBatch>> | null>(null);
  const input = clientBulkInput.safeParse({ action, reason, plan, until, days, confirmation });

  async function run() {
    if (!input.success || busy || result) return;
    setBusy(true);
    try {
      const outcome = await runClientBatch(targets, async (client) => {
        const response = await perform({ data: { id: client.id, action, reason: input.data.reason, plan, until, days, confirmName: client.name } });
        if (!response.ok) throw new Error("Couldn't complete this action.");
      }, setDone);
      setResult(outcome);
      await qc.invalidateQueries({ queryKey: ["admin"] });
      if (outcome.failed.length) toast.error(`${outcome.succeeded.length} completed; ${outcome.failed.length} failed.`);
      else toast.success(`${CLIENT_ACTION_LABELS[action]}: ${outcome.succeeded.length} completed.`);
    } catch (error) { toast.error(error instanceof Error ? error.message : "Couldn't complete this batch."); }
    finally { setBusy(false); }
  }

  function close() { if (!busy) { if (result) onSuccess(result.succeeded); onClose(); } }
  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}><DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-[520px]" onEscapeKeyDown={(event) => { if (busy) event.preventDefault(); }} onInteractOutside={(event) => { if (busy) event.preventDefault(); }}>
    <DialogHeader><DialogTitle>{CLIENT_ACTION_LABELS[action]} · {targets.length}</DialogTitle></DialogHeader>
    {result ? <div className="space-y-3 text-sm"><p role="status">{result.succeeded.length} completed · {result.failed.length} failed</p>{result.failed.length > 0 && <ul className="space-y-2">{result.failed.map((failure) => <li key={failure.id}><strong>{failure.name}</strong><p className="break-words text-destructive">{failure.error}</p></li>)}</ul>}</div> : <div className="space-y-4 text-sm">
      {action === "delete" && <p className="text-destructive">This permanently removes these clients’ workspaces, ads, photos and files and attempts to cancel their subscriptions. It does not delete their sign-in accounts. This cannot be undone.</p>}
      {action === "suspend" && <p className="text-secondary-text">Members can still sign in, but cannot export while their client account is paused.</p>}
      {action === "reset_exports" && <p className="text-secondary-text">This resets the export usage counted in each client’s current billing period.</p>}
      <ul className="max-h-32 space-y-1 overflow-y-auto rounded-sm border border-border p-3">{targets.map((client) => <li key={client.id} className="break-words">{client.name}</li>)}</ul>
      {action === "comp_plan" && <div className="flex flex-wrap gap-3"><label className="min-w-0 flex-1">Free plan<Select value={plan} onValueChange={(value) => setPlan(value as typeof plan)} disabled={busy}><SelectTrigger className="mt-1" aria-label="Free plan"><SelectValue /></SelectTrigger><SelectContent>{["starter", "simple", "business", "team"].map((value) => <SelectItem key={value} value={value}>{value.charAt(0).toUpperCase() + value.slice(1)}</SelectItem>)}</SelectContent></Select></label><label className="min-w-0 flex-1">Free until<Input className="mt-1" type="date" aria-label="Free until" value={until} onChange={(event) => setUntil(event.target.value)} disabled={busy} /></label></div>}
      {action === "extend_trial" && <label className="block">Additional days<Input type="number" min={1} max={365} value={days} aria-label="Additional days" onChange={(event) => setDays(Number(event.target.value))} disabled={busy} /></label>}
      {action === "delete" && <label className="block">Type DELETE to confirm<Input aria-label="Deletion confirmation" value={confirmation} onChange={(event) => setConfirmation(event.target.value)} disabled={busy} className="mt-1" /></label>}
      <label className="block">Reason<Textarea className="mt-1" aria-label="Batch action reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={300} rows={2} disabled={busy} /></label>
    </div>}
    <DialogFooter>{result ? <Button onClick={close}>Done</Button> : <><Button variant="ghost" disabled={busy} onClick={close}>Cancel</Button><Button variant={action === "delete" ? "destructive" : "default"} disabled={!input.success || busy} onClick={() => void run()}>{busy ? `${done} / ${targets.length} completed…` : `${CLIENT_ACTION_LABELS[action]} (${targets.length})`}</Button></>}</DialogFooter>
  </DialogContent></Dialog>;
}