"use client";
// CPF no campo (Fatia 25C-2, D-25C-3): formata enquanto a pessoa digita (000.000.000-00) para ela conferir o que digitou.
// O valor mora só no estado da tela que usa este campo; nada de storage, URL, log nem aria-live. A tela esvazia o campo
// depois de enviar (Fatia 26).
import { forwardRef, type ComponentProps } from "react";
import { formatarCpf } from "@/api/validacao";
import { Campo } from "./Campo";

type Props = Omit<ComponentProps<typeof Campo>, "onChange" | "value" | "type"> & {
  valor: string;
  aoMudar: (formatado: string) => void;
};

export const CampoCpf = forwardRef<HTMLInputElement, Props>(function CampoCpf({ valor, aoMudar, ...resto }, ref) {
  return (
    <Campo
      ref={ref}
      inputMode="numeric"
      autoComplete="off"
      maxLength={14}
      placeholder="000.000.000-00"
      value={valor}
      onChange={(e) => aoMudar(formatarCpf(e.target.value))}
      {...resto}
    />
  );
});
