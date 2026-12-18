"use client";
// Cadastros do painel (A49 a A51, V8): serviços, barbeiros com jornada e folgas, e as regras da agenda. Só ADMIN.
import Link from "next/link";
import { CadastroDeBarbeiros } from "./CadastroDeBarbeiros";
import { CadastroDeConfiguracao } from "./CadastroDeConfiguracao";
import { CadastroDeServicos } from "./CadastroDeServicos";

export function PainelCadastros() {
  return (
    <>
      <h1>Cadastros</h1>
      <p>
        <Link href="/painel/equipe">Equipe: acessos e convites</Link>
      </p>
      <CadastroDeServicos />
      <CadastroDeBarbeiros />
      <CadastroDeConfiguracao />
    </>
  );
}
