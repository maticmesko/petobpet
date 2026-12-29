import { defineSchedule, every, registerWorkflows } from "@lovable.dev/workflows-sdk";
import { top5Obvestila } from "./top5-obvestila";

const obvestilaSchedule = defineSchedule({
  id: "top5-obvestila-15min",
  workflow: top5Obvestila,
  cadence: every({ minutes: 15 }),
  timeZone: "Europe/Ljubljana",
  input: {},
  overlapPolicy: "skip",
});

export default registerWorkflows({ workflows: [top5Obvestila], triggers: [obvestilaSchedule] });
