"""Gera os ícones do app e a imagem de prévia (Fatia 19, D223) a partir de docs/assets/logo-altas-horas.png.

Uso (de qualquer pasta, fora de frontend/ de preferência): python gerar-icones.py <raiz do repositório>
Saída em docs/assets/: icone-192.png, icone-512.png, icone-512-maskable.png, apple-icon-180.png, favicon-32.png e
og-altas-horas.png (1200x630). Fundo #0A0A0A (token da marca); PNG em paleta para ficar abaixo de 30 KB.
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

FUNDO = (10, 10, 10, 255)
raiz = Path(sys.argv[1])
assets = raiz / "docs" / "assets"
logo = Image.open(assets / "logo-altas-horas.png").convert("RGBA")


def quadrado(lado: int, proporcao: float) -> Image.Image:
    """Logo centralizado num quadrado preto; `proporcao` é a fatia do lado que o logo ocupa."""
    tela = Image.new("RGBA", (lado, lado), FUNDO)
    miolo = round(lado * proporcao)
    pequeno = logo.resize((miolo, miolo), Image.LANCZOS)
    deslocamento = (lado - miolo) // 2
    tela.alpha_composite(pequeno, (deslocamento, deslocamento))
    return tela


def salvar(img: Image.Image, nome: str, cores: int = 64) -> None:
    caminho = assets / nome
    img.convert("RGB").quantize(colors=cores, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(
        caminho, optimize=True
    )
    print(nome, img.size, caminho.stat().st_size, "bytes")


salvar(quadrado(192, 1.0), "icone-192.png")
salvar(quadrado(512, 1.0), "icone-512.png", 6)
salvar(quadrado(512, 0.6), "icone-512-maskable.png", 12)  # 20% de margem de cada lado (zona segura do maskable)
salvar(quadrado(180, 0.9), "apple-icon-180.png")
salvar(quadrado(32, 1.0), "favicon-32.png", 16)

# Prévia ao compartilhar (1200x630): logo à esquerda, texto em branco à direita, sobre o preto da marca
og = Image.new("RGB", (1200, 630), FUNDO[:3])
lado = 420
og.paste(logo.resize((lado, lado), Image.LANCZOS), (90, (630 - lado) // 2), logo.resize((lado, lado), Image.LANCZOS))
desenho = ImageDraw.Draw(og)
fonte_titulo = ImageFont.truetype("C:/Windows/Fonts/georgiab.ttf", 76)
fonte_sub = ImageFont.truetype("C:/Windows/Fonts/georgia.ttf", 34)
desenho.text((560, 200), "Agende seu", font=fonte_titulo, fill="white")
desenho.text((560, 290), "horário", font=fonte_titulo, fill="white")
desenho.text((560, 420), "Barbearia Altas Horas · Osasco", font=fonte_sub, fill="white")
caminho = assets / "og-altas-horas.png"
og.quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(caminho, optimize=True)
print("og-altas-horas.png", og.size, caminho.stat().st_size, "bytes")
