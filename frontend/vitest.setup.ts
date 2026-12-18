import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { limparCobrancasDaAba } from "./src/api/cobranca-da-aba";

afterEach(() => {
  if (typeof document !== "undefined") cleanup();
  if (typeof sessionStorage !== "undefined") sessionStorage.clear();
  limparCobrancasDaAba();
});
