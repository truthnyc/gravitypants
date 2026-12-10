import { META_FIELDS } from "./publish";
// Server-only Meta Ads import + insights sync, driven by the meta_jobs queue.
import { META_API_VERSION } from "./meta";
import { appSecretProof, decryptMetaToken, metaEnv, MetaStepError, providerError, type MetaProviderError } from "./meta.server";
import { actionValue, businessUsagePercent, dayInZone, MAX_META_JOB_ATTEMPTS, retryDelayMinutes, USAGE_LIMIT_PERCENT, type MetaAction } from "./reporting";

/* eslint-disable @typescript-eslint/no-explicit-any */
const GRAPH = `https://graph.facebook.com/${META_API_VERSION}`;
type Db = any;
export class MetaThrottled extends Error {}
/** A Graph error with Meta's own explanation kept for display (never tokens). */
export class MetaApiError extends MetaStepError {
  constructor(step: string, readonly provider: MetaProviderError, readonly httpStatus: number) {
    super(step, provider.message ?? `Meta request failed (${httpStatus})`);
  }
}

export type Ctx = { token: string; secret: string };

export async function call<T>(ctx: Ctx, pathOrUrl: string, step: string, init?: { method?: "GET" | "POST"; params?: Record<string, string> }): Promise<T> {
  const url = new URL(pathOrUrl.startsWith("http") ? pathOrUrl : `${GRAPH}${pathOrUrl}`);
  const params = { ...(init?.params ?? {}), access_token: ctx.token, appsecret_proof: await appSecretProof(ctx.token, ctx.secret) };
  const method = init?.method ?? "GET";
  let res: Response;
  try {
    if (method === "GET") {
      for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
      res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    } else {
      res = await fetch(url, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params).toString(), signal: AbortSignal.timeout(20000) });
    }
  } catch {
    throw new MetaStepError(step, "Meta could not be reached");
  }
  const usage = businessUsagePercent(res.headers.get("x-business-use-case-usage"));
  if (!res.ok) {
    const provider = providerError(await res.text());
    console.error(`Meta ${step} failed`, JSON.stringify({ httpStatus: res.status, error: provider }));
    throw new MetaApiError(step, provider, res.status);
  }
  const body = (await res.json()) as T;
  if (usage > USAGE_LIMIT_PERCENT) throw new MetaThrottled(`Meta usage at ${usage}%`);
  return body;
}

async function pages<T>(ctx: Ctx, path: string, step: string, params: Record<string, string>) {
  const out: T[] = [];
  let next: string | null = null;
  let first = true;
  for (let i = 0; i < 50 && (first || next); i += 1) {
    const j: { data?: T[]; paging?: { next?: string } } = first ? await call(ctx, path, step, { params }) : await call(ctx, next!, step);
    first = false;
    out.push(...(j.data ?? []));
    next = j.paging?.next ?? null;
  }
  return out;
}

export async function context(db: Db, workspaceId: string) {
  const { requireTeamChannelPlan } = await import("@/lib/stillframe/channel-access.server");
  await requireTeamChannelPlan(db, workspaceId);
  const env = metaEnv();
  if (!env) throw new Error("Meta is not configured");
  const { data: c } = await db.from("meta_connections").select("token_enc, ad_account_id, pixel_id, ad_account_timezone").eq("workspace_id", workspaceId).maybeSingle();
  if (!c?.ad_account_id) return null;
  return { ctx: { token: await decryptMetaToken(c.token_enc, env.tokenKey), secret: env.secret }, account: c.ad_account_id as string, timezone: c.ad_account_timezone as string | null };
}

const cents = (v: unknown) => (v == null || v === "" ? null : Number(v));

