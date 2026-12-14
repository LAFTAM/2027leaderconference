import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      boxShadow: {
        'google': '0 1px 6px rgba(32,33,36,0.28)',
        'google-sm': '0 1px 3px rgba(32,33,36,0.12)',
      },
    },
  },
  plugins: [],
};
export default config;
