#!/usr/bin/env python3
"""Valida los JSON de data/.

Uso:  python3 tools/validar.py
Sale con código 1 si hay errores. Los avisos no impiden publicar.
"""
import json
import sys
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DATA = RAIZ / "data"

LETRAS_ROSCO = "A B C D E F G H I J L M N Ñ O P Q R S T U V X Y Z".split()
BLOQUES = {"gramatica", "literatura", "textos"}
JUEGOS = {"rosco", "test", "preguntas", "ruleta", "panel", "clasificar", "pares", "analisis", "textos"}
CONTENIDO_DE_JUEGO = {"rosco": "letras", "test": "preguntas", "preguntas": "preguntas", "ruleta": "preguntas",
                      "panel": "preguntas", "clasificar": "cajas", "pares": "pares", "analisis": "oraciones"}
NIVELES_ANALISIS = {"simple", "coordinada", "yuxtapuesta", "sustantiva", "adjetiva"}

errores = []
avisos = []


def error(donde, msg):
    errores.append(f"✗ {donde}: {msg}")


def aviso(donde, msg):
    avisos.append(f"! {donde}: {msg}")


def sin_tildes(texto):
    """Quita tildes y diéresis, pero conserva la ñ (igual que comun.js)."""
    t = texto.lower().replace("ñ", "\x01")
    t = "".join(c for c in unicodedata.normalize("NFD", t) if unicodedata.category(c) != "Mn")
    return t.replace("\x01", "ñ")


def texto_no_vacio(valor):
    return isinstance(valor, str) and valor.strip() != ""


def cargar(ruta, donde):
    try:
        with open(ruta, encoding="utf-8") as f:
            return json.load(f)
    except json.JSONDecodeError as e:
        error(donde, f"JSON mal formado (línea {e.lineno}, columna {e.colno}): {e.msg}")
    except OSError as e:
        error(donde, f"no se puede leer: {e}")
    return None


def contar_revisar(obj):
    if isinstance(obj, dict):
        return (1 if obj.get("revisar") is True else 0) + sum(contar_revisar(v) for v in obj.values())
    if isinstance(obj, list):
        return sum(contar_revisar(v) for v in obj)
    return 0


# ---------- Validadores por formato ----------

def validar_rosco(d, donde):
    letras = d.get("letras")
    if not isinstance(letras, list) or not letras:
        error(donde, "falta la lista «letras»")
        return
    vistas = set()
    for i, l in enumerate(letras):
        sitio = f"{donde} › letras[{i}]"
        letra = str(l.get("letra", "")).upper()
        if letra not in LETRAS_ROSCO:
            error(sitio, f"letra «{l.get('letra')}» no válida (válidas: {' '.join(LETRAS_ROSCO)})")
            continue
        sitio = f"{donde} › {letra}"
        if letra in vistas:
            error(sitio, "letra repetida: junta sus pistas en una sola entrada")
        vistas.add(letra)
        tipo = l.get("tipo")
        if tipo not in ("empieza", "contiene"):
            error(sitio, f"«tipo» debe ser «empieza» o «contiene» (es «{tipo}»)")
        pistas = l.get("pistas")
        if not isinstance(pistas, list) or not pistas:
            error(sitio, "falta la lista «pistas» o está vacía")
            continue
        for j, p in enumerate(pistas):
            sp = f"{sitio} › pista {j + 1}"
            if not texto_no_vacio(p.get("definicion")):
                error(sp, "falta «definicion»")
            if not texto_no_vacio(p.get("respuesta")):
                error(sp, "falta «respuesta»")
                continue
            if "aceptadas" in p and not (isinstance(p["aceptadas"], list) and all(isinstance(a, str) for a in p["aceptadas"])):
                error(sp, "«aceptadas» debe ser una lista de textos")
            resp = sin_tildes(p["respuesta"])
            l_min = sin_tildes(letra)
            if tipo == "empieza" and not resp.startswith(l_min):
                error(sp, f"«{p['respuesta']}» no empieza por {letra}")
            if tipo == "contiene" and l_min not in resp:
                error(sp, f"«{p['respuesta']}» no contiene la {letra}")
            if tipo == "contiene" and resp.startswith(l_min):
                aviso(sp, f"«{p['respuesta']}» empieza por {letra}: ¿mejor tipo «empieza»?")
            defi = sin_tildes(p.get("definicion", ""))
            if len(resp) > 3 and resp in defi:
                aviso(sp, f"la definición contiene la propia respuesta «{p['respuesta']}»")
    faltan = [x for x in LETRAS_ROSCO if x not in vistas]
    if faltan:
        aviso(donde, f"letras sin pista (se mostrarán apagadas): {' '.join(faltan)}")


