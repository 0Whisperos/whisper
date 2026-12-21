import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: {dedupe: ["react", "react-dom"]},
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "offline",
    emptyOutDir: true,
    lib: {
      entry: "src/main.tsx",
      formats: ["iife"],
      name: "WhisperLab",
      fileName: () => "whisper.js",
      cssFileName: "whisper"
    }
  }
});