export async function runImport(db: Db, workspaceId: string) {
  const c = await context(db, workspaceId);
  if (!c) return;
  const acct = await call<{ currency?: string; timezone_name?: string }>(c.ctx, `/${c.account}`, "account", { params: { fields: "currency,timezone_name" } });
  await db.from("meta_connections").update({ ad_account_currency: acct.currency ?? null, ad_account_timezone: acct.timezone_name ?? null }).eq("workspace_id", workspaceId);
  const now = new Date().toISOString();
  for (const [level, edge, parent] of [["campaign", "campaigns", null], ["adset", "adsets", "campaign_id"], ["ad", "ads", "adset_id"]] as const) {
    const rows = await pages<Record<string, any>>(c.ctx, `/${c.account}/${edge}`, `import_${edge}`, { fields: META_FIELDS[level], limit: "200" });
    const upserts = rows.map((r) => ({
      workspace_id: workspaceId, level, meta_id: String(r["id"]), parent_meta_id: parent ? (r[parent] ?? null) : null,
      name: r["name"] ?? null, status: r["status"] ?? null, effective_status: r["effective_status"] ?? null,
      daily_budget_cents: cents(r["daily_budget"]), end_time: (level === "campaign" ? r["stop_time"] : r["end_time"]) ?? null, raw: r, synced_at: now,
    }));
    for (let i = 0; i < upserts.length; i += 500) {
      const { error } = await db.from("meta_objects").upsert(upserts.slice(i, i + 500), { onConflict: "workspace_id,level,meta_id" });
      if (error) throw new Error(`Saving Meta ${edge} failed: ${error.message}`);
    }
    // Meta's lists omit deleted/archived objects, so anything not seen in this import was removed in Ads Manager.
    const seen = new Set(upserts.map((u) => u.meta_id));
    const { data: known } = await db.from("meta_objects").select("meta_id").eq("workspace_id", workspaceId).eq("level", level).lt("synced_at", now).not("effective_status", "in", '("DELETED","ARCHIVED")');
    const gone = (known ?? []).map((k: { meta_id: string }) => k.meta_id).filter((id: string) => !seen.has(id));
    for (let i = 0; i < gone.length; i += 200) {
      const { error } = await db.from("meta_objects").update({ status: "DELETED", effective_status: "DELETED", synced_at: now }).eq("workspace_id", workspaceId).eq("level", level).in("meta_id", gone.slice(i, i + 200));
      if (error) throw new Error(`Marking removed Meta ${edge} failed: ${error.message}`);
    }
  }
}

export type SyncPayload = { since?: string; until?: string; days?: number; report_run_id?: string; started_at?: string };

/** One step of the async insights report. Returns the payload to requeue with, or null when finished. */
export async function runInsightsStep(db: Db, workspaceId: string, payload: SyncPayload): Promise<{ requeue: SyncPayload; afterSeconds: number } | null> {
  const c = await context(db, workspaceId);
  if (!c) return null;
  const since = payload.since ?? dayInZone(c.timezone, payload.days ?? 28);
  const until = payload.until ?? dayInZone(c.timezone, 0);
  if (!payload.report_run_id) {
    const r = await call<{ report_run_id?: string }>(c.ctx, `/${c.account}/insights`, "insights_start", {
      method: "POST",
      params: { level: "ad", time_increment: "1", time_range: JSON.stringify({ since, until }), fields: "campaign_id,adset_id,ad_id,spend,impressions,reach,clicks,actions,action_values,account_currency" },
    });
    if (!r.report_run_id) throw new Error("Meta returned no report id");
    return { requeue: { since, until, report_run_id: r.report_run_id, started_at: new Date().toISOString() }, afterSeconds: 10 };
  }
  const st = await call<{ async_status?: string; async_percent_completion?: number }>(c.ctx, `/${payload.report_run_id}`, "insights_status", { params: { fields: "async_status,async_percent_completion" } });
  if (st.async_status === "Job Failed" || st.async_status === "Job Skipped") throw new Error(`Meta report ${st.async_status}`);
  if (st.async_status !== "Job Completed") {
    // Give up on a report after 10 minutes and start a fresh one.
    if (Date.now() - Date.parse(payload.started_at ?? "") > 10 * 60_000) return { requeue: { since, until }, afterSeconds: 10 };
    return { requeue: payload, afterSeconds: 10 };
  }
  const rows = await pages<Record<string, any>>(c.ctx, `/${payload.report_run_id}/insights`, "insights_read", { limit: "500" });
  const now = new Date().toISOString();
  const upserts = rows.filter((r) => r["ad_id"] && r["date_start"]).map((r) => ({
    workspace_id: workspaceId, ad_account_id: c.account, campaign_id: r["campaign_id"] ?? null, adset_id: r["adset_id"] ?? null, ad_id: String(r["ad_id"]),
    date: r["date_start"], spend: Number(r["spend"] ?? 0), impressions: Number(r["impressions"] ?? 0), reach: Number(r["reach"] ?? 0), clicks: Number(r["clicks"] ?? 0),
    landing_page_views: actionValue(r["actions"] as MetaAction[], "landing_page_view"),
    purchases: actionValue(r["actions"] as MetaAction[], "purchase"), purchase_value: actionValue(r["action_values"] as MetaAction[], "purchase"),
    currency: r["account_currency"] ?? null, synced_at: now,
  }));
  for (let i = 0; i < upserts.length; i += 500) {
    const { error } = await db.from("meta_insights_daily").upsert(upserts.slice(i, i + 500), { onConflict: "workspace_id,ad_id,date" });
    if (error) throw new Error(`Saving Meta insights failed: ${error.message}`);
  }
  await db.from("meta_connections").update({ last_synced_at: now }).eq("workspace_id", workspaceId);
  return null;
}

