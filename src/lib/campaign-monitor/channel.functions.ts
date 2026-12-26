import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { workspaceInput, draftInput, draftApprovalInput } from "./draft";

export const getCampaignMonitorStatus = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => workspaceInput.parse(d)).handler(async ({ data, context }) => {
    const { channelStatus } = await import("./channel.server");
    return channelStatus(context.supabase, data.workspaceId);
  });
export const connectCampaignMonitor = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => workspaceInput.extend({ apiKey: z.string().trim().min(1).max(4000).regex(/^[\x21-\x7E]+$/, "Paste a valid API key without spaces or line breaks.") }).parse(d))
  .handler(async ({ data, context }) => {
    const { connectChannel } = await import("./channel.server");
    try { return await connectChannel(context.supabase, context.userId, data.workspaceId, data.apiKey); }
    catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : "Campaign Monitor couldn't connect. Try again." }; }
  });
export const disconnectCampaignMonitor = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => workspaceInput.parse(d)).handler(async ({ data, context }) => {
    const { disconnectChannel } = await import("./channel.server");
    return disconnectChannel(context.supabase, data.workspaceId);
  });
export const getCampaignMonitorClients = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => workspaceInput.parse(d)).handler(async ({ data, context }) => {
    const { clientOptions } = await import("./channel.server");
    return clientOptions(context.supabase, data.workspaceId);
  });
export const getCampaignMonitorLists = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => workspaceInput.extend({ clientId: z.string().regex(/^[a-f0-9]{32}$/i) }).parse(d)).handler(async ({ data, context }) => {
    const { listOptions } = await import("./channel.server");
    return listOptions(context.supabase, data.workspaceId, data.clientId);
  });
export const reviewCampaignMonitorDraft = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => draftInput.parse(d)).handler(async ({ data, context }) => {
    const { reviewDraft } = await import("./channel.server");
    return reviewDraft(context.supabase, context.userId, data);
  });
export const createCampaignMonitorDraft = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => draftApprovalInput.parse(d))
  .handler(async ({ data, context }) => {
    const { approveDraft } = await import("./channel.server");
    return approveDraft(context.supabase, context.userId, data.workspaceId, data.draftId, getRequest().url);
  });
export const getCampaignMonitorDrafts = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d) => workspaceInput.extend({ projectId: z.string().uuid() }).parse(d)).handler(async ({ data, context }) => {
    const { draftHistory } = await import("./channel.server");
    return draftHistory(context.supabase, data.workspaceId, data.projectId);
  });