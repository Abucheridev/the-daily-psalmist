import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  accountId: "c6f1368fc0daf53ff4676a755df7d977",
  worker: defineWorker({
    name: "daily-psalmist-api",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-21",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      APP_URL: bindings.text("https://daily-psalmist-api.abucheriamateshe-c6f.workers.dev"),
      EMAIL_FROM: bindings.text("The Daily Psalmist <noreply@darasanicbc.co.ke>"),
      DB: bindings.d1({
        id: "62b6f303-64c0-4b4e-a960-12af670bf0f2",
      }),
      MEDIA: bindings.r2({ name: "daily-psalmist-media" }),
      AI: bindings.ai(),
      ASSETS: bindings.assets(),
    },
  }),
});
