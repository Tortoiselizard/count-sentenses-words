const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);

if (args.length < 2) {
    console.log("Uso: node app.js <archivos_csv...> --palabras <archivos_txt...>");
    process.exit(1);
}

/**
 * Extrae el primer campo de una línea CSV de forma razonablemente robusta:
 * - Soporta campos con comas entre comillas.
 * - Soporta comillas escapadas como "" dentro de un campo entre comillas.
 * - Devuelve el campo ya descomillado.
 */
function obtenerPrimerCampoCSV(linea) {
    if (!linea) return null;

    // Ignora líneas vacías
    const raw = linea.trim();
    if (!raw) return null;

    // Captura: primer campo = "...." (con "" adentro)  o  hasta primera coma
    const m = raw.match(/^("([^"]|"")*"|[^,]*)(?:,|$)/);
    if (!m) return null;

    let campo = m[1].trim();

    // Quita comillas externas si existen y normaliza "" -> "
    if (campo.startsWith('"') && campo.endsWith('"')) {
        campo = campo.slice(1, -1).replace(/""/g, '"');
    }

    return campo;
}

/**
 * Normaliza texto:
 * - pasa a minúsculas
 * - remueve backslashes residuales (por escapes)
 * - colapsa espacios
 */
function normalizarTexto(txt) {
    return (txt || "")
        .replace(/\\/g, "")   // ← corrección del bug: regex de backslash
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

function procesarArchivos() {
    let modo = 'oraciones';
    const rutasOraciones = [];
    const rutasPalabras = [];

    args.forEach(arg => {
        if (arg === '--palabras') {
            modo = 'palabras';
            return;
        }
        if (modo === 'oraciones') rutasOraciones.push(arg);
        else rutasPalabras.push(arg);
    });

    if (rutasOraciones.length === 0 || rutasPalabras.length === 0) {
        console.log("Uso: node app.js <archivos_csv...> --palabras <archivos_txt...>");
        console.log("Ejemplo: node app.js \"oraciones dia 7.csv\" --palabras ronda4.txt");
        process.exit(1);
    }

    let textoCompletoIngles = "";
    let listaTotalPalabras = [];

    // 1) Cargar oraciones (tomando el primer campo del CSV como inglés)
    rutasOraciones.forEach(ruta => {
        try {
            const contenido = fs.readFileSync(ruta, 'utf8');

            // Soporta saltos de línea Windows y Unix
            const lineas = contenido.split(/\r?\n/);

            lineas.forEach((linea, idx) => {
                const primerCampo = obtenerPrimerCampoCSV(linea);
                if (primerCampo === null) return;

                // Si es header típico, lo ignoramos
                // (evita que "English" / "Inglés" se considere oración)
                const header = normalizarTexto(primerCampo);
                if (idx === 0 && (header === "english" || header === "inglés" || header === "ingles")) return;

                const limpia = normalizarTexto(primerCampo);
                if (limpia) textoCompletoIngles += " " + limpia;
            });
        } catch (e) {
            console.error(`Error en ${ruta}: ${e.message}`);
        }
    });

    // 2) Cargar palabras (una por línea)
    rutasPalabras.forEach(ruta => {
        try {
            const contenido = fs.readFileSync(ruta, 'utf8');
            const palabras = contenido
                .split(/\r?\n/)
                .map(p => p.trim().toLowerCase())
                // Filtramos comentarios, metadatos y etiquetas de fuente
                .filter(p => p && !p.startsWith('#') && !p.startsWith('[source'));

            // Unificamos evitando duplicados
            listaTotalPalabras = [...new Set([...listaTotalPalabras, ...palabras])];
        } catch (e) {
            console.error(`Error en ${ruta}: ${e.message}`);
        }
    });

    // 3) Comparación (palabra/frase exacta)
    const noUsadas = listaTotalPalabras.filter(palabra => {
        const p = (palabra || "").trim();
        if (!p) return false;

        // Escapamos por si contiene caracteres especiales de regex
        const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

        // \b busca coincidencia exacta para palabras; para frases funciona bien en la mayoría de casos.
        // Ej: "keep" no activará "keeping" (pero sí "keep.")
        const regex = new RegExp(`\\b${escaped}\\b`, 'i');
        return !regex.test(textoCompletoIngles);
    });

    console.log("\n" + "=".repeat(40));
    console.log(`ORACIONES: ${rutasOraciones.length} archivo(s)`);
    console.log(`PALABRAS:  ${rutasPalabras.length} archivo(s)`);
    console.log(`TOTAL A VERIFICAR: ${listaTotalPalabras.length}`);
    console.log("=".repeat(40));
    console.log(`\nPALABRAS NO USADAS EN LAS ORACIONES (${noUsadas.length}):`);
    console.log("-".repeat(40));

    if (noUsadas.length > 0) {
        console.log(noUsadas.join('\n'));
    } else {
        console.log("🎉 ¡Enhorabuena! Todas las palabras están en las oraciones.");
    }
}

procesarArchivos();
