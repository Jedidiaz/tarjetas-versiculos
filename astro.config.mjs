// @ts-check
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://tarjetasdeversiculos.com",
  // Mantiene /app.html (enlaces, landing y ?q= lo usan)
  build: { format: "file" },
});
