"""Teste local: copia build/*.json para site/data/ (ignorado pelo Git) e serve o site em http://localhost:8000.
Fase 3 troca por .enc; até lá, NUNCA publicar site/data/*.json."""
import http.server
import shutil
import sys
from functools import partial
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8")
RAIZ = Path(__file__).resolve().parent.parent
for f in (RAIZ / "build").glob("*.json"):
    shutil.copy(f, RAIZ / "site" / "data" / f.name)
porta = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
print(f"Abra http://localhost:{porta}  (Ctrl+C para parar)")
http.server.ThreadingHTTPServer(("", porta), partial(http.server.SimpleHTTPRequestHandler, directory=str(RAIZ / "site"))).serve_forever()
