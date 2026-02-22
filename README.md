# Analizador de palabras no usadas

Este script (`analizador_arreglado.js`) analiza si las palabras contenidas en uno o varios archivos `.txt` **no aparecen** en ninguna de las oraciones en inglés contenidas en uno o varios archivos `.csv`.

Es útil para verificar vocabulario pendiente de usar en ejercicios, rondas de práctica o revisiones de contenido.

---

## 📦 Requisitos

- **Node.js** versión 14 o superior
- Archivos de entrada:
  - Uno o más archivos `.csv` con oraciones en inglés
  - Uno o más archivos `.txt` con palabras o frases (una por línea)

---

## 📁 Formato de los archivos

### CSV de oraciones
- El **primer campo de cada fila** debe contener la oración en inglés.
- Soporta:
  - Campos entre comillas
  - Comas dentro de comillas
- La primera fila puede ser un encabezado (`English`, `Inglés`, etc.), el script la ignora automáticamente.

Ejemplo:
```csv
English,Spanish
"I like apples","Me gustan las manzanas"
"She runs fast","Ella corre rápido"
```

---

### TXT de palabras
- Una palabra o frase por línea.
- Se ignoran:
  - Líneas vacías
  - Líneas que comiencen con `#`
  - Líneas que comiencen con `[source`

Ejemplo:
```txt
apple
run
jump
take off
```

---

## ▶️ Uso

Desde la terminal, ejecuta:

```bash
node analizador_arreglado.js <archivos_csv...> --palabras <archivos_txt...>
```

### Ejemplo básico

```bash
node analizador_arreglado.js "oraciones dia 7.csv" --palabras ronda4.txt
```

### Ejemplo con múltiples archivos

```bash
node analizador_arreglado.js dia7.csv dia8.csv --palabras ronda4.txt ronda5.txt
```

---

## 🔍 Qué hace el script

1. Lee todas las oraciones en inglés desde los CSV (solo el primer campo).
2. Normaliza el texto:
   - Minúsculas
   - Elimina backslashes residuales
   - Espacios consistentes
3. Lee todas las palabras/frases de los TXT.
4. Verifica **coincidencias exactas** (no parciales).
   - `run` **no** coincide con `running`
5. Muestra en consola las palabras que **no fueron usadas**.

---

## 📤 Salida esperada

Ejemplo:

```txt
========================================
ORACIONES: 1 archivo(s)
PALABRAS:  1 archivo(s)
TOTAL A VERIFICAR: 42
========================================

PALABRAS NO USADAS EN LAS ORACIONES (5):
----------------------------------------
jump
take off
slowly
above
behind
```

Si todas las palabras aparecen:

```txt
🎉 ¡Enhorabuena! Todas las palabras están en las oraciones.
```

---

## 🛠 Notas técnicas

- El script maneja correctamente CSV con comillas y comas internas.
- Las búsquedas usan límites de palabra (`\b`) para evitar falsos positivos.
- Funciona tanto con palabras individuales como con frases cortas.

---

## 🧠 Sugerencias

- Si una frase no se detecta, revisa:
  - Espacios extra
  - Diferencias de puntuación
- Para análisis más flexibles (stemming o plurales), el script puede extenderse fácilmente.

---

## 📄 Licencia

Uso interno / educativo.
