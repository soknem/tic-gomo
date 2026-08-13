import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#111111",
        paper: "#fbfbfa",
        gridblue: "#bfe1f5",
        markx: "#1a1a1a",
        marko: "#c73a2e",
        tagyellow: "#f4d34a"
      },
      fontFamily: {
        hand: ["'Patrick Hand'", "cursive"],
        body: ["'Nunito'", "sans-serif"]
      }
    }
  },
  plugins: []
};
export default config;
