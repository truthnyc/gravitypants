import { daily, defineSchedule, registerWorkflows } from "@lovable.dev/workflows-sdk";
import { cleanupOldExports } from "./cleanup-old-exports";

const cleanupSchedule = defineSchedule({
  id: "cleanup-old-exports-daily",
  workflow: cleanupOldExports,
  cadence: daily({ at: [3] }),
  timeZone: "UTC",
  input: {},
  overlapPolicy: "skip",
});

export default registerWorkflows({ workflows: [cleanupOldExports], triggers: [cleanupSchedule] });
