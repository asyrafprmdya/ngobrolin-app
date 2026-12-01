import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        sidebar: "#111214",
        canvas: "#1A1A1E",
        surface: "#2B2B30",
        "ink-primary": "#F2F3F5",
        "ink-secondary": "#A5A7AD",
        accent: "#4F5BD5",
        "status-online": "#23A55A",
        "status-idle": "#F0B232",
        "status-dnd": "#F23F43",
        "status-offline": "#80848E",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
      },
      borderRadius: {
        ui: "8px",
      },
    },
  },
  plugins: [],
};

export default config;