import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { 950: "#0B2E22", 900: "#0F3D2E", 800: "#145240", 700: "#1B6B52", 100: "#DDEBE5", 50: "#EFF5F2" },
        ink: { 900: "#1B1F1D", 600: "#4B5450", 400: "#8A928E", 200: "#DADFDC", 100: "#ECEFED", 50: "#F6F7F6" },
      },
      fontFamily: { sans: ["var(--font-figtree)", "system-ui", "sans-serif"] },
    },
  },
  plugins: [],
};
export default config;
