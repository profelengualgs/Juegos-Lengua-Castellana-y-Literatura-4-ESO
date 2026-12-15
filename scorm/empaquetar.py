#!/usr/bin/env python3
"""Genera paquetes SCORM 1.2 (.zip) para el Aula Virtual.

Uso:
    python3 scorm/empaquetar.py rosco lit-ilustracion-romanticismo
    python3 scorm/empaquetar.py ruleta lit-realismo-naturalismo+lit-modernismo-98
    python3 scorm/empaquetar.py todos             (un paquete por cada tema)
    python3 scorm/empaquetar.py menu              (UN solo paquete con el menú de todos los juegos)

Dos tipos de paquete:
    enlazado (por defecto)  solo lleva una página que carga el juego desde la web de GitHub
                            Pages. Las mejoras llegan solas al Aula Virtual; necesita internet.
    --completo              lleva dentro todos los ficheros del juego. Funciona sin depender
                            de GitHub, pero si cambias algo hay que generarlo y subirlo otra vez.
    --web URL               dirección de la web para los enlazados (por defecto, la de GitHub Pages).

El .zip queda en scorm/dist/ (o scorm/dist/completos/) y se sube tal cual al Aula Virtual
(Añadir una actividad o recurso › Paquete SCORM).
"""
import argparse
import html
import json
import sys
import zipfile
from datetime import date
from pathlib import Path
from xml.sax.saxutils import escape, quoteattr

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = Path(__file__).resolve().parent / "dist"
PLANTILLA_PUENTE = Path(__file__).resolve().parent / "puente.html"
WEB = "https://profelengualgs.github.io/Juegos-Lengua-Castellana-y-Literatura-4-ESO/"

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


def buscar_bancos(catalogo, juego, ids):
    if juego not in ADMITE:
        salir(f"juego desconocido «{juego}». Disponibles: {', '.join(ADMITE)} (o «todos»)")
    if juego != "ruleta" and len(ids) != 1:
        salir(f"{juego} usa un solo banco (solo la ruleta mezcla varios)")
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
    return entradas


def manifiesto(identificador, titulo, ficheros, aprobado=True):
    lista_ficheros = "\n".join(f'      <file href={quoteattr(f)}/>' for f in ficheros)
    # Sin masteryscore, Moodle no cambia el estado a aprobado/suspenso por su cuenta (paquete «menu»)
    dominio = "\n        <adlcp:masteryscore>50</adlcp:masteryscore>" if aprobado else ""
    return f"""<?xml version="1.0" encoding="UTF-8"?>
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
        <title>{escape(titulo)}</title>{dominio}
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


def empaquetar(catalogo, juego, ids, enlazado, web):
    entradas = buscar_bancos(catalogo, juego, ids)
    titulo = f"{NOMBRES[juego]}: " + " + ".join(e["titulo"] for e in entradas)
    nombre_zip = f"{juego}-{'+'.join(ids)}.zip".replace("+", "_")
    carpeta = SALIDA if enlazado else SALIDA / "completos"
    carpeta.mkdir(parents=True, exist_ok=True)
    destino = carpeta / nombre_zip
    url_juego = f"index.html?juego={juego}&banco={'+'.join(ids)}&modo=alumno"
    identificador = f"repaso-lengua-{'web-' if enlazado else ''}{juego}-{'-'.join(ids)}"[:200]

    if enlazado:
        url = web.rstrip("/") + "/" + url_juego + "&scorm=puente"
        inicio = (PLANTILLA_PUENTE.read_text(encoding="utf-8")
                  .replace("__TITULO__", html.escape(titulo))
                  .replace("__URL_JUEGO__", json.dumps(url))
                  .replace("__MENU__", "false"))
        with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr("imsmanifest.xml", manifiesto(identificador, titulo, ["inicio.html"]))
            z.writestr("inicio.html", inicio)
    else:
        inicio = f"""<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>{escape(titulo)}</title>
<script>location.replace({json.dumps(url_juego)});</script></head>
<body><p><a href={quoteattr(url_juego)}>Empezar</a></p></body></html>
"""
        ficheros_banco = [e["ruta"] for e in entradas]
        todos = FICHEROS_COMUNES + ficheros_banco + ["data/catalogo.json", "inicio.html"]
        with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr("imsmanifest.xml", manifiesto(identificador, titulo, todos))
            z.writestr("inicio.html", inicio)
            z.writestr("data/catalogo.json", json.dumps({"bancos": entradas}, ensure_ascii=False, indent=2))
            for f in FICHEROS_COMUNES + ficheros_banco:
                z.write(RAIZ / f, f)

    print(f"✓ {destino.relative_to(RAIZ)}  ·  {titulo}")
    return destino


def empaquetar_menu(web):
    """Un solo paquete enlazado que abre el menú con todos los juegos de la web.
    Los juegos y temas que se añadan a la web aparecen solos. Nota: media de la mejor
    nota de cada tema jugado (ver scorm/puente.html)."""
    titulo = "Juegos de repaso de Lengua 4.º ESO"
    SALIDA.mkdir(parents=True, exist_ok=True)
    destino = SALIDA / "todos-los-juegos.zip"
    url = web.rstrip("/") + "/index.html?scorm=menu"
    inicio = (PLANTILLA_PUENTE.read_text(encoding="utf-8")
              .replace("__TITULO__", html.escape(titulo))
              .replace("__URL_JUEGO__", json.dumps(url))
              .replace("__MENU__", "true"))
    with zipfile.ZipFile(destino, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("imsmanifest.xml", manifiesto("repaso-lengua-web-menu", titulo, ["inicio.html"], aprobado=False))
        z.writestr("inicio.html", inicio)
    print(f"✓ {destino.relative_to(RAIZ)}  ·  {titulo} (todos los juegos)")
    return destino


def main():
    p = argparse.ArgumentParser(description="Genera paquetes SCORM 1.2 para el Aula Virtual.",
                                epilog="Ejemplo: python3 scorm/empaquetar.py todos")
    p.add_argument("juego", help="rosco, ruleta, test, clasificar, pares, analisis, «todos» o «menu»")
    p.add_argument("bancos", nargs="?", help="id del tema (en la ruleta, varios unidos con +)")
    p.add_argument("--completo", action="store_true", help="paquete con todos los ficheros dentro (no se actualiza solo)")
    p.add_argument("--web", default=WEB, help="dirección de la web (para los paquetes enlazados)")
    a = p.parse_args()

    catalogo = json.loads((RAIZ / "data/catalogo.json").read_text(encoding="utf-8"))
    if a.juego == "menu":
        if a.completo:
            salir("el paquete «menu» solo existe enlazado (carga la web)")
        empaquetar_menu(a.web)
    elif a.juego == "todos":
        # Un paquete por tema, con el juego que le corresponde (los temas de juegos
        # que aún no están en el menú, como pares o análisis, se saltan).
        hechos = 0
        for b in catalogo["bancos"]:
            juego = {"preguntas": "test"}.get(b.get("juego"), b.get("juego"))
            if juego in ADMITE and juego != "ruleta":
                empaquetar(catalogo, juego, [b["id"]], not a.completo, a.web)
                hechos += 1
        print(f"{hechos} paquetes creados.")
    else:
        if not a.bancos:
            salir("falta el tema. Ejemplo: python3 scorm/empaquetar.py rosco lit-ilustracion-romanticismo")
        empaquetar(catalogo, a.juego, [i for i in a.bancos.split("+") if i], not a.completo, a.web)
    print(f"Generado el {date.today():%d/%m/%Y}. Súbelo al Aula Virtual como «Paquete SCORM».")


if __name__ == "__main__":
    main()
