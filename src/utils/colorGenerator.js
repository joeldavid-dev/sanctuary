/*
 * Este modulo obtiene una imagen HTML y retorna el color predominante. Se encarga
 * de todo el procesamiento de colores de la aplicación.
 */
const fs = require('fs');
const ffmpeg = require("fluent-ffmpeg");
const path = require('path');
const { app } = require('electron');
const { PNG } = require("pngjs");
const jpeg = require("jpeg-js");

const isDev = !app.isPackaged;
const ffmpegStaticPath = require('ffmpeg-static');
let ffmpegPathFinal = ffmpegStaticPath;

if (!isDev) {
    // En producción, ajustar la ruta de ffmpeg
    const exe = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
    ffmpegPathFinal = path.join(process.resourcesPath, 'app.asar.unpacked', 'node_modules', 'ffmpeg-static', exe);
}
ffmpeg.setFfmpegPath(ffmpegPathFinal);

async function generateColorPalette(fileName, imageCachePath, filePath = null, fileType = 'image', customName = null) {
    let finalImgPath;

    if (fileName === 'custom') {
        if (fileType === 'image') {
            // Si es una imagen personalizada, utiliza la fuente original.
            finalImgPath = filePath;
        } else {
            // Si es un video personalizado, obtiene un frame del video y lo guarda
            // en la carpeta de imagenes temporales.
            finalImgPath = path.join(imageCachePath, customName + '.png');

            // Si no existe, extraer el primer frame
            if (!fs.existsSync(finalImgPath)) {
                await extractFirstFrame(filePath, finalImgPath);
            }
        }
    }
    else {
        // Si la imagen es parte del asar, copiarla a una carpeta temporal
        const imgAsarPath = path.join(__dirname, '..', 'assets', 'img', fileName + '.jpg');
        finalImgPath = path.join(imageCachePath, fileName + '.jpg');
        copyImageToCache(imgAsarPath, finalImgPath);
    }

    // Extracción de los colores de la imagen
    const { sortedColors, totalCount } = getColorFrequencies(finalImgPath);
    const dominantColor = getDominantColor(sortedColors);
    const secondaryColor = getSecondaryColor(sortedColors, totalCount, dominantColor);

    // Los colores predominantes salen del color dominante y los de contraste del
    // segundo color más presente. Cada uno se lleva a un rango de luminancia
    // percibida; si el color ya está dentro del rango, se conserva tal cual.
    const dominantDark = fitLuminance(dominantColor, 0.05, 0.10, 0.6);
    const dominantLight = fitLuminance(dominantColor, 0.93, 0.95, 0.6);

    const palette = {
        // Color predominante oscuro: para usar como fondo en modo oscuro
        appDominantDark: toRgbString(dominantDark),
        appDominantDarkTranslucent: toRgbaString(dominantDark, 0.6),
        appDominantDarkOverlayUi: toRgbaString(dominantDark, 0.8),
        // Color predominante claro: para usar como fondo en modo claro
        appDominantLight: toRgbString(dominantLight),
        appDominantLightTranslucent: toRgbaString(dominantLight, 0.6),
        appDominantLightOverlayUi: toRgbaString(dominantLight, 0.8),
        // Color de contraste oscuro: visible sobre fondos claros (modo claro)
        appContrastDark: toRgbString(fitLuminance(secondaryColor, 0.25, 0.40)),
        // Color de contraste claro: visible sobre fondos oscuros (modo oscuro)
        appContrastLight: toRgbString(fitLuminance(secondaryColor, 0.65, 0.85)),
    };

    return palette;
};

