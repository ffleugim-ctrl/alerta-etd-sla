"""
Organiza prints/evidências do projeto alerta-etd-sla.

Uso:
    python organizar_evidencias.py <pasta_com_prints_soltos>
"""

import sys
import shutil
from pathlib import Path
from datetime import date

PASTA_EVIDENCIAS = Path(__file__).parent / "evidencias"
EXTENSOES_VALIDAS = {".png", ".jpg", ".jpeg", ".webp"}


def organizar(pasta_origem: str) -> None:
    origem = Path(pasta_origem)
    if not origem.is_dir():
        print(f"Pasta não encontrada: {origem}")
        sys.exit(1)

    PASTA_EVIDENCIAS.mkdir(exist_ok=True)
    hoje = date.today().isoformat()

    arquivos = [f for f in origem.iterdir() if f.suffix.lower() in EXTENSOES_VALIDAS]

    if not arquivos:
        print("Nenhuma imagem encontrada na pasta informada.")
        return

    print(f"{len(arquivos)} imagem(ns) encontrada(s).\n")

    for arquivo in arquivos:
        descricao = input(f"Descrição curta para '{arquivo.name}' (ex: dashboard-scorecards): ").strip()
        descricao = descricao.replace(" ", "-").lower() or "evidencia"

        novo_nome = f"{hoje}_{descricao}{arquivo.suffix.lower()}"
        destino = PASTA_EVIDENCIAS / novo_nome

        contador = 1
        while destino.exists():
            destino = PASTA_EVIDENCIAS / f"{hoje}_{descricao}-{contador}{arquivo.suffix.lower()}"
            contador += 1

        shutil.copy2(arquivo, destino)
        print(f"  -> {destino.name}")

    print(f"\nPronto. Evidências organizadas em: {PASTA_EVIDENCIAS}")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Uso: python organizar_evidencias.py <pasta_com_prints_soltos>")
        sys.exit(1)

    organizar(sys.argv[1])
