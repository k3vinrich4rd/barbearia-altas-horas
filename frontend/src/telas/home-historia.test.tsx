// Seções interativas da home que contam a trajetória da barbearia (Main.dc.html): linha do tempo, "Ouvir a trajetória",
// prêmios e dúvidas (a galeria tem o galeria.test.tsx). Tudo por teclado e com as mudanças anunciadas (aria-live), como pede o design system.
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, test, vi } from "vitest";
import { TEMPO_LIMITE_DO_AUDIO_MS, Trajetoria } from "@/componentes/SecoesDaHome";
import { HISTORIA, MARCOS } from "@/conteudo/historia";
import { renderizar } from "@/testes/render";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("home: trajetória, linha do tempo e dúvidas", () => {
  test('A22: "Quem somos" tem o texto v3 idêntico, o player logo abaixo do título e a âncora antiga #trajetoria dentro', () => {
    const { container } = renderizar(<Trajetoria />);
    const secao = container.querySelector("#quem-somos")!;
    expect(secao).not.toBeNull();
    const titulo = within(secao as HTMLElement).getByRole("heading", { level: 2 });
    expect(secao.getAttribute("aria-labelledby")).toBe(titulo.id);
    expect(titulo).toHaveTextContent("Quase três décadas na mesma cadeira");
    expect(within(secao as HTMLElement).getByText("01 · Quem somos")).toBeInTheDocument();
    // o player vem logo depois do título: nada entre os dois
    expect(titulo.nextElementSibling?.querySelector("button")).toHaveTextContent(/Ouvir a trajetória/);
    // texto v3 idêntico, parágrafo por parágrafo, na ordem
    const paragrafos = [...secao.querySelectorAll("p")].map((p) => p.textContent);
    let depois = -1;
    for (const paragrafo of HISTORIA) {
      const i = paragrafos.indexOf(paragrafo);
      expect(i, paragrafo.slice(0, 40)).toBeGreaterThan(depois);
      depois = i;
    }
    expect(secao.contains(container.querySelector("#trajetoria"))).toBe(true);
    expect(container.querySelector("#historia")).toBeNull();
    expect(container.querySelector("#premios")).toBeNull();
    expect(within(secao as HTMLElement).getByRole("heading", { name: "Linha do tempo" })).toBeInTheDocument();
  });

  test("TF-2: o marco 2017 mostra as fotos dos dois prêmios e a da prateleira de troféus, só com texto alternativo (sem legenda)", async () => {
    const { user } = renderizar(<Trajetoria />);
    expect(screen.queryByRole("img", { name: /Prêmio/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: /^2017/ }));
    expect(screen.getAllByRole("img", { name: /Prêmio|prêmio|troféu|Troféu|certificado/ }).length).toBe(3);
    expect(document.querySelectorAll("figcaption")).toHaveLength(0);
  });

  test("a linha do tempo abre em 1997, troca de ano por clique ou teclado e anuncia o detalhe", async () => {
    const { user } = renderizar(<Trajetoria />);

    const grupo = screen.getByRole("group", { name: "Escolha um ano da linha do tempo" });
    const anos = within(grupo).getAllByRole("button");
    expect(anos.map((b) => b.textContent)).toEqual(MARCOS.map((m) => `${m.ano}${m.titulo}`));
    expect(within(grupo).getByRole("button", { pressed: true })).toHaveTextContent("1997");

    const detalhe = document.getElementById("marco-detalhe")!;
    expect(detalhe).toHaveAttribute("aria-live", "polite");
    expect(detalhe).toHaveTextContent("1997 · Abre a Altas Horas.");

    await user.click(within(grupo).getByRole("button", { name: /2017/ }));
    expect(within(grupo).getByRole("button", { pressed: true })).toHaveTextContent("2017");
    expect(detalhe).toHaveTextContent(`2017 · ${MARCOS[2].titulo}.`);

    within(grupo).getByRole("button", { name: /1994/ }).focus();
    await user.keyboard("{Enter}");
    expect(detalhe).toHaveTextContent(`1994 · ${MARCOS[0].titulo}.`);
  });

  test("o player fica logo abaixo do título da Trajetória, antes do texto", () => {
    const { container } = renderizar(<Trajetoria />);
    const titulo = screen.getByRole("heading", { level: 2, name: "Quase três décadas na mesma cadeira" });
    const player = container.querySelector(".player-trajetoria");
    expect(player).not.toBeNull();
    expect(titulo.nextElementSibling).toBe(player);
  });

  test("VZ-1 e VZ-2: o áudio tem preload none, o botão toca o arquivo do site e vira Pausar", async () => {
    const play = vi.fn().mockResolvedValue(undefined);
    const pause = vi.fn();
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause);
    const { user, container } = renderizar(<Trajetoria />);
    expect(container.querySelector("audio")).toBeNull();
    expect(screen.queryByRole("button", { name: "Ler com a voz do aparelho" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    const audio = container.querySelector("audio")!;
    expect(audio).toHaveAttribute("preload", "none");
    expect(audio).toHaveAttribute("controls");
    expect(play).toHaveBeenCalledTimes(1);
    expect(audio.querySelector('source[type="audio/ogg; codecs=opus"]')).toHaveAttribute(
      "src",
      "/assets/audio/historia.opus",
    );
    expect(audio.querySelector('source[type="audio/mpeg"]')).toHaveAttribute("src", "/assets/audio/historia.mp3");
    expect(audio.querySelector("track")).toHaveAttribute("src", "/assets/audio/historia.vtt");
    expect(audio.querySelector("track")).toHaveAttribute("kind", "captions");
    expect(screen.getByRole("status")).toHaveTextContent("Carregando o áudio…");
    const botao = await screen.findByRole("button", { name: "Pausar" });
    expect(botao).not.toHaveAttribute("aria-pressed");

    act(() => {
      fireEvent(audio, new Event("playing"));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Lendo a trajetória em voz alta.");

    await user.click(botao);
    expect(pause).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Ouvir a trajetória/ })).not.toHaveAttribute("aria-pressed");
    expect(screen.getByRole("status")).toHaveTextContent("Leitura parada.");
  });

  test("VZ-5: se o arquivo não carrega, avisa e oferece ler com a voz do aparelho, sem falar sozinho", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(new Error("falha"));
    const falar = vi.fn();
    vi.stubGlobal("speechSynthesis", { speak: falar, cancel: vi.fn() });
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        lang = "";
        onend: (() => void) | null = null;
        constructor(public text: string) {}
      },
    );
    const { user } = renderizar(<Trajetoria />);
    await user.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Não deu para carregar o áudio. Ler com a voz do aparelho?",
    );
    expect(falar).not.toHaveBeenCalled();
    const ler = screen.getByRole("button", { name: "Ler com a voz do aparelho" });
    await user.click(ler);
    expect(falar).toHaveBeenCalledTimes(1);
    const fala = falar.mock.calls[0][0] as { lang: string; text: string };
    expect(fala.lang).toBe("pt-BR");
    expect(fala.text).toContain("1997");
    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ler com a voz do aparelho" })).not.toBeInTheDocument();
  });

  test("mostra Carregando o áudio… no status até o evento playing", async () => {
    const play = vi.fn().mockReturnValue(new Promise(() => undefined));
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    const { user, container } = renderizar(<Trajetoria />);
    await user.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    expect(screen.getByRole("status")).toHaveTextContent("Carregando o áudio…");
    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    act(() => {
      fireEvent(container.querySelector("audio")!, new Event("playing"));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Lendo a trajetória em voz alta.");
  });

  test("AbortError no play() não oferece o fallback: pausar no carregamento não é erro", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockRejectedValue(
      new DOMException("The play() request was interrupted", "AbortError"),
    );
    const { user } = renderizar(<Trajetoria />);
    await user.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Ler com a voz do aparelho" })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("status")).not.toHaveTextContent("Não deu para carregar o áudio");
  });

  test("pausar pelo controle nativo atualiza o status e o rótulo", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const { user, container } = renderizar(<Trajetoria />);
    await user.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    const audio = container.querySelector("audio")!;
    act(() => {
      fireEvent(audio, new Event("playing"));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Lendo a trajetória em voz alta.");
    expect(screen.getByRole("button", { name: "Pausar" })).toBeInTheDocument();
    act(() => {
      fireEvent(audio, new Event("pause"));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Leitura parada.");
    expect(screen.getByRole("button", { name: /Ouvir a trajetória/ })).toBeInTheDocument();
  });

  test("o evento ended anuncia Leitura terminada e devolve o rótulo Ouvir", async () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const { user, container } = renderizar(<Trajetoria />);
    await user.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    const audio = container.querySelector("audio")!;
    act(() => {
      fireEvent(audio, new Event("playing"));
    });
    act(() => {
      fireEvent(audio, new Event("ended"));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Leitura terminada.");
    expect(screen.getByRole("button", { name: /Ouvir a trajetória/ })).toBeInTheDocument();
  });

  test("se o Opus falha na decodificação, tenta o MP3 antes de oferecer o fallback", async () => {
    const play = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
    const { user, container } = renderizar(<Trajetoria />);
    await user.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    const audio = container.querySelector("audio")!;
    Object.defineProperty(audio, "currentSrc", {
      configurable: true,
      get: () => "http://localhost/assets/audio/historia.opus",
    });
    act(() => {
      fireEvent(audio, new Event("error"));
    });
    expect(play).toHaveBeenCalledTimes(2);
    expect(audio.src).toContain("/assets/audio/historia.mp3");
    expect(screen.queryByRole("button", { name: "Ler com a voz do aparelho" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Carregando o áudio…");
  });

  test("se Opus e MP3 falham, o status é o fallback e o pause do erro não vira Leitura parada", async () => {
    const play = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
    const { user, container } = renderizar(<Trajetoria />);
    await user.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    const audio = container.querySelector("audio")!;
    Object.defineProperty(audio, "currentSrc", {
      configurable: true,
      get: () => "http://localhost/assets/audio/historia.opus",
    });
    act(() => {
      fireEvent(audio, new Event("error"));
    });
    Object.defineProperty(audio, "currentSrc", {
      configurable: true,
      get: () => "http://localhost/assets/audio/historia.mp3",
    });
    Object.defineProperty(audio, "error", { configurable: true, get: () => ({ code: 2 }) });
    act(() => {
      fireEvent(audio, new Event("error"));
      fireEvent(audio, new Event("pause"));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Não deu para carregar o áudio. Ler com a voz do aparelho?");
    expect(screen.getByRole("button", { name: "Ler com a voz do aparelho" })).toBeInTheDocument();
  });

  test("se o áudio não chega a playing em 8 s, troca para o MP3", () => {
    vi.useFakeTimers();
    const play = vi.fn().mockReturnValue(new Promise(() => undefined));
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
    const { container } = renderizar(<Trajetoria />);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Carregando o áudio…");
    act(() => {
      vi.advanceTimersByTime(TEMPO_LIMITE_DO_AUDIO_MS);
    });
    expect(play).toHaveBeenCalledTimes(2);
    expect(container.querySelector("audio")!.src).toContain("/assets/audio/historia.mp3");
    expect(screen.queryByRole("button", { name: "Ler com a voz do aparelho" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Carregando o áudio…");
  });

  test("se o MP3 também não toca em 8 s, oferece o fallback e não fala sozinho", () => {
    vi.useFakeTimers();
    const play = vi.fn().mockReturnValue(new Promise(() => undefined));
    const falar = vi.fn();
    vi.stubGlobal("speechSynthesis", { speak: falar, cancel: vi.fn() });
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
    renderizar(<Trajetoria />);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    });
    act(() => {
      vi.advanceTimersByTime(TEMPO_LIMITE_DO_AUDIO_MS);
    });
    act(() => {
      vi.advanceTimersByTime(TEMPO_LIMITE_DO_AUDIO_MS);
    });
    expect(screen.getByRole("status")).toHaveTextContent("Não deu para carregar o áudio. Ler com a voz do aparelho?");
    expect(screen.getByRole("button", { name: "Ler com a voz do aparelho" })).toBeInTheDocument();
    expect(falar).not.toHaveBeenCalled();
  });

  test("o tempo limite não dispara depois do playing", () => {
    vi.useFakeTimers();
    const play = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
    const { container } = renderizar(<Trajetoria />);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    });
    act(() => {
      fireEvent(container.querySelector("audio")!, new Event("playing"));
    });
    act(() => {
      vi.advanceTimersByTime(TEMPO_LIMITE_DO_AUDIO_MS * 2);
    });
    expect(play).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Ler com a voz do aparelho" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Lendo a trajetória em voz alta.");
  });

  test("o tempo limite não dispara depois que a pessoa pausa", () => {
    vi.useFakeTimers();
    const play = vi.fn().mockReturnValue(new Promise(() => undefined));
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
    renderizar(<Trajetoria />);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    });
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    });
    expect(screen.getByRole("status")).toHaveTextContent("Leitura parada.");
    act(() => {
      vi.advanceTimersByTime(TEMPO_LIMITE_DO_AUDIO_MS * 2);
    });
    expect(screen.queryByRole("button", { name: "Ler com a voz do aparelho" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Leitura parada.");
  });

  test("o timer do áudio é limpo no unmount", () => {
    vi.useFakeTimers();
    const play = vi.fn().mockReturnValue(new Promise(() => undefined));
    const load = vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
    const { unmount } = renderizar(<Trajetoria />);
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: /Ouvir a trajetória/ }));
    });
    unmount();
    act(() => {
      vi.advanceTimersByTime(TEMPO_LIMITE_DO_AUDIO_MS);
    });
    expect(load).not.toHaveBeenCalled();
  });
});
