#!/usr/bin/env python3
"""Genera un paquete SCORM 1.2 (.zip) con un juego y uno o varios bancos.

Uso:
    python3 scorm/empaquetar.py rosco lit-ilustracion-romanticismo
    python3 scorm/empaquetar.py ruleta lit-realismo-naturalismo+lit-modernismo-98

El .zip queda en scorm/dist/ y se sube tal cual al Aula Virtual
(Añadir actividad › Paquete SCORM).
"""
import json
import sys
import zipfile
from datetime import date
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = Path(__file__).resolve().parent / "dist"

ADMITE = {
    "rosco": {"rosco"},
    "ruleta": {"rosco", "test", "preguntas", "ruleta", "clasificar"},
    "test": {"test", "preguntas"},
    "clasificar": {"clasificar"},
    "pares": {"pares"},
    "analisis": {"analisis"},
}
FICHEROS_COMUNES = [
    "index.html",
    "css/estilos.css",
    "js/comun.js",
    "js/scorm.js",
    "js/preguntas.js",
    "js/rosco.js",
    "js/ruleta.js",
    "js/test.js",
    "js/clasificar.js",
    "js/pares.js",
    "js/analisis.js",
    "js/menu.js",
    "img/logo.png",
    "img/icono.png",
    "img/icono-apple.png",
]
NOMBRES = {"rosco": "Rosco", "ruleta": "Ruleta", "test": "Test", "clasificar": "Clasificar", "pares": "Pares mínimos", "analisis": "Análisis guiado"}


def salir(msg):
    print(f"✗ {msg}", file=sys.stderr)
    sys.exit(1)


def main():
    if len(sys.argv) != 3:
        salir(__doc__.strip())
    juego, ids_texto = sys.argv[1], sys.argv[2]
    if juego not in ADMITE:
        salir(f"juego desconocido «{juego}». Disponibles: {', '.join(ADMITE)}")
    ids = [i for i in ids_texto.split("+") if i]
    if juego != "ruleta" and len(ids) != 1:
        salir(f"{juego} usa un solo banco (solo la ruleta mezcla varios)")

    catalogo = json.loads((RAIZ / "data/catalogo.json").read_text(encoding="utf-8"))
    entradas = []
    for i in ids:
        entrada = next((b for b in catalogo["bancos"] if b["id"] == i), None)
        if not entrada:
            disponibles = ", ".join(b["id"] for b in catalogo["bancos"] if b.get("juego") in ADMITE[juego])
            salir(f"no hay ningún banco «{i}» en el catálogo. Disponibles para {juego}: {disponibles}")
        if entrada.get("juego") not in ADMITE[juego]:
            salir(f"el banco «{i}» es de tipo «{entrada.get('juego')}» y no sirve para {juego}")
        if not (RAIZ / entrada["ruta"]).is_file():
            salir(f"no existe {entrada['ruta']}")
        entradas.append(entrada)

    titulo = f"{NOMBRES[juego]}: " + " + ".join(e["titulo"] for e in entradas)
    nombre_zip = f"{juego}-{'+'.join(ids)}.zip".replace("+", "_")
    SALIDA.mkdir(exist_ok=True)
    destino = SALIDA / nombre_zip

    catalogo_paquete = {"bancos": entradas}
    url_juego = f"index.html?juego={juego}&banco={'+'.join(ids)}&modo=alumno"
    inicio = f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>{escape(titulo)}</title>
<script>location.replace({json.dumps(url_juego)});</script></head>
<body><p><a href={quoteattr(url_juego)}>Empezar</a></p></body></html>
"""

    ficheros_banco = [e["ruta"] for e in entradas]
    todos = FICHEROS_COMUNES + ficheros_banco + ["data/catalogo.json", "inicio.html"]
    lista_ficheros = "\n".join(f'      <file href={quoteattr(f)}/>' for f in todos)
    identificador = f"repaso-lengua-{juego}-{'-'.join(ids)}"[:200]
    manifiesto = f"""<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier={quoteattr(identificador)} version="1.0"
  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd
                      http://www.imsglobal.org/xsd/imsmd_rootv1p2p1 imsmd_rootv1p2p1.xsd
                      http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>1.2</schemaversion>
  </metadata>
  <organizations default="org1">
    <organization identifier="org1">
      <title>{escape(titulo)}</title>
      <item identifier="item1" identifierref="recurso1">
        <title>{escape(titulo)}</title>
        <adlcp:masteryscore>50</adlcp:masteryscore>
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="recurso1" type="webcontent" adlcp:scormtype="sco" href="inicio.html">
{lista_ficheros}
    </resource>
  </resources>
</manifest>
"""

    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("imsmanifest.xml", manifiesto)
        z.writestr("inicio.html", inicio)
        z.writestr("data/catalogo.json", json.dumps(catalogo_paquete, ensure_ascii=False, indent=2))
        for f in FICHEROS_COMUNES + ficheros_banco:
            z.write(RAIZ / f, f)

    print(f"✓ Paquete creado: {destino.relative_to(RAIZ)}")
    print(f"  {titulo}")
    print(f"  Generado el {date.today():%d/%m/%Y}. Súbelo al Aula Virtual como «Paquete SCORM».")


if __name__ == "__main__":
    main()
