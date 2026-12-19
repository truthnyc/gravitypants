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