/** Adds a job unless the same kind is already waiting for this workspace. */
export async function enqueueMetaJob(db: Db, workspaceId: string, jobType: "import" | "insights_sync", payload: SyncPayload = {}) {
  const { data: open } = await db.from("meta_jobs").select("id").eq("workspace_id", workspaceId).eq("job_type", jobType).in("status", ["queued", "running"]).limit(1);
  if (open?.length) {
    if (jobType === "insights_sync") await db.from("meta_jobs").update({ payload }).eq("id", open[0].id).eq("status", "queued");
    return;
  }
  await db.from("meta_jobs").insert({ workspace_id: workspaceId, job_type: jobType, payload });
}

/** Import + insights for a workspace: 90-day backfill the first time, otherwise the last `days`. */
export async function enqueueMetaSync(db: Db, workspaceId: string, days = 28) {
  const { count } = await db.from("meta_insights_daily").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId);
  await enqueueMetaJob(db, workspaceId, "import");
  await enqueueMetaJob(db, workspaceId, "insights_sync", { days: count ? days : 90 });
}

export async function runMetaWorker(db: Db, limit = 3) {
  const { data: jobs } = await db.rpc("claim_meta_jobs", { _limit: limit });
  const results: Array<{ id: string; outcome: string }> = [];
  for (const job of (jobs ?? []) as Array<{ id: string; workspace_id: string; job_type: string; payload: SyncPayload; attempts: number }>) {
    const finish = (patch: Record<string, unknown>) => db.from("meta_jobs").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", job.id);
    try {
      if (job.job_type === "import") {
        await runImport(db, job.workspace_id);
        await finish({ status: "done", last_error: null });
      } else if (job.job_type === "insights_sync") {
        const next = await runInsightsStep(db, job.workspace_id, job.payload ?? {});
        // Polling a running report is not a failed attempt.
        if (next) await finish({ status: "queued", payload: next.requeue, attempts: job.attempts - 1, run_after: new Date(Date.now() + next.afterSeconds * 1000).toISOString() });
        else await finish({ status: "done", last_error: null });
      } else {
        const { runPublishStep } = await import("./publish.server");
        const next = await runPublishStep(db, job.workspace_id, job.payload as never);
        if (next.status === "queued") await finish({ status: "queued", payload: next.payload, attempts: 0, run_after: new Date(Date.now() + (next.afterSeconds ?? 0) * 1000).toISOString(), last_error: null });
        else await finish({ status: next.status, payload: next.payload, last_error: next.error ?? null });
      }
      results.push({ id: job.id, outcome: "ok" });
    } catch (error) {
      const msg = error instanceof Error ? error.message.slice(0, 500) : "Unknown error";
      if (error instanceof MetaThrottled) {
        await finish({ status: "queued", attempts: job.attempts - 1, last_error: msg, run_after: new Date(Date.now() + 3600_000).toISOString() });
      } else if (job.attempts >= MAX_META_JOB_ATTEMPTS) {
        await finish({ status: "failed", last_error: msg });
      } else {
        await finish({ status: "queued", last_error: msg, run_after: new Date(Date.now() + retryDelayMinutes(job.attempts) * 60_000).toISOString() });
      }
      if (error instanceof MetaApiError && error.provider.code === 190) await db.from("meta_connections").update({ status: "needs_reconnect" }).eq("workspace_id", job.workspace_id);
      console.error("Meta job failed", JSON.stringify({ job: job.id, type: job.job_type, attempts: job.attempts, error: msg }));
      results.push({ id: job.id, outcome: "error" });
    }
  }
  return results;
}
