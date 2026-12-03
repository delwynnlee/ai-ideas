import { build } from "esbuild";
import { cp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
  woff: "font/woff",
  webp: "image/webp",
  txt: "text/plain; charset=utf-8",
};
const entries = {};
async function collect(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await collect(p);
      continue;
    }
    const ext = path.extname(p).slice(1),
      binary = ["webp", "woff"].includes(ext);
    entries["/" + path.relative("dist/client", p).split(path.sep).join("/")] = {
      type: types[ext] || "application/octet-stream",
      binary,
      data: (await readFile(p)).toString(binary ? "base64" : "utf8"),
    };
  }
}
await collect("dist/client");
await mkdir("dist/server", { recursive: true });
await build({
  entryPoints: ["src/server/worker.js"],
  bundle: true,
  target: "es2022",
  format: "esm",
  outfile: "dist/server/index.js",
  plugins: [
    {
      name: "embed-assets",
      setup(builder) {
        builder.onResolve({ filter: /^sparkfile:assets$/ }, () => ({
          path: "assets",
          namespace: "sparkfile",
        }));
        builder.onLoad({ filter: /.*/, namespace: "sparkfile" }, () => ({
          contents: "export default " + JSON.stringify(entries),
          loader: "js",
        }));
      },
    },
  ],
});
await mkdir("dist/.openai", { recursive: true });
await cp(".openai/hosting.json", "dist/.openai/hosting.json");
await cp("drizzle", "dist/.openai/drizzle", { recursive: true });
await rm("dist/client", { recursive: true });
console.log(
  "Built Sparkfile Worker with " +
    Object.keys(entries).length +
    " assets and D1 migrations.",
);
