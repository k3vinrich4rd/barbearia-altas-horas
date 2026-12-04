import { describe, expect, test } from "vitest";
import { mascararWhatsapp, whatsappComFormatoValido } from "./formato-painel";

describe("máscara e validação do WhatsApp (contrato 1.14.0: de 10 a 13 dígitos)", () => {
  test("a máscara não corta antes dos 13 dígitos e mantém o DDI", () => {
    expect(mascararWhatsapp("")).toBe("");
    expect(mascararWhatsapp("1")).toBe("(1");
    expect(mascararWhatsapp("119")).toBe("(11) 9");
    expect(mascararWhatsapp("1130001234")).toBe("(11) 3000-1234");
    expect(mascararWhatsapp("11912345678")).toBe("(11) 91234-5678");
    expect(mascararWhatsapp("551130001234")).toBe("+55 (11) 3000-1234");
    expect(mascararWhatsapp("5511912345678")).toBe("+55 (11) 91234-5678");
    expect(mascararWhatsapp("55119123456789999")).toBe("+55 (11) 91234-5678");
    expect(mascararWhatsapp("+55 (11) 91234-5678")).toBe("+55 (11) 91234-5678");
  });

  test("a validação confere de 10 a 13 dígitos, com ou sem máscara", () => {
    for (const bom of ["1130001234", "(11) 91234-5678", "+55 (11) 3000-1234", "5511912345678"]) {
      expect(whatsappComFormatoValido(bom), bom).toBe(true);
    }
    for (const ruim of ["", "123456789", "55119123456789", "abc"]) {
      expect(whatsappComFormatoValido(ruim), ruim).toBe(false);
    }
  });
});
