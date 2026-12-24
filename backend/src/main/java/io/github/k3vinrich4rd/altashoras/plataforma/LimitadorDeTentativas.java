package io.github.k3vinrich4rd.altashoras.plataforma;

import java.time.Duration;

/**
 * Porta do limite de tentativas (R26, ADR 0011). Hoje o adaptador guarda tudo em memória (uma instância só);
 * com mais de uma instância, troca-se por Redis ou tabela sem tocar em quem usa.
 */
public interface LimitadorDeTentativas {

    /**
     * Confere e conta num passo só, para pedidos simultâneos não passarem do limite. Devolve 0 quando a tentativa foi
     * contada; senão, os segundos que faltam para liberar (e nada é contado).
     */
    long tentar(String chave, int limite, Duration janela);

    /** Desfaz a tentativa mais recente da chave (ex.: a reserva não saiu, então não gasta a cota). */
    void devolver(String chave);

    /** Esquece as tentativas da chave (ex.: login certo). */
    void zerar(String chave);
}
