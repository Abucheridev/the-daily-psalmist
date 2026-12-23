import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

export default defineConfig({
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
    }),
  ],
  // Keep Cloudflare's runtime binding module external in the RSC bundle.
  // Workers resolves this built-in module at runtime.
  build: {
    rolldownOptions: {
      external: ["cloudflare:workers"],
    },
  },
});
