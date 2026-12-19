/* eslint-disable @typescript-eslint/no-explicit-any */
/** A workspace that had a Team trial now pays for Team: record it once and end the trial's free access. */
export async function markTrialConverted(db: any, ws: string) {
  const { data: b } = await db.from("workspace_billing")
    .select("team_trial_started_at, team_trial_ends_at, team_trial_converted_at, comp_plan, comp_until").eq("workspace_id", ws).maybeSingle();
  if (!b?.team_trial_started_at || b.team_trial_converted_at) return;
  const isTrialComp = b.comp_plan === "team" && b.comp_until && b.team_trial_ends_at && Date.parse(b.comp_until) === Date.parse(b.team_trial_ends_at);
  await db.from("workspace_billing")
    .update({ team_trial_converted_at: new Date().toISOString(), ...(isTrialComp ? { comp_plan: null, comp_until: null } : {}) })
    .eq("workspace_id", ws);
}

/** A Business customer moved to Team or Starter: remember which option they took (first move only). */
export async function recordBusinessChoice(db: any, ws: string, toPlan: string, knownFromBusiness = false) {
  const { businessChoice } = await import("./business-offer");
  const { tierOf } = await import("./plans-config");
  const { data: b } = await db.from("workspace_billing").select("plan, business_offer_choice").eq("workspace_id", ws).maybeSingle();
  if (!b || b.business_offer_choice) return;
  const to = tierOf(toPlan);
  const choice = knownFromBusiness ? (to === "team" || to === "starter" ? to : null) : businessChoice(b.plan, toPlan);
  if (!choice) return;
  await db.from("workspace_billing").update({ business_offer_choice: choice, business_offer_chosen_at: new Date().toISOString() }).eq("workspace_id", ws);
}
