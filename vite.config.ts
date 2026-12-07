import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import { ViteMinifyPlugin } from "vite-plugin-minify";

export default defineConfig({
    plugins: [viteSingleFile(), ViteMinifyPlugin()],
    base: "./",
    build: {
        outDir: "build",
        minify: "terser",
        cssMinify: "esbuild",
    },
});
