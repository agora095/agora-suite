import { defineModule } from "@/modules/define";

export const authModule = defineModule({
  id: "auth",
  name: "Identity",
  description: "Sign-in, access codes, onboarding and saved local identities.",
  version: "1.0.0",
  status: "active",
  provides: ["auth.session", "auth.onboarding"],
  requires: ["storage"],
});
