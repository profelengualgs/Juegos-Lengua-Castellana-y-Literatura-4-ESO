# Juegos de repaso · Lengua Castellana y Literatura 4.º ESO

Proyecto de la profesora Laura García (IES Gloria Fuertes, Alcobendas · grupo 4.º D, curso 2026/2027).
Colección de juegos web para que el alumnado repase la materia desde el móvil o el ordenador, con un
segundo modo para jugar en clase por equipos con el proyector.

## Principios

- **Sitio estático publicado en GitHub Pages.** HTML + CSS + JavaScript sin framework y sin paso de
  compilación, servido desde `https://<usuario>.github.io/<repo>/`. Para probar en local, levantar
  un servidor sencillo (`python3 -m http.server`): abriendo `index.html` con doble clic los JSON no cargan.
- **Móvil primero.** Botones grandes (mín. 44 px), nada que dependa del ratón, teclado en pantalla sin
  tapar la pregunta, orientación vertical. En ordenador, centrado y con ancho máximo.
- **Todo en español**, con tildes, ñ y signos de apertura (¿ ¡).
- **Contenido separado del código.** Las preguntas viven en ficheros JSON dentro de `data/`. Añadir un
  tema nuevo (Realismo, oraciones adjetivas…) debe consistir solo en añadir un JSON y registrarlo en
  `data/catalogo.json`. Nunca escribir preguntas dentro del código.
- **Privacidad.** La versión de GitHub no envía datos a ningún sitio: sin analítica, sin cookies de
  terceros, sin formularios externos, sin fuentes de Google (usar fuentes del sistema o alojadas en el repo).
  El progreso se guarda solo en `localStorage` del dispositivo (envuelto en try/catch).
- **Accesible.** Contraste AA, foco visible, `aria-live` para aciertos/fallos, no depender solo del color
  (acierto/fallo también con icono y texto).
- **Corrección tolerante** en respuestas escritas: ignorar mayúsculas, tildes, espacios sobrantes y
  artículos iniciales («el», «la», «los», «las»), y aceptar las variantes de `aceptadas`. La ñ sí cuenta.
- Tras cada fallo, mostrar la respuesta correcta y la `explicacion` o el `ejemplo` si existen: el objetivo es aprender.

## Estructura del repositorio

```
index.html                  menú principal: elegir juego → elegir tema → elegir modo
css/estilos.css
js/
  comun.js                  carga de JSON, normalización de respuestas, sonido opcional, localStorage
  menu.js                   menú principal y navegación por la URL
  preguntas.js              piezas compartidas: bancos → preguntas, pregunta del alumno, resumen, equipos
  rosco.js
  ruleta.js
  panel.js
  test.js
  clasificar.js
  pares-minimos.js
  analisis.js
  texto.js
  scorm.js                  envoltorio SCORM 1.2 (solo se activa si encuentra la API de Moodle)
data/
  catalogo.json             lista de bancos: id, título, tipo de juego, bloque, evaluación, ruta
  roscos/*.json
  preguntas/*.json          bancos de test / ruleta
  clasificar/*.json
  pares/*.json
  analisis/*.json
  textos/*.json
scorm/
  empaquetar.py             genera un .zip SCORM 1.2 por juego + banco (enlazado por defecto, o --completo)
  puente.html               plantilla del paquete enlazado
tools/
  validar.py                valida todos los JSON de data/
verificar.html              comprobar códigos de resultado
README.md                   instrucciones para la profesora (cómo añadir preguntas, cómo publicar)
```

## Dos modos para cada juego

1. **Modo alumno** (por defecto). Individual, con niveles, cronómetro opcional, puntuación final,
   repaso de fallos al terminar y botón «Repetir solo lo que fallé». Al acabar muestra un
   **código de resultado** (ver más abajo).
2. **Modo clase** (`?modo=clase` o botón en el menú). Pensado para proyector: tipografía muy grande,
   de 2 a 6 equipos con nombre y color, marcador siempre visible y temporizador configurable. La
   **profesora valida en voz alta** con los botones «Acierto» / «Fallo» / «Pasapalabra»: no hace falta
   que nadie escriba. Atajos de teclado: `A` acierto, `F` fallo, `P` pasar, `Espacio` girar o siguiente.

## Juegos

### Fase 1 (empezar por aquí)

