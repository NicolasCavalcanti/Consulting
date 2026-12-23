import localFont from "next/font/local";

export const lato = localFont({
  variable: "--font-lato",
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  src: [
    { path: "../assets/fonts/lato-latin-400-normal.woff2", weight: "400" },
    { path: "../assets/fonts/lato-latin-700-normal.woff2", weight: "700" },
    { path: "../assets/fonts/lato-latin-900-normal.woff2", weight: "900" },
  ],
});
