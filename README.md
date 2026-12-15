# Juegos de repaso · Lengua Castellana y Literatura 4.º ESO

Juegos web para repasar la materia desde el móvil o el ordenador, con un modo para jugar en clase por
equipos con el proyector. No necesitan instalación, no usan cookies ni analítica y no envían datos a
ningún sitio: el progreso se guarda solo en el navegador de cada dispositivo.

**Fase 1 (lista):** Rosco y Ruleta, cada uno con modo alumno y modo clase, código de resultado,
página para comprobar códigos y paquetes SCORM para el Aula Virtual.

**Fase 2 (en curso):** Test y Clasificar, también con modo alumno y modo clase. Falta el Panel de letras.

---

## Probar en tu ordenador

Abrir `index.html` con doble clic **no funciona** (el navegador no deja cargar los temas desde el disco).
Hay que levantar un servidor sencillo desde la carpeta del proyecto:

```bash
python3 -m http.server 8000
```

y abrir <http://localhost:8000> en el navegador. Para verlo en el móvil, conectado a la misma wifi,
abre `http://IP-DEL-ORDENADOR:8000`.

## Publicar en GitHub Pages

1. Sube todos los ficheros a un repositorio de GitHub (rama `main`).
2. En el repositorio: **Settings › Pages › Build and deployment › Source: Deploy from a branch**,
   rama `main`, carpeta `/ (root)`.
3. Al cabo de un minuto estará en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

Cada vez que subas cambios, la web se actualiza sola.

## Cómo se juega

**Menú:** elegir juego → elegir tema → elegir modo.

- **Modo alumno:** individual, escribiendo las respuestas. La corrección no tiene en cuenta mayúsculas,
  tildes, espacios sobrantes ni el artículo inicial (*el, la, los, las*), pero **la ñ sí cuenta**.
  Tras cada fallo se muestra la respuesta correcta con su explicación o ejemplo. Al final: repaso de
  fallos, botón «Repetir solo lo que fallé» y código de resultado.
- **Modo clase:** para el proyector. La profesora valida en voz alta. Se puede entrar con el botón
  «Modo clase» de la portada o añadiendo `?modo=clase` a la dirección.

### Rosco

- **Alumno:** tres niveles, con el tiempo calculado según las letras que tienen pregunta:
  Tranquilo (12 s por letra), Normal (10 s, por defecto) y Reto (6 s). También se puede jugar sin reloj.
  El reloj se para mientras se lee la corrección de un fallo. Las letras pasadas vuelven en la
  siguiente vuelta. Las letras sin pregunta salen apagadas y se saltan.
- **Clase:** dos roscos enfrentados (equipo A y B), cada uno con su reloj (2–5 minutos, 3 por defecto).
  Cada equipo puede tener un tema distinto. El equipo sigue mientras acierta; al fallar o pasar, su
  reloj se para y el turno cambia. Gana quien más acierte; en empate, quien menos falle.
- Si una letra tiene varias pistas en el JSON, en cada partida se elige una al azar.

### Ruleta

- Se pueden elegir varios temas: cada uno es una casilla de la rueda. Sirven los roscos (se usa su
  definición) y los bancos de preguntas de `data/preguntas/` (tipo test o abierta).
- **Alumno:** la ruleta decide el tema; partidas de 5, 10 o 15 preguntas, con reloj opcional de 30 s.
- **Clase:** de 2 a 6 equipos, tiempo por pregunta configurable (o sin tiempo) y número total de
  preguntas. Casillas especiales:
  - **Doble:** la pregunta vale 2 puntos.
  - **Pierde turno:** el turno pasa al siguiente equipo.
  - **Comodín:** el equipo guarda un comodín y vuelve a girar. Tras un fallo puede usarlo para anularlo
    y seguir jugando.
  - **Robar:** si acierta, gana 1 punto y quita 1 punto al equipo que elija.

  Con un acierto el equipo vuelve a girar (como mucho 3 veces seguidas).

### Test

- **Alumno:** 10, 20 o todas las preguntas, sin reloj, con 30 s o con 15 s por pregunta. Las opciones
  cambian de orden en cada partida. Tras cada fallo se ve la opción correcta y la `explicacion`.
- **Clase:** de 2 a 6 equipos; cada pregunta es para un equipo y el turno rota. Acierto: +1 punto.

### Clasificar

- **Alumno:** se toca una tarjeta y después la caja donde va (en el ordenador también se puede
  arrastrar). Se ven 5 tarjetas a la vez. Si falla, la tarjeta va a su caja correcta marcada con ✗ y se
  muestra la explicación. Cronómetro opcional.
- **Clase:** se proyecta cada tarjeta con todas las cajas numeradas y el equipo responde en voz alta.
- Los bancos de Clasificar también sirven en la Ruleta (salen como preguntas de test).

### Atajos de teclado del modo clase

| Tecla | Rosco | Ruleta |
|---|---|---|
| `Espacio` | empezar turno / siguiente | girar / siguiente |
| `A` | acierto | acierto |
| `F` | fallo | fallo |
| `P` | pasapalabra | pasar |
| `S` | ver u ocultar la solución (para la profesora) | — (en Test y Clasificar, marca la opción correcta) |
| `Esc` | pausa | — |
| `C` / `N` | — | usar o no un comodín |
| `1`–`6` | — | elegir a qué equipo se le roba |

---

## Añadir o cambiar preguntas

Las preguntas **nunca** están en el código: viven en `data/`. Para añadir un tema:

1. Crea el fichero JSON en la carpeta que toque (`data/roscos/` o `data/preguntas/`).
2. Regístralo en `data/catalogo.json`.
3. Comprueba que todo está bien con el validador (ver más abajo).

### `data/catalogo.json`

```json
{
  "bancos": [
    {
      "id": "lit-realismo-naturalismo",
      "titulo": "Rosco de literatura: Realismo y Naturalismo",
      "juego": "rosco",
      "bloque": "literatura",
      "evaluacion": 2,
      "ruta": "data/roscos/literatura-realismo-naturalismo.json"
    }
  ]
}
```

- `juego`: `rosco`, `test`, `clasificar`, `pares` o `analisis`. Los tres primeros sirven también en la Ruleta.
- `corto` (opcional): nombre corto. En el análisis guiado es el texto del selector de nivel («Simple», «Coordinadas»…).
- `bloque`: `gramatica`, `literatura` o `textos` (decide el color).
- `evaluacion`: 1, 2 o 3 (agrupa los temas en el menú).
- `id`: igual que el `id` de dentro del fichero. Es lo que aparece en el código de resultado.
- Opcional: `"corto": "Realismo"` para el texto de la casilla en la ruleta (si no, se saca del título).
- Opcional: `"revisar": true` muestra la etiqueta «Pendiente de revisar» en el menú.

### Rosco (`data/roscos/*.json`)

```json
{
  "id": "lit-ilustracion-romanticismo",
  "titulo": "Rosco de literatura: Ilustración y Romanticismo",
  "bloque": "literatura",
  "evaluacion": 1,
  "letras": [
    {
      "letra": "B",
      "tipo": "empieza",
      "pistas": [
        {
          "definicion": "Animal protagonista de la fábula de Iriarte…",
          "respuesta": "burro",
          "aceptadas": ["burro flautista"],
          "explicacion": "La moraleja critica…",
          "ejemplo": "(opcional)"
        }
      ]
    }
  ]
}
```

- Letras: A B C D E F G H I J L M N Ñ O P Q R S T U V X Y Z.
- `tipo`: `empieza` o `contiene`.
- Puedes poner varias pistas por letra: en cada partida sale una al azar.
- `aceptadas`: otras respuestas que también valen (no hace falta repetir variantes de tildes,
  mayúsculas ni el artículo inicial).

### Preguntas (`data/preguntas/*.json`)

```json
{
  "id": "valores-se",
  "titulo": "Valores del se",
  "bloque": "gramatica",
  "evaluacion": 1,
  "preguntas": [
    { "tipo": "test", "enunciado": "…", "opciones": ["…", "…", "…"], "correcta": 0, "explicacion": "…" },
    { "tipo": "abierta", "enunciado": "…", "respuesta": "…", "aceptadas": [] }
  ]
}
```

`correcta` es la posición de la opción buena empezando en 0 (la primera es 0, la segunda 1…).

### Clasificar (`data/clasificar/*.json`)

```json
{
  "id": "clasificar-valores-se",
  "titulo": "Clasifica los valores del se",
  "bloque": "gramatica",
  "evaluacion": 1,
  "cajas": ["Reflexivo", "Recíproco", "Pasiva refleja", "Impersonal"],
  "elementos": [
    { "texto": "Se venden pisos", "caja": "Pasiva refleja", "explicacion": "…" }
  ]
}
```

