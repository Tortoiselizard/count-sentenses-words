const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);

if (args.length < 2) {
    console.log("Uso: node app.js <archivos_csv...> --palabras <archivos_txt...>");
    process.exit(1);
}

/**
 * Función mejorada para parsear toda la línea CSV respetando comillas y separando las columnas.
 */
function parseCSVLine(linea) {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < linea.length; i++) {
        const char = linea[i];
        if (char === '"') {
            if (inQuotes && linea[i + 1] === '"') {
                current += '"';
                i++; // saltar la comilla escapada
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current.trim());
    return result;
}

function normalizarTexto(txt) {
    return (txt || "")
        .replace(/\\/g, "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Normaliza el formato "palabra: significado" quitando espacios extra alrededor de los dos puntos
 * para que las comparaciones sean exactas.
 */
function normalizarPar(txt) {
    return normalizarTexto(txt).replace(/\s*:\s*/g, ':');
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
        console.log("Ejemplo: node app.js \"oraciones dia 4 de vocabularion ronda 1.csv\" --palabras ronda1.txt");
        process.exit(1);
    }

    let vocabulario = [];
    let conteoPalabras = {};

    // 1) Cargar palabras y significados desde los txt
    rutasPalabras.forEach(ruta => {
        try {
            const contenido = fs.readFileSync(ruta, 'utf8');
            const lineas = contenido.split(/\r?\n/);

            lineas.forEach(linea => {
                const limpia = linea.trim();
                // Ignorar comentarios, metadatos y etiquetas source
                if (!limpia || limpia.startsWith('#') || limpia.startsWith('[source')) return;

                // Separar palabra y significado basándonos en los dos puntos
                const partes = limpia.split(':');
                if (partes.length >= 2) {
                    const word = normalizarTexto(partes[0]);
                    const meaning = normalizarTexto(partes.slice(1).join(':'));
                    const raw = normalizarPar(limpia); // Ej: "have:tener"

                    // Evitar duplicados exactos en la lista total
                    if (!vocabulario.find(v => v.raw === raw)) {
                        vocabulario.push({ word, meaning, raw, used: false });
                        conteoPalabras[word] = (conteoPalabras[word] || 0) + 1;
                    }
                } else {
                    // Soporte de compatibilidad si alguna línea no tiene ":"
                    const word = normalizarTexto(limpia);
                    if (!vocabulario.find(v => v.word === word && !v.meaning)) {
                        vocabulario.push({ word, meaning: null, raw: word, used: false });
                        conteoPalabras[word] = (conteoPalabras[word] || 0) + 1;
                    }
                }
            });
        } catch (e) {
            console.error(`Error en ${ruta}: ${e.message}`);
        }
    });

    // 2) Analizar oraciones y la columna de control en los CSV
    rutasOraciones.forEach(ruta => {
        try {
            const contenido = fs.readFileSync(ruta, 'utf8');
            const lineas = contenido.split(/\r?\n/);

            lineas.forEach((linea, idx) => {
                if (!linea.trim()) return;
                
                const columnas = parseCSVLine(linea);
                if (columnas.length < 2) return; 

                const englishSentence = normalizarTexto(columnas[0]);
                
                // Saltar si es la cabecera
                if (idx === 0 && (englishSentence === "english" || englishSentence === "inglés" || englishSentence === "ingles")) return;

                // Extraemos la 4ta columna (índice 3). Si no existe, es un string vacío.
                const controlColumn = columnas.length >= 4 ? normalizarPar(columnas[3]) : "";

                // Verificamos el uso de nuestro vocabulario en esta línea
                vocabulario.forEach(item => {
                    if (item.used) return; // Si ya fue validada previamente, la saltamos

                    // A) Verificación explícita (Opción 1): ¿Está el "palabra:significado" en la 4ta columna?
                    if (controlColumn.includes(item.raw)) {
                        item.used = true;
                        return;
                    }

                    // B) Verificación automática (Híbrida): ¿Está en inglés y es su único significado?
                    if (item.word) {
                        const escaped = item.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                        const regex = new RegExp(`\\b${escaped}\\b`, 'i');
                        
                        if (regex.test(englishSentence)) {
                            // Si solo tiene 1 significado en el .txt, asumimos que es correcto automáticamente.
                            // Si tiene >1 (ej. "have"), se ignora aquí y esperará a ser validada por el paso "A" arriba.
                            if (conteoPalabras[item.word] === 1) {
                                item.used = true;
                            }
                        }
                    }
                });
            });
        } catch (e) {
            console.error(`Error en ${ruta}: ${e.message}`);
        }
    });

    // 3) Mostrar resultados finales
    const noUsadas = vocabulario.filter(v => !v.used);

    console.log("\n" + "=".repeat(50));
    console.log(`ORACIONES: ${rutasOraciones.length} archivo(s)`);
    console.log(`PALABRAS:  ${rutasPalabras.length} archivo(s)`);
    console.log(`TOTAL A VERIFICAR: ${vocabulario.length} significados`);
    console.log("=".repeat(50));
    console.log(`\nSIGNIFICADOS NO USADOS O SIN ESPECIFICAR (${noUsadas.length}):`);
    console.log("-".repeat(50));

    if (noUsadas.length > 0) {
        noUsadas.forEach(v => {
            if (conteoPalabras[v.word] > 1) {
                console.log(`${v.raw.replace(':', ': ')}  <-- (Debes declararla en la 4ta columna de tu CSV)`);
            } else {
                console.log(v.raw.replace(':', ': '));
            }
        });
    } else {
        console.log("🎉 ¡Enhorabuena! Todos los significados están aplicados correctamente.");
    }

    const archivoSalida = 'wordsMissing.txt'

    const streamWords = fs.createWriteStream(archivoSalida)

    noUsadas.map(({ raw }) => {
        const [english, spanish] = raw.split(':')
        streamWords.write(`${english}: ${spanish}\n`);
    })

    streamWords.end()
    streamWords.on('finish', () => {
        console.log(`Proceso completado. Se ha creado el archivo "${archivoSalida}" con el formato solicitado.`)
    })
}

procesarArchivos();
