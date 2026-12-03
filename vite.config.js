import { defineConfig } from "vite";
import { apiPlugin } from "./scripts/local-api.mjs";

export default defineConfig({
  plugins: [apiPlugin()],
  server: { host: "127.0.0.1" },
  build: { outDir: "dist/client" },
});