Cada `caja` de los elementos debe escribirse exactamente igual que en `cajas`. Opcional:
`"pregunta": "¿Qué valor tiene el se?"` cambia el texto que sale encima de cada tarjeta en clase y en la Ruleta.

### Pares mínimos (`data/pares/*.json`)

Cada par tiene las oraciones `a` y `b`, el trozo que se resalta en cada una (`segmento_a`, `segmento_b`,
copiado tal cual de la oración), su función (`funcion_a`, `funcion_b`), las `opciones` entre las que se
elige (deben incluir las dos funciones) y la `explicacion`, que se muestra si el alumno falla.
Si un segmento admite dos lecturas, añade la otra en `aceptadas_a` o `aceptadas_b`
(por ejemplo, `"aceptadas_b": ["C. régimen"]`): las dos cuentan como correctas.

### Análisis guiado (`data/analisis/*.json`)

Las palabras se cuentan separando por espacios, empezando en 0; la puntuación va pegada a la palabra
(«fiesta,» es una palabra). En cada oración:

- `verbos` (opcional; ahora el juego no lo usa): los verbos que el alumno debe marcar en el paso 1. Cada uno es un número de
  palabra o, si son varias palabras seguidas (tiempos compuestos, pasivas), una lista:
  `"verbos": [1, [3, 4]]` para «No sé quién ha llamado». Si no está, cada constituyente `NV` es un verbo.
- `proposiciones`: `inicio`, `fin`, `nexo` (lista de números de palabra; vacía si no hay) y `tipo`.
- `constituyentes`: `inicio`, `fin` y `etiqueta`.

En el juego se resalta cada proposición y cada constituyente, y el alumno elige entre botones. Para las
proposiciones, las opciones son las etiquetas de `etiquetas_validas` usadas como `tipo` (y las que
empiezan por «Coordinada», «Yuxtapuesta» o «Sub.»), juntando las de todos los niveles; para los
constituyentes, la correcta y otras tres al azar entre las demás etiquetas del fichero.

### Validar los datos

```bash
python3 tools/validar.py
```

Comprueba que los JSON están bien escritos, que tienen los campos obligatorios, que las letras del
rosco son válidas, que cada respuesta empieza por (o contiene) su letra, que los `id` coinciden con
el catálogo, etc. Los **errores** hay que corregirlos; los **avisos** son sugerencias (por ejemplo,
letras sin pista o elementos marcados `"revisar": true`).

---

## Código de resultado

Al terminar una partida completa en modo alumno, el juego pide un nombre corto o número de lista y
muestra juego, tema, puntuación, fecha, hora y un **código de 6 caracteres**. El alumnado hace una
captura y te la entrega. El nombre no se guarda ni se envía a ningún sitio.

Para comprobar una captura, abre **`verificar.html`** (enlace al pie de la portada), copia los datos y
el código, y pulsa «Comprobar».

> ⚠️ **Esto disuade, pero no es seguridad real.** El código se calcula con una «sal» fija que está a la
> vista en `js/comun.js`: alguien que sepa leer el código fuente podría generar códigos válidos.
> Sirve para evitar que alguien se invente una puntuación a mano, no para exámenes.

Las rondas de «Repetir solo lo que fallé» no dan código (no son una partida completa).

## SCORM para el Aula Virtual de EducaMadrid

Para que la nota llegue sola al calificador del Aula Virtual (Moodle), se crea un **paquete SCORM**
(un `.zip`) por cada juego y tema. Hay dos tipos:

| | **Enlazado** (el normal) | **Completo** (`--completo`) |
|---|---|---|
| Qué lleva dentro | Solo una página que abre el juego desde la web de GitHub | Todos los ficheros del juego |
| Si mejoras la web o añades preguntas | **Se actualiza solo** en el Aula Virtual | Hay que generar el `.zip` y volver a subirlo |
| ¿Llega la nota a Moodle? | Sí | Sí |
| ¿Necesita internet? | Sí | No (basta con entrar al Aula Virtual) |
| Ojo con… | Los cambios se ven al momento, también los errores. Si cambias el `id` de un tema, su paquete deja de funcionar | Que no se te olvide resubirlo |

