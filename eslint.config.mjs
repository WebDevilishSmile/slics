import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

const eslintConfig = [
  // `eslint .` walks everything, unlike the old `next lint`: skip what's
  // built and the agents' skills and worktrees.
  { ignores: [".next/**", "out/**", "build/**", ".claude/**", ".vercel/**"] },
  // ESLint 9's flat config only lints .js/.mjs/.cjs unless a config names
  // other extensions. Most of this app is .jsx, which `next lint` used to
  // skip with "File ignored because no matching configuration was supplied".
  { files: ["**/*.{js,jsx,mjs}"] },
  ...nextCoreWebVitals,
  // New with Next 16's config (eslint-plugin-react-hooks 7), and written for
  // the React Compiler, which this app doesn't use. Warnings, so the effects
  // written before them don't fail lint; new code should still heed them.
  {
    files: ["**/*.{js,jsx,mjs}"],
    rules: {
      "react-hooks/immutability": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/use-memo": "warn",
    },
  },
  // Links go through components/utility/NextLink.jsx, which turns prefetching
  // off: on this app every prefetch is a function call.
  {
    files: ["**/*.{js,jsx,mjs}"],
    ignores: ["components/utility/NextLink.jsx"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            {
              name: "next/link",
              message: "Import Link from '@/components/utility/NextLink' (prefetching off).",
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
