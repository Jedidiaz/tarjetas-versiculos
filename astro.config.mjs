// @ts-check
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://tarjetasdeversiculos.com",
  // Genera crear.html; nginx lo sirve como /crear (URLs sin barra final)
  build: { format: "file" },
  trailingSlash: "never",
});