function toRgbString(rgb) {
    return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

function toRgbaString(rgb, alpha) {
    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

/*
 * Ajusta la luminosidad (HSL) del color hasta que su luminancia percibida quede
 * dentro de [minLum, maxLum], conservando el tono. Opcionalmente limita la
 * saturación (útil para fondos, donde un color muy saturado resulta molesto).
 */
function fitLuminance(rgb, minLum, maxLum, maxSaturation = 1) {
    let [h, s, l] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    s = Math.min(s, maxSaturation);

    const current = perceivedLuminance(hslToRgb(h, s, l));
    if (current >= minLum && current <= maxLum) {
        return hslToRgb(h, s, l);
    }

    const target = current < minLum ? minLum : maxLum;

    // Búsqueda binaria sobre la luminosidad HSL: la luminancia percibida crece
    // de forma monótona con L para un mismo tono y saturación.
    let low = 0, high = 1;
    for (let i = 0; i < 20; i++) {
        const mid = (low + high) / 2;
        if (perceivedLuminance(hslToRgb(h, s, mid)) < target) low = mid;
        else high = mid;
    }

    return hslToRgb(h, s, (low + high) / 2);
}

function copyImageToCache(imgAsarPath, finalImgPath) {
    // Copiamos la imagen al file system real
    // Copiar solo si no existe
    if (!fs.existsSync(finalImgPath)) {
        fs.copyFileSync(imgAsarPath, finalImgPath);
    }
}

function extractFirstFrame(videoPath, outputPath) {
    return new Promise((resolve, reject) => {
        ffmpeg(videoPath)
            .on("end", () => resolve(outputPath))
            .on("error", reject)
            .screenshots({
                count: 1,
                folder: path.dirname(outputPath),
                filename: path.basename(outputPath),
                timemarks: ['0'] // primer frame
            });
    });
}

function getPixels(imagePath) {
    const buffer = fs.readFileSync(imagePath);
    const ext = path.extname(imagePath).toLowerCase();

    if (ext === ".png") {
        const png = PNG.sync.read(buffer);
        return { data: png.data, width: png.width, height: png.height };
    }

    if (ext === ".jpg" || ext === ".jpeg") {
        const jpg = jpeg.decode(buffer, { useTArray: true });
        return { data: jpg.data, width: jpg.width, height: jpg.height };
    }

    throw new Error("Formato no soportado");
}

/*
 * Cuenta cuántas veces aparece cada color (cuantizado) en la imagen y devuelve la
 * lista ordenada de más a menos frecuente, junto con el total de muestras.
 */
function getColorFrequencies(imagePath) {
    const { data } = getPixels(imagePath);
    const colorMap = new Map();
    let totalCount = 0;

    for (let i = 0; i < data.length; i += 512) { // saltar algunos pixeles para mejorar performance
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        totalCount++;

        // cuantización para agrupar colores
        const key = `${r >> 4 << 4},${g >> 4 << 4},${b >> 4 << 4}`;
        if (key !== "0,0,0" && key !== "255,255,255") // ignorar blanco y negro
            colorMap.set(key, (colorMap.get(key) || 0) + 1);
    }

    const sortedColors = Array.from(colorMap.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([key, count]) => ({ rgb: key.split(',').map(Number), count }));

    return { sortedColors, totalCount };
}

function getDominantColor(sortedColors) {
    // El color más frecuente que no sea demasiado oscuro ni demasiado claro
    for (const { rgb } of sortedColors) {
        const luminance = perceivedLuminance(rgb);
        if (luminance > 0.2 && luminance < 0.8) return rgb;
    }

    // Si no se encontró ningún color adecuado, usar el más frecuente
    return sortedColors[0].rgb;
}

// Parámetros para elegir el color secundario
const HUE_SECTORS = 12;              // sectores de 30° para agrupar tonos
const MIN_HUE_DISTANCE = 40 / 360;   // distancia mínima de tono respecto al dominante
const MIN_CHROMA = 0.15;             // descarta grises y colores casi blancos o negros
const MIN_PRESENCE = 0.03;           // el tono debe cubrir al menos el 3% de la imagen
const GRAY_DOMINANT_SATURATION = 0.15; // por debajo, el dominante se considera gris

/*
 * Busca el segundo color más dominante: el tono con más presencia en la imagen que
 * se distinga claramente del dominante. Las frecuencias se suman por sector de
 * tono, porque la cuantización reparte un mismo color en muchas celdas y la
 * segunda celda más frecuente suele ser una variación del dominante.
 * Si no hay ninguno con presencia suficiente, devuelve el dominante.
 */
function getSecondaryColor(sortedColors, totalCount, dominantColor) {
    const [dominantHue, dominantSat] = rgbToHsl(...dominantColor);
    const dominantIsGray = dominantSat < GRAY_DOMINANT_SATURATION;

    // Peso total de cada sector y su color más frecuente como representante
    const sectors = new Map();
    for (const { rgb, count } of sortedColors) {
        // Se usa el croma y no la saturación HSL: en colores muy claros u oscuros
        // la saturación HSL es alta aunque apenas tengan color, y su tono es ruido.
        const luminance = perceivedLuminance(rgb);
        if (chroma(rgb) < MIN_CHROMA || luminance < 0.15 || luminance > 0.9) continue;
        const [h] = rgbToHsl(...rgb);

        const sector = Math.floor(h * HUE_SECTORS) % HUE_SECTORS;
        const entry = sectors.get(sector);
        if (entry) entry.weight += count;
        else sectors.set(sector, { weight: count, rgb, hue: h }); // sortedColors va de más a menos frecuente
    }

    let best = null;
    for (const entry of sectors.values()) {
        if (entry.weight / totalCount < MIN_PRESENCE) continue;
        if (!dominantIsGray && hueDistance(entry.hue, dominantHue) < MIN_HUE_DISTANCE) continue;
        if (!best || entry.weight > best.weight) best = entry;
    }

    return best ? best.rgb : dominantColor;
}

function chroma(rgb) {
    // Cuánto color tiene realmente: diferencia entre el canal mayor y el menor (0 a 1)
    return (Math.max(...rgb) - Math.min(...rgb)) / 255;
}

function hueDistance(h1, h2) {
    // Distancia circular entre dos tonos en el rango [0, 1)
    const d = Math.abs(h1 - h2);
    return Math.min(d, 1 - d);
}

function perceivedLuminance(rgb) {
    // Cálculo de luminancia percibida, fórmula ITU-R BT.601
    return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
}

function rgbToHsl(r, g, b) {
    r /= 255;
    g /= 255;
    b /= 255;

    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h, s, l = (max + min) / 2;

    if (max === min) {
        h = s = 0; // Gris
    } else {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        switch (max) {
            case r: h = ((g - b) / d + (g < b ? 6 : 0)); break;
            case g: h = ((b - r) / d + 2); break;
            case b: h = ((r - g) / d + 4); break;
        }
        h /= 6;
    }

    return [h, s, l];
}

function hslToRgb(h, s, l) {
    let r, g, b;

    function hue2rgb(p, q, t) {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
    }

    if (s === 0) {
        r = g = b = l; // Gris
    } else {
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1 / 3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1 / 3);
    }

    return [
        Math.round(r * 255),
        Math.round(g * 255),
        Math.round(b * 255)
    ];
}

module.exports = { generateColorPalette };