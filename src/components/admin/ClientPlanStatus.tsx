import { Pill, planLabel, statusLabel, statusTone } from "./AdminShell";

type ClientAccess = {
  plan: string;
  comp: boolean;
  compUntil: string | null;
  status: string;
};

export const complimentaryDate = (date: string | null) => date
  ? new Date(date).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
  : "—";

export function ClientPlanLabel({ client }: { client: ClientAccess }) {
  const name = client.plan === "team" ? "Team" : client.plan === "starter" ? "Starter" : planLabel(client.plan);
  return <span>{name}{client.comp && ` · complimentary until ${complimentaryDate(client.compUntil)}`}</span>;
}

export function ClientStatusLabel({ client }: { client: ClientAccess }) {
  if (client.comp && client.status !== "suspended") {
    return <span className="text-[13px] text-secondary-text">Subscription: {statusLabel(client.status)}</span>;
  }
  return <Pill tone={statusTone(client.status)}>{statusLabel(client.status)}</Pill>;
}