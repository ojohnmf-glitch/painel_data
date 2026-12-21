"""Cifra build/*.json em site/data/*.enc (doc 01, opção B). Só os .enc vão para o Git.

Formato .enc: b"PNL1" | salt (16) | iv (12) | AES-256-GCM(gzip(json)) com a tag no fim.
Chave = PBKDF2-HMAC-SHA256(senha, salt, 600.000 iterações). Salt novo a cada execução (igual para os
arquivos da mesma publicação, para o navegador derivar a chave uma vez só); IV novo por arquivo.

Senha: variável PAINEL_SENHA ou arquivo .senha_painel (fora do Git). --nova-senha pede no terminal (sem eco).
Login (usuário único do time, opcional): variável PAINEL_LOGIN ou arquivo .login_painel (fora do Git). Com login, a chave é
derivada de "login\nsenha" (login em minúsculas, sem espaços nas pontas): a tela pede os dois e só abre com os dois certos.
Vários acessos (22/12/2026): os dados são cifrados com uma chave sorteada a cada publicação; `chaves.enc` guarda essa chave
embrulhada uma vez por acesso (b"PNK1" | salt (16) | por acesso: iv (12) + AES-256-GCM(chave do acesso, chave dos dados)).
A chave de cada acesso = PBKDF2 de "login\nsenha" com o salt do arquivo. Acessos extras: arquivo .acessos_painel (fora do Git),
uma linha "login:senha" por acesso, ou variável PAINEL_ACESSOS (acessos separados por ";"). Tirar a linha e publicar de novo revoga o acesso.
Uso: python scripts/cifrar.py [--nova-senha]
"""
import argparse
import getpass
import gzip
import os
import sys
from pathlib import Path

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

sys.stdout.reconfigure(encoding="utf-8")
RAIZ = Path(__file__).resolve().parent.parent
ARQ_SENHA = RAIZ / ".senha_painel"
ARQ_LOGIN = RAIZ / ".login_painel"
ARQ_ACESSOS = RAIZ / ".acessos_painel"
MAGICO = b"PNL1"
MAGICO_CHAVES = b"PNK1"
ITERACOES = 600_000
TEXTO_CHECK = b"PAINEL-NIELSEN-OK"
ARQUIVOS = ["meta", "fatos", "distrib", "abertura", "canal_itens"]  # sinais.json fica só em build/: nenhuma tela usa (auditoria de 21/12/2026)
MIN_SENHA = 14


def derivar(senha: str, salt: bytes) -> bytes:
    kdf = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=ITERACOES)
    return kdf.derive(senha.encode("utf-8"))


def cifrar(chave: bytes, salt: bytes, dados: bytes) -> bytes:
    iv = os.urandom(12)
    return MAGICO + salt + iv + AESGCM(chave).encrypt(iv, gzip.compress(dados, mtime=0), None)


def decifrar(chave: bytes, blob: bytes) -> bytes:
    assert blob[:4] == MAGICO, "formato desconhecido"
    return gzip.decompress(AESGCM(chave).decrypt(blob[20:32], blob[32:], None))


def acessos_extras() -> list[str]:
    """Textos "login\nsenha" dos acessos além do principal. Nunca imprime senha."""
    bruto = os.environ.get("PAINEL_ACESSOS", "").replace(";", "\n")
    if ARQ_ACESSOS.exists():
        bruto += "\n" + ARQ_ACESSOS.read_text(encoding="utf-8")
    out = []
    for linha in bruto.splitlines():
        linha = linha.strip()
        if not linha or linha.startswith("#"):
            continue
        login, sep, senha = linha.partition(":")
        login, senha = login.strip().lower(), senha.strip()
        if not sep or not login or not senha:
            sys.exit("ERRO: linha de acesso fora do formato login:senha (.acessos_painel / PAINEL_ACESSOS).")
        if len(senha) < MIN_SENHA:
            print(f"AVISO: a senha do acesso '{login}' tem menos de {MIN_SENHA} caracteres. Os arquivos são públicos: "
                  "senha curta pode ser quebrada offline e abre todos os dados, não só esse acesso.")
        out.append(f"{login}\n{senha}")
    return out


def embrulhar(textos: list[str], chave_dados: bytes) -> bytes:
    salt = os.urandom(16)
    blob = MAGICO_CHAVES + salt
    for t in textos:
        iv = os.urandom(12)
        blob += iv + AESGCM(derivar(t, salt)).encrypt(iv, chave_dados, None)
    return blob