**Rosco** (`data/roscos/`). Círculo de letras al estilo concurso de la tele, sin marcas ni logos de ningún
programa. Cada letra tiene tipo «Empieza por» o «Contiene», una definición y la respuesta. Si el banco
tiene varias pistas para una letra, se elige una al azar en cada partida, para que no se lo aprendan.
Las letras sin pista se muestran apagadas y se saltan.
- Alumno: rosco individual. Las letras pasadas vuelven en la siguiente vuelta. El tiempo se calcula
  por letra activa, para que los roscos incompletos sean justos. Hay tres niveles a elegir al empezar:
  **Tranquilo** (12 s por letra ≈ 5 min), **Normal** (10 s por letra ≈ 4 min, por defecto) y
  **Reto** (6 s por letra ≈ 2 min 30 s). En SCORM, siempre Normal. El reloj se para mientras se
  muestra la corrección de un fallo. Al final, lista de aciertos, fallos y pendientes con su respuesta.
- Clase: dos roscos enfrentados (equipo A y B), con 3 minutos por equipo por defecto (configurable
  de 2 a 5); al contestar en voz alta van más rápido que escribiendo. El equipo sigue mientras acierta; al fallar o pasar,
  el turno cambia y su reloj se para. Gana quien más acierte; en empate, quien menos falle.

**Ruleta**. Rueda animada (canvas o SVG) con sectores de temas (los bancos que elija la profesora) más
casillas especiales: «Doble», «Pierde turno», «Comodín» (se guarda y anula un fallo) y «Robar»
(si acierta, quita puntos a otro equipo). Al caer en un tema sale una pregunta de ese banco: sirve
cualquier banco de `preguntas/` o de `roscos/` (en ese caso se muestra la definición). Pensada sobre
todo para el modo clase. En modo alumno, la ruleta solo decide el tema y la pregunta se responde escribiendo.

### Fase 2

**Panel de letras.** Frase oculta (título de obra, autor, verso célebre, concepto) que se descubre
letra a letra. Las vocales «cuestan» puntos. Pista opcional. Banco: `preguntas/` con `tipo: "panel"`.

**Test.** Opción múltiple (2–4 opciones) con explicación del error. Banco `preguntas/*.json`.

**Clasificar.** Arrastrar o tocar elementos hacia cajas. En el móvil hay que tocar el elemento y luego la
caja, sin depender del arrastre. Usos: categorías gramaticales, valores del *se*, tipos de perífrasis,
variedades de la lengua, rasgos Ilustración / Romanticismo.

### Fase 3 (gramática fuerte)

**Pares mínimos.** Dos oraciones casi iguales. El alumno elige qué función sintáctica cambia y cuál es
en cada una (p. ej. CD / C. de régimen, CC de lugar / complemento locativo argumental, atributo /
C. predicativo). Formato como en el primer parcial de la profesora.

**Análisis guiado.** Oración segmentada en palabras. Decisión de la profesora (dic. 2026): nada de marcar
inicio y fin, que resultaba lioso. En cada oración se resalta, una cada vez, cada proposición y cada
constituyente del banco, y el alumno elige tocando un botón el tipo de oración (coordinada, yuxtapuesta,
subordinada…) o la función sintáctica. Al terminar la oración se dibuja el análisis completo en cajas
debajo de ella, con los aciertos en verde y los fallos en rojo. Para el tipo de oración se mezclan los
tipos de todos los niveles, para que haya opciones de sobra también en «Yuxtapuestas».
Niveles: oración simple → coordinadas y yuxtapuestas → subordinadas sustantivas → (más adelante)
adjetivas o de relativo. **Las etiquetas deben salir del JSON** (`etiquetas_validas`), porque la
profesora usa su propia terminología.

### Fase 4

**Trabajo con textos** (para el comentario). Texto breve con tres retos: elegir el tema entre varias
opciones, dividir la estructura tocando los puntos de corte entre partes e identificar la tipología textual.

## Resultados: código de verificación y SCORM

- **Código de resultado (versión GitHub).** Al terminar, pedir nombre corto o número de lista, solo para el
  código y sin guardarlo en ningún servidor. Mostrar juego, banco, puntuación, fecha y hora y un código
  de 6 caracteres calculado con un hash de esos datos más una sal fija del repositorio. Añadir una página
  `verificar.html` donde la profesora mete los datos y el código para comprobarlos. Advertir en el
  README que esto disuade, pero no es seguridad real: la sal está a la vista en el código.
- **SCORM 1.2 (versión Aula Virtual EducaMadrid / Moodle).** `scorm/empaquetar.py <juego> <banco>`
  genera un zip con `imsmanifest.xml`, los ficheros necesarios y el banco elegido. `js/scorm.js` busca
  la API (`window.API` subiendo por `parent`/`opener`). Si la encuentra, envía
  `cmi.core.score.raw` (0–100), `score.min`, `score.max`, `cmi.core.lesson_status`
  (`passed` si ≥ 50 %, si no `failed`) y `cmi.core.session_time`, y hace `LMSCommit` y `LMSFinish` al salir.
  Si no la encuentra, el juego funciona igual que en GitHub. En el modo SCORM se desactiva el modo clase.
  Por defecto (enlazado) el paquete solo lleva `inicio.html` (plantilla `scorm/puente.html`), que carga la web
  de GitHub Pages en un iframe con `&scorm=puente`; el juego manda la nota con
  `postMessage({ tipo: 'juegos-lengua:nota', nota })` y la página del paquete habla con la API de Moodle.
  Así las mejoras de la web llegan solas al Aula Virtual. No cambiar los `id` de bancos ya publicados.
  `empaquetar.py menu` crea un único paquete (`?scorm=menu`) que abre el menú con todos los juegos; el
  juego manda también `juego` y `banco`, y `puente.html` pone como nota la media de la mejor nota de cada
  tema jugado (guardadas en `cmi.suspend_data` y `cmi.objectives`). Sin `masteryscore` y con estado
  `incomplete`, para que Moodle no cierre el intento y el alumno pueda seguir sumando temas.

## Formatos de datos

### Rosco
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
          "definicion": "…",
          "respuesta": "burro",
          "aceptadas": ["el burro"],
          "explicacion": "…"
        }
      ]
    }
  ]
}
```
Letras del rosco: A B C D E F G H I J L M N Ñ O P Q R S T U V X Y Z.

### Preguntas (test / ruleta / panel)
```json
{
  "id": "valores-se",
  "titulo": "Valores del se",
  "bloque": "gramatica",
  "evaluacion": 1,
  "preguntas": [
    { "tipo": "test", "enunciado": "…", "opciones": ["…", "…"], "correcta": 0, "explicacion": "…" },
    { "tipo": "abierta", "enunciado": "…", "respuesta": "…", "aceptadas": [] },
    { "tipo": "panel", "pista": "Obra de Zorrilla", "frase": "DON JUAN TENORIO" }
  ]
}
```

### Clasificar
```json
{ "id": "…", "titulo": "…", "cajas": ["Reflexivo", "Recíproco", "Pasiva refleja", "Impersonal", "…"],
  "elementos": [ { "texto": "Se venden pisos", "caja": "Pasiva refleja", "explicacion": "…" } ] }
```

### Pares mínimos
```json
{ "id": "…", "pares": [ { "a": "…", "b": "…", "segmento_a": "…", "segmento_b": "…",
  "funcion_a": "…", "funcion_b": "…", "aceptadas_b": ["…"], "opciones": ["CD", "C. régimen", "…"], "explicacion": "…" } ] }
```
`aceptadas_a` y `aceptadas_b` son opcionales: otras funciones que también cuentan como correctas cuando hay
doble lectura. Deben estar en `opciones`.

### Análisis guiado
```json
{ "id": "…", "nivel": "simple|coordinada|yuxtapuesta|sustantiva|adjetiva",
  "etiquetas_validas": ["SN Sujeto", "SV PV", "CD", "CI", "CC Lugar", "C. Locativo", "…"],
  "oraciones": [ { "texto": "…", "verbos": [2],
    "constituyentes": [ { "inicio": 0, "fin": 2, "etiqueta": "SN Sujeto" } ],
    "proposiciones": [ { "inicio": 0, "fin": 5, "tipo": "…", "nexo": [3] } ] } ] }
```
`inicio` y `fin` son índices de palabra, empezando en 0 e incluyendo los dos extremos.
Las palabras se separan por espacios (la puntuación va pegada a la palabra). `verbos` es opcional: cada verbo es
un número de palabra o, si tiene varias palabras seguidas (tiempo compuesto, pasiva), una lista: `[1, [3, 4]]`.
Si falta, cada constituyente `NV` es un verbo. En el juego, las opciones de tipo de proposición son las etiquetas
usadas como `tipo` (más las que empiezan por «Coordinada», «Yuxtapuesta» o «Sub.»); el resto son etiquetas
de constituyente.

## Diseño

Interfaz alegre pero legible, sin aspecto infantil (son de 15–16 años). Una paleta con un color por bloque
(gramática, literatura, textos), animaciones cortas al acertar y sonidos opcionales (apagados por
defecto, con un botón para activarlos). Nada de personajes ni marcas de concursos reales.

## Cómo trabajar en este repo

- Antes de dar algo por terminado, probarlo en el móvil (viewport de 375 px) y en el modo clase a 1920×1080.
- Validar todos los JSON de `data/` con un script (`npm test` o `python tools/validar.py`) que compruebe
  campos obligatorios, letras válidas del rosco, índices del análisis dentro de rango, etc.
- **No inventar contenidos de la materia.** Si falta un banco, crear el JSON con 2–3 ejemplos marcados
  `"revisar": true` y avisar a la profesora: ella revisa todo el contenido antes de publicarlo.