def validar_preguntas(d, donde):
    preguntas = d.get("preguntas")
    if not isinstance(preguntas, list) or not preguntas:
        error(donde, "falta la lista «preguntas»")
        return
    for i, p in enumerate(preguntas):
        sp = f"{donde} › pregunta {i + 1}"
        tipo = p.get("tipo")
        if tipo == "test":
            if not texto_no_vacio(p.get("enunciado")):
                error(sp, "falta «enunciado»")
            ops = p.get("opciones")
            if not isinstance(ops, list) or not 2 <= len(ops) <= 4 or not all(texto_no_vacio(o) for o in ops):
                error(sp, "«opciones» debe tener de 2 a 4 textos")
            elif not isinstance(p.get("correcta"), int) or not 0 <= p["correcta"] < len(ops):
                error(sp, f"«correcta» debe ser un número entre 0 y {len(ops) - 1}")
        elif tipo == "abierta":
            if not texto_no_vacio(p.get("enunciado")):
                error(sp, "falta «enunciado»")
            if not texto_no_vacio(p.get("respuesta")):
                error(sp, "falta «respuesta»")
        elif tipo == "panel":
            if not texto_no_vacio(p.get("frase")):
                error(sp, "falta «frase»")
        else:
            error(sp, f"«tipo» debe ser test, abierta o panel (es «{tipo}»)")


def validar_clasificar(d, donde):
    cajas = d.get("cajas")
    if not isinstance(cajas, list) or len(cajas) < 2:
        error(donde, "«cajas» debe tener al menos 2 nombres")
        return
    if len(set(cajas)) != len(cajas):
        error(donde, "hay cajas repetidas")
    usadas = {e.get("caja") for e in d.get("elementos") or []}
    vacias = [c for c in cajas if c not in usadas]
    if vacias:
        aviso(donde, f"cajas sin ningún elemento: {', '.join(vacias)}")
    for i, e in enumerate(d.get("elementos") or []):
        if not texto_no_vacio(e.get("texto")):
            error(f"{donde} › elemento {i + 1}", "falta «texto»")
        if e.get("caja") not in cajas:
            error(f"{donde} › elemento {i + 1}", f"la caja «{e.get('caja')}» no está en «cajas»")
    if not d.get("elementos"):
        error(donde, "falta la lista «elementos»")


def validar_pares(d, donde):
    pares = d.get("pares")
    if not isinstance(pares, list) or not pares:
        error(donde, "falta la lista «pares»")
        return
    for i, p in enumerate(pares):
        sp = f"{donde} › par {i + 1}"
        for campo in ("a", "b", "segmento_a", "segmento_b", "funcion_a", "funcion_b"):
            if not texto_no_vacio(p.get(campo)):
                error(sp, f"falta «{campo}»")
        ops = p.get("opciones") or []
        for campo in ("funcion_a", "funcion_b"):
            if p.get(campo) and p[campo] not in ops:
                error(sp, f"«{p[campo]}» ({campo}) no está en «opciones»")
        for lado in ("a", "b"):
            otras = p.get(f"aceptadas_{lado}")
            if otras is None:
                continue
            if not isinstance(otras, list):
                error(sp, f"«aceptadas_{lado}» debe ser una lista")
                continue
            for f in otras:
                if f not in ops:
                    error(sp, f"«{f}» (aceptadas_{lado}) no está en «opciones»")
        if p.get("segmento_a") and p.get("a") and p["segmento_a"] not in p["a"]:
            error(sp, "«segmento_a» no aparece en la oración «a»")
        if p.get("segmento_b") and p.get("b") and p["segmento_b"] not in p["b"]:
            error(sp, "«segmento_b» no aparece en la oración «b»")


def validar_analisis(d, donde):
    if d.get("nivel") not in NIVELES_ANALISIS:
        error(donde, f"«nivel» debe ser uno de: {', '.join(sorted(NIVELES_ANALISIS))}")
    etiquetas = d.get("etiquetas_validas")
    if not isinstance(etiquetas, list) or not etiquetas:
        error(donde, "falta «etiquetas_validas»")
        etiquetas = []
    for i, o in enumerate(d.get("oraciones") or []):
        so = f"{donde} › oración {i + 1}"
        n = len(str(o.get("texto", "")).split())
        if not n:
            error(so, "falta «texto»")
            continue
        for c in o.get("constituyentes") or []:
            ini, fin = c.get("inicio"), c.get("fin")
            if not (isinstance(ini, int) and isinstance(fin, int) and 0 <= ini <= fin < n):
                error(so, f"índices {ini}–{fin} fuera de rango (la oración tiene {n} palabras: 0–{n - 1})")
            if c.get("etiqueta") not in etiquetas:
                error(so, f"etiqueta «{c.get('etiqueta')}» no está en «etiquetas_validas»")
        for pr in o.get("proposiciones") or []:
            ini, fin = pr.get("inicio"), pr.get("fin")
            if not (isinstance(ini, int) and isinstance(fin, int) and 0 <= ini <= fin < n):
                error(so, f"proposición {ini}–{fin} fuera de rango (0–{n - 1})")
            for k in pr.get("nexo") or []:
                if not (isinstance(k, int) and 0 <= k < n):
                    error(so, f"nexo en la palabra {k} fuera de rango")
        verbos = o.get("verbos")
        if verbos is not None:
            def grupo_ok(v):
                g = v if isinstance(v, list) else [v]
                return bool(g) and all(isinstance(k, int) and 0 <= k < n for k in g) and sorted(g) == list(range(min(g), max(g) + 1))
            if not isinstance(verbos, list) or not all(grupo_ok(v) for v in verbos):
                error(so, f"«verbos»: cada verbo es un número de palabra (0–{n - 1}) o una lista de palabras seguidas, como [3, 4]")
        elif not any(c.get("etiqueta") == "NV" for c in o.get("constituyentes") or []):
            aviso(so, "sin «verbos» ni constituyente «NV»: el juego se saltará el paso de los verbos")
    if not d.get("oraciones"):
        error(donde, "falta la lista «oraciones»")


def validar_banco(d, donde):
    if "letras" in d:
        validar_rosco(d, donde)
    elif "preguntas" in d:
        validar_preguntas(d, donde)
    elif "cajas" in d:
        validar_clasificar(d, donde)
    elif "pares" in d:
        validar_pares(d, donde)
    elif "oraciones" in d:
        validar_analisis(d, donde)
    elif "textos" in d or "texto" in d:
        pass  # formato de la fase 4, aún sin definir
    else:
        error(donde, "no se reconoce el formato (letras, preguntas, cajas, pares, oraciones…)")


# ---------- Catálogo ----------

def main():
    ruta_cat = DATA / "catalogo.json"
    catalogo = cargar(ruta_cat, "data/catalogo.json")
    if catalogo is None:
        return informe()
    bancos = catalogo.get("bancos")
    if not isinstance(bancos, list):
        error("data/catalogo.json", "falta la lista «bancos»")
        return informe()

    ids = set()
    rutas = set()
    total_revisar = 0
    for i, b in enumerate(bancos):
        donde = f"catalogo › {b.get('id') or f'banco {i + 1}'}"
        for campo in ("id", "titulo", "juego", "bloque", "evaluacion", "ruta"):
            if campo not in b:
                error(donde, f"falta «{campo}»")
        if b.get("id") in ids:
            error(donde, "«id» repetido")
        ids.add(b.get("id"))
        if b.get("bloque") and b["bloque"] not in BLOQUES:
            error(donde, f"«bloque» debe ser {', '.join(sorted(BLOQUES))}")
        if b.get("juego") and b["juego"] not in JUEGOS:
            aviso(donde, f"«juego» desconocido: «{b['juego']}»")
        if "evaluacion" in b and b["evaluacion"] not in (1, 2, 3):
            error(donde, "«evaluacion» debe ser 1, 2 o 3")
        if not b.get("ruta"):
            continue
        fichero = RAIZ / b["ruta"]
        rutas.add(fichero.resolve())
        if not fichero.is_file():
            error(donde, f"no existe el fichero {b['ruta']}")
            continue
        datos = cargar(fichero, b["ruta"])
        if datos is None:
            continue
        if datos.get("id") and datos["id"] != b.get("id"):
            error(b["ruta"], f"el «id» del fichero («{datos['id']}») no coincide con el del catálogo («{b.get('id')}»)")
        esperado = CONTENIDO_DE_JUEGO.get(b.get("juego"))
        if esperado and esperado not in datos:
            error(b["ruta"], f"el catálogo dice que es de «{b['juego']}», pero el fichero no tiene «{esperado}»")
        validar_banco(datos, b["ruta"])
        n = contar_revisar(datos) + (1 if b.get("revisar") is True else 0)
        if n:
            total_revisar += n
            aviso(b["ruta"], f"{n} elementos marcados «revisar»: true")

    for fichero in sorted(DATA.rglob("*.json")):
        if fichero.name == "catalogo.json":
            continue
        if fichero.resolve() not in rutas:
            aviso(str(fichero.relative_to(RAIZ)), "no está registrado en data/catalogo.json (no aparecerá en el menú)")
            datos = cargar(fichero, str(fichero.relative_to(RAIZ)))
            if datos is not None:
                validar_banco(datos, str(fichero.relative_to(RAIZ)))

    return informe(len(bancos), total_revisar)


def informe(n_bancos=0, total_revisar=0):
    for a in avisos:
        print(a)
    for e in errores:
        print(e)
    print()
    print(f"{n_bancos} bancos revisados · {len(errores)} errores · {len(avisos)} avisos · {total_revisar} elementos por revisar")
    if errores:
        print("Corrige los errores antes de publicar.")
        return 1
    print("Todo correcto.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