def desembrulhar(texto: str, blob: bytes) -> bytes | None:
    assert blob[:4] == MAGICO_CHAVES
    kek, corpo = derivar(texto, blob[4:20]), blob[20:]
    for i in range(0, len(corpo), 60):
        try:
            return AESGCM(kek).decrypt(corpo[i:i + 12], corpo[i + 12:i + 60], None)
        except Exception:
            pass
    return None


def obter_login(nova: bool) -> str:
    if nova:
        login = input("Login do time (Enter = sem login, só senha): ")
        if login.strip() and input("Guardar em .login_painel (fora do Git)? [s/N] ").strip().lower() == "s":
            ARQ_LOGIN.write_text(login.strip().lower(), encoding="utf-8")
    else:
        login = os.environ.get("PAINEL_LOGIN") or (ARQ_LOGIN.read_text(encoding="utf-8") if ARQ_LOGIN.exists() else "")
    return login.strip().lower()


def obter_senha(nova: bool) -> str:
    if nova:
        s1 = getpass.getpass("Nova senha do painel (mín. 14 caracteres; frase de 4 palavras): ")
        s2 = getpass.getpass("Repita a senha: ")
        if s1 != s2:
            sys.exit("ERRO: as senhas não conferem.")
        senha = s1
        if input("Guardar em .senha_painel (fora do Git) para as próximas atualizações? [s/N] ").strip().lower() == "s":
            ARQ_SENHA.write_text(senha, encoding="utf-8")
            print("Senha guardada em .senha_painel.")
    else:
        senha = os.environ.get("PAINEL_SENHA") or (ARQ_SENHA.read_text(encoding="utf-8").strip() if ARQ_SENHA.exists() else "")
        if not senha:
            sys.exit("ERRO: sem senha. Defina PAINEL_SENHA, crie .senha_painel ou rode com --nova-senha.")
    if len(senha) < MIN_SENHA:
        sys.exit(f"ERRO: senha com menos de {MIN_SENHA} caracteres. Senha fraca = o .enc público pode ser quebrado offline.")
    return senha


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--nova-senha", action="store_true")
    ap.add_argument("--build", default=str(RAIZ / "build"))
    ap.add_argument("--saida", default=str(RAIZ / "site" / "data"))
    a = ap.parse_args()
    build, saida = Path(a.build), Path(a.saida)
    faltam = [n for n in ARQUIVOS[:2] if not (build / f"{n}.json").exists()]
    if faltam:
        sys.exit(f"ERRO: faltam {faltam} em {build}. Rode preparar_dados.py antes.")
    login = obter_login(a.nova_senha)
    senha = obter_senha(a.nova_senha)
    if login:
        senha = f"{login}\n{senha}"  # o navegador monta o mesmo texto com o que a pessoa digita
    textos = list(dict.fromkeys([senha, *acessos_extras()]))
    salt = os.urandom(16)  # identifica a publicação (o navegador compara para saber se a chave guardada ainda vale)
    chave = os.urandom(32)  # chave dos dados: nova a cada publicação
    saida.mkdir(parents=True, exist_ok=True)
    chaves = embrulhar(textos, chave)
    assert all(desembrulhar(t, chaves) == chave for t in textos) and desembrulhar("x\nx", chaves) is None
    (saida / "chaves.enc").write_bytes(chaves)
    (saida / "check.enc").write_bytes(cifrar(chave, salt, TEXTO_CHECK))
    total = 0
    for nome in ARQUIVOS:
        src = build / f"{nome}.json"
        dst = saida / f"{nome}.enc"
        if not src.exists():
            dst.unlink(missing_ok=True)
            continue
        blob = cifrar(chave, salt, src.read_bytes())
        dst.write_bytes(blob)
        total += len(blob)
        assert decifrar(chave, blob) == src.read_bytes()  # prova de ida e volta
    for resto in saida.glob("*.json"):  # cópias em claro do teste local nunca ficam em site/data
        resto.unlink()
    print(f"Cifrado: {', '.join(n for n in ARQUIVOS if (saida / f'{n}.enc').exists())} + check → {saida} ({total/1e6:.2f} MB). "
          f"Ida e volta conferida. Acesso: {'login + senha' if login else 'só senha'} · {len(textos)} acesso(s).")


if __name__ == "__main__":
    main()
