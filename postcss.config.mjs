/** Tailwind runs as a PostCSS plugin; the hand-written stylesheets in
 *  src/client/styles are untouched by it. */
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
