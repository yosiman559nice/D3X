/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        'pixel': ['monospace'],
      },
      colors: {
        'pixel-black': '#000000',
        'pixel-white': '#FFFFFF',
        'pixel-gray': '#808080',
      },
      boxShadow: {
        'pixel': '4px 4px 0px 0px #000000',
        'pixel-inset': 'inset 4px 4px 0px 0px #000000',
      },
    },
  },
  plugins: [],
};