### Un solo paquete con todos los juegos (recomendado)

```bash
python3 scorm/empaquetar.py menu
```

Crea `scorm/dist/todos-los-juegos.zip`: **una sola actividad** en el Aula Virtual que abre el menú
con todos los juegos y temas de la web, también los que añadas más adelante. El alumnado puede jugar
a lo que quiera y volver al menú tocando el logo de la cabecera o el botón «Menú».

- **Nota:** la media de la mejor nota de cada tema que haya jugado ese alumno. Si repite un tema,
  solo cuenta su mejor resultado. Puede salir y volver otro día: lo ya jugado se conserva.
- En el informe del SCORM (Resultados › el alumno › el intento) aparece la mejor nota de cada tema.
- El estado se queda en «Incompleto» a propósito, para que pueda seguir jugando en el mismo intento.
- En la configuración de la actividad, deja *Método de calificación* en **Calificación más alta**.

### Un paquete por tema

Para generarlos:

```bash
python3 scorm/empaquetar.py todos                     # un paquete enlazado por cada tema
python3 scorm/empaquetar.py --completo todos          # un paquete completo por cada tema
python3 scorm/empaquetar.py rosco lit-ilustracion-romanticismo
python3 scorm/empaquetar.py ruleta lit-realismo-naturalismo+lit-modernismo-98
```

Los enlazados aparecen en `scorm/dist/` y los completos en `scorm/dist/completos/`.
(«todos» no incluye la ruleta, que mezcla temas: hay que pedirla con los temas que quieras.)

### Subirlo al Aula Virtual

1. Entra en tu curso y pulsa **Activar edición**.
2. En la sección que quieras: **Añadir una actividad o recurso › Paquete SCORM**.
3. Ponle un nombre y arrastra el `.zip` al recuadro **Paquete**.
4. En **Calificación**: *Método de calificación* «Calificación más alta» (o la que prefieras)
   y *Calificación máxima* 100. En **Gestión de intentos** puedes dejar intentos ilimitados.
5. **Guardar cambios y mostrar.** La nota aparecerá en el calificador del curso.

Para cambiar un paquete completo por una versión nueva: abre la actividad › **Configuración** › sube
el `.zip` nuevo en **Paquete** (normalmente las notas ya puestas se conservan).

Dentro del Aula Virtual:
- se juega siempre en modo alumno (sin modo clase), y el rosco en nivel Normal;
- al terminar se envía la nota de 0 a 100, el estado (`passed` si es ≥ 50 %, si no `failed`) y el
  tiempo de la sesión;
- no se pide nombre ni se muestra código: Moodle ya sabe quién es cada alumno.

Si el paquete se abre fuera de Moodle, funciona igual que la versión de GitHub. En el paquete
enlazado, la web solo le pasa la nota al Aula Virtual: GitHub no recibe ni la nota ni el nombre.

---

## Estructura

```
index.html            menú y juegos
verificar.html        comprobar códigos de resultado
css/estilos.css
js/comun.js           utilidades: carga de datos, corrección tolerante, sonido, reloj, código
js/scorm.js           envoltorio SCORM 1.2 (solo actúa si encuentra la API de Moodle)
js/menu.js            menú: juego → tema → modo
js/preguntas.js       piezas comunes: preguntas, resumen final, equipos y partida por equipos
js/rosco.js
js/ruleta.js
js/test.js
js/clasificar.js
js/pares.js           pares mínimos
js/analisis.js        análisis guiado por pasos
data/catalogo.json    lista de temas
data/roscos/*.json
data/preguntas/*.json
data/clasificar/*.json
data/pares/*.json
data/analisis/*.json
scorm/empaquetar.py   genera los .zip SCORM
scorm/puente.html     página de los paquetes enlazados (pasa la nota a Moodle)
tools/validar.py      valida los JSON de data/
```

## Privacidad y accesibilidad

- Sin analítica, sin cookies, sin fuentes externas (se usan las del sistema), sin formularios externos.
- Solo se guarda en el dispositivo: la preferencia de sonido, la configuración del modo clase y la
  mejor puntuación de cada tema.
- Sonidos opcionales, apagados por defecto (botón en la cabecera).
- Aciertos y fallos se indican con color, icono y texto, y se anuncian a los lectores de pantalla.
- Se respeta la preferencia del sistema de «reducir movimiento».
