"use client";
// Cadastros do painel (A49 a A51, V8; Fatia 25 fidelidade, E06, E07 e F03): serviços e preços em primeiro lugar, como no desenho.
// Barbeiros com jornada e folgas e as regras da agenda (sem tela própria no PDF) ficam abaixo, recolhidos. Só ADMIN.
import Link from "next/link";
import { CabecalhoDaTela } from "@/componentes/CabecalhoDaTela";
import { CadastroDeBarbeiros } from "./CadastroDeBarbeiros";
import { CadastroDeConfiguracao } from "./CadastroDeConfiguracao";
import { CadastroDeServicos } from "./CadastroDeServicos";

export function PainelCadastros() {
  return (
    <>
      <CabecalhoDaTela
        titulo={
          <>
            Serviços<span className="so-computador"> e preços</span>
          </>
        }
        contexto="Cadastros"
      />
      <p className="tela-apoio so-computador">O que aparece no site e na hora de marcar</p>
      <CadastroDeServicos
        extra={
          <>
            <p className="cadastro-links">
              <Link href="/painel/equipe">Equipe: acessos e convites</Link>
            </p>
            <details className="cadastro-mais">
              <summary>Barbeiros, jornada e folgas</summary>
              <CadastroDeBarbeiros />
            </details>
            <details className="cadastro-mais">
              <summary>Regras da agenda</summary>
              <CadastroDeConfiguracao />
            </details>
          </>
        }
      />
    </>
  );
}
