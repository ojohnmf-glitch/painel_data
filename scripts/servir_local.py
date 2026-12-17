"""Teste local: serve o site em http://localhost:8000 com os mesmos site/data/*.enc que são publicados
(pede o login e a senha do time). Para ver dado novo: rodar preparar_dados.py e cifrar.py antes.
Nada em claro é copiado para site/data/; sobra de teste antigo (.json) é apagada aqui."""
import http.server
import sys
from functools import partial
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
RAIZ = Path(__file__).resolve().parent.parent
for resto in (RAIZ / "site" / "data").glob("*.json"):
    resto.unlink()
if not (RAIZ / "site" / "data" / "check.enc").exists():
    sys.exit("ERRO: site/data/check.enc não existe. Rode preparar_dados.py e cifrar.py antes.")
porta = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
print(f"Abra http://localhost:{porta}  (Ctrl+C para parar)")
http.server.ThreadingHTTPServer(("", porta), partial(http.server.SimpleHTTPRequestHandler, directory=str(RAIZ / "site"))).serve_forever()
