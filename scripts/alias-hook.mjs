/** Teaches Node's test runner the `@/*` -> `src/*` alias that tsconfig and the
 *  bundler already use, so source files can import through the alias
 *  everywhere instead of counting `../` levels to reach a sibling tree. */
import { registerHooks } from "node:module";

const SRC = new URL("../src/", import.meta.url);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(new URL(specifier.slice(2), SRC).href, context);
    }
    return nextResolve(specifier, context);
  },
});
