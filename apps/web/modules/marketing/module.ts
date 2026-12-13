import { defineModule } from "@/modules/define";

export const marketingModule = defineModule({
  id: "marketing",
  name: "Landing",
  description: "Public entry point: product promise, saved identity and sample roles.",
  version: "1.0.0",
  status: "active",
  provides: ["marketing.landing"],
});
