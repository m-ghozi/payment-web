import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // Host tambahan yang diizinkan Vite dev server (mis. domain Cloudflare Tunnel).
  // Pisahkan dengan koma di .env: ALLOWED_HOSTS=pay.domain-anda.com
  const allowedHosts = (env.ALLOWED_HOSTS || "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      allowedHosts,
      proxy: {
        "/api": {
          target: "http://127.0.0.1:4000",
          changeOrigin: false,
        },
      },
    },
    build: {
      outDir: "dist",
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) return;
            if (id.includes("react-router") || id.includes("/react/") || id.includes("/react-dom/")) {
              return "react";
            }
            if (id.includes("framer-motion")) return "motion";
            if (id.includes("recharts") || id.includes("/d3-")) return "charts";
            if (id.includes("lucide-react")) return "icons";
          },
        },
      },
    },
  };
});
