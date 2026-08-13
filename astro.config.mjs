// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  site: "https://emal-clinic.pages.dev",
  trailingSlash: "always",

  // Панель разработчика перекрывает нижний край макета — на этом сайте
  // там липкая кнопка записи, её нужно видеть.
  devToolbar: { enabled: false },

  vite: {
    plugins: [tailwindcss()],
  },
});
