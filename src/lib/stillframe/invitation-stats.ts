export type InvitationStatsRow = {
  id: string; brand: string; sent_at: string | null; sent_to: string | null;
  opened_at: string | null; open_count: number | null; clicked_at: string | null;
  click_count: number | null;
};

export function summarizeInvitations(rows: InvitationStatsRow[]) {
  const sent = rows.filter((row) => row.sent_at !== null);
  const opened = sent.filter((row) => !!row.opened_at || (row.open_count ?? 0) > 0).length;
  const clicked = sent.filter((row) => !!row.clicked_at || (row.click_count ?? 0) > 0).length;
  return { sent: sent.length, opened, clicked,
    opens: sent.reduce((sum, row) => sum + Math.max(0, row.open_count ?? 0), 0),
    clicks: sent.reduce((sum, row) => sum + Math.max(0, row.click_count ?? 0), 0),
    openRate: sent.length ? opened / sent.length : 0,
    clickRate: sent.length ? clicked / sent.length : 0,
  };
}