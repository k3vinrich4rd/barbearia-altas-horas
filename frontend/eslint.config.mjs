import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  ...coreWebVitals,
  ...typescript,
  {
    ignores: [
      ".next/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
      "coverage/**",
      "public/**",
      "src/api/schema.d.ts",
      "next-env.d.ts",
    ],
  },
  {
    rules: {
      // O front não usa console fora dos testes: dado pessoal em log é proibido (R30).
      "no-console": "error",
      // Carregar dados e sincronizar com o navegador a partir de efeitos é o padrão deste front (hooks.ts).
      "react-hooks/set-state-in-effect": "off",
    },
  },
  {
    // Fronteiras entre as pastas, como o Modulith faz no backend: o build quebra se uma delas for furada.
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["**/*.test.{ts,tsx}", "src/testes/**"],
    rules: {
      "import/no-restricted-paths": [
        "error",
        {
          zones: [
            {
              target: ["./src/api", "./src/componentes", "./src/conteudo", "./src/telas", "./src/app/!(api)/**/*", "./src/app/*.tsx"],
              from: "./src/bff",
              message: "O BFF lê cookies e segredos e só roda no servidor: use src/api/cliente.ts.",
            },
            {
              target: ["./src/api", "./src/conteudo"],
              from: ["./src/componentes", "./src/telas", "./src/app"],
              message: "api e conteudo são a base: não conhecem a tela.",
            },
            {
              target: ["./src/bff", "./src/componentes", "./src/telas"],
              from: "./src/app",
              message: "Só o Next chama as páginas; o que é comum vai para componentes ou telas.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "scripts/**",
      "e2e/**",
      "**/*.test.ts",
      "**/*.test.tsx",
      "src/testes/**",
      "vitest.*.ts",
      "playwright.config.ts",
    ],
    rules: { "no-console": "off" },
  },
];

export default config;
