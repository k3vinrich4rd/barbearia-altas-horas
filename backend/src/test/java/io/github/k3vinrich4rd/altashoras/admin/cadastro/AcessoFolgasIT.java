package io.github.k3vinrich4rd.altashoras.admin.cadastro;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.OffsetDateTime;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;

/** A44: as cinco rotas da página Férias e folgas (C13) só abrem para o ADMIN: 401 sem token e 403 para quem só é BARBEIRO (H27, E8, D216). */
class AcessoFolgasIT extends FeriasBase {

    private ResultActions conflitosSemToken() throws Exception {
        return mvc.perform(MockMvcRequestBuilders.get(rotaDasFolgas(eduardo) + "/conflitos")
                .param("inicio", dez(5, 0, 0).toString()).param("fim", dez(6, 0, 0).toString()));
    }

    @Test
    @DisplayName("A44: GET, POST, PUT e DELETE /folgas e GET /folgas/conflitos dão 401 NAO_AUTENTICADO sem token e 403 ACESSO_NEGADO para só BARBEIRO; o ADMIN passa nas cinco")
    void soAdminNasRotasDeFolga() throws Exception {
        String rota = rotaDasFolgas(eduardo);
        String corpo = corpo(dez(5, 14, 0), dez(5, 16, 0), "FOLGA", null, null);
        String existente = idDe(criarFolga(corpo(dez(5, 10, 0), dez(5, 11, 0), "FOLGA", null, null))
                .andExpect(status().isCreated()));
        String rotaDaFolga = rota + "/" + existente;
        Conta soBarbeiro = conta("BARBEIRO");
        jdbc.update("UPDATE barbeiro SET usuario_id = ? WHERE id = ?", soBarbeiro.id(), eduardo);

        // Visitante sem token: 401 NAO_AUTENTICADO nas cinco, inclusive no PUT e na prévia de conflitos.
        enviar(HttpMethod.GET, rota, null, "").andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("NAO_AUTENTICADO"));
        postJson(rota, null, corpo).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("NAO_AUTENTICADO"));
        put(rotaDaFolga, null, corpo).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("NAO_AUTENTICADO"));
        delete(rotaDaFolga, null).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("NAO_AUTENTICADO"));
        conflitosSemToken().andExpect(status().isUnauthorized()).andExpect(jsonPath("$.code").value("NAO_AUTENTICADO"));

        // Conta só BARBEIRO (vinculada ao próprio Eduardo): 403 ACESSO_NEGADO nas cinco.
        get(rota, soBarbeiro).andExpect(status().isForbidden()).andExpect(jsonPath("$.code").value("ACESSO_NEGADO"));
        postJson(rota, soBarbeiro, corpo).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACESSO_NEGADO"));
        put(rotaDaFolga, soBarbeiro, corpo).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACESSO_NEGADO"));
        delete(rotaDaFolga, soBarbeiro).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACESSO_NEGADO"));
        conflitos(eduardo, soBarbeiro, dez(5, 0, 0), dez(6, 0, 0)).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACESSO_NEGADO"));

        // Nada mudou com as recusas: continua só a folga de antes, sem alteração.
        assertThat(folgasGravadas()).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT atualizado_em FROM folga WHERE id = ?::uuid", OffsetDateTime.class, existente))
                .isNull();

        // O ADMIN passa nas cinco rotas.
        get(rota, admin).andExpect(status().isOk());
        conflitos(eduardo, admin, dez(5, 0, 0), dez(6, 0, 0)).andExpect(status().isOk());
        criarFolga(corpo).andExpect(status().isCreated());
        alterarFolga(existente, corpo(dez(5, 10, 0), dez(5, 12, 0), "FOLGA", null, null)).andExpect(status().isOk());
        delete(rotaDaFolga, admin).andExpect(status().isNoContent());
    }
}
