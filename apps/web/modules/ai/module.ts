import { defineModule } from "@/modules/define";

export const aiModule = defineModule({
  id: "ai",
  name: "AI companion",
  description:
    "Shared AI gateway: OpenRouter/DeepSeek when configured, offline knowledge base otherwise.",
  version: "1.0.0",
  status: "active",
  provides: ["ai.tutor", "ai.knowledge", "ai.chat"],
  requires: ["ai"],
});
