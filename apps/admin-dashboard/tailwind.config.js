import sharedConfig from '../../shared/tailwind.config.js';

/** @type {import('tailwindcss').Config} */
export default {
  presets: [sharedConfig],
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
    "../../shared/src/**/*.{js,ts,jsx,tsx}"
  ],
  theme: {
    extend: {
      // Custom extensions for Admin if needed
    },
  },
  plugins: [],
};
