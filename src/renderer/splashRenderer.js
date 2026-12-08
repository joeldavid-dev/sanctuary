// Variables CSS de los colores predominantes y la configuración de la que salen
const DOMINANT_COLOR_VARS = [
    ['--app_light', 'appDominantLight'],
    ['--app_light_translucent', 'appDominantLightTranslucent'],
    ['--app_light_overlay_ui', 'appDominantLightOverlayUi'],
    ['--app_dark', 'appDominantDark'],
    ['--app_dark_translucent', 'appDominantDarkTranslucent'],
    ['--app_dark_overlay_ui', 'appDominantDarkOverlayUi'],
];

document.addEventListener('DOMContentLoaded', async () => {
    const constants = await window.sanctuaryAPI.getConstants();

    async function applySettings() {
        // Obtener configuraciones a utilizar
        const colorStyle = await window.sanctuaryAPI.getSetting('colorStyle');

        // Aplicar tema si es estático o generado
        if (colorStyle === "generate") {
            const appContrastLight = await window.sanctuaryAPI.getSetting('appContrastLight');
            const appContrastDark = await window.sanctuaryAPI.getSetting('appContrastDark');
            // Cambiar los colores de contraste
            document.documentElement.style.setProperty('--app_contrast_light', appContrastLight);
            document.documentElement.style.setProperty('--app_contrast_dark', appContrastDark);
            // Con el tema colorido, los colores claro y oscuro de la app (y sus variantes
            // translúcidas) toman los colores predominantes del fondo. Sin él, se dejan
            // los valores de la hoja de estilos.
            const colorfulTheme = await window.sanctuaryAPI.getSetting('colorfulTheme');
            for (const [cssVar, settingKey] of DOMINANT_COLOR_VARS) {
                if (colorfulTheme) {
                    const value = await window.sanctuaryAPI.getSetting(settingKey);
                    document.documentElement.style.setProperty(cssVar, value);
                } else {
                    document.documentElement.style.removeProperty(cssVar);
                }
            }
        } else {
            document.documentElement.style.setProperty('--app_light', constants[colorStyle].app_light);
            document.documentElement.style.setProperty('--app_light_translucent', constants[colorStyle].app_light_translucent);
            document.documentElement.style.setProperty('--app_light_overlay_ui', constants[colorStyle].app_light_overlay_ui);
            document.documentElement.style.setProperty('--app_dark', constants[colorStyle].app_dark);
            document.documentElement.style.setProperty('--app_dark_translucent', constants[colorStyle].app_dark_translucent);
            document.documentElement.style.setProperty('--app_dark_overlay_ui', constants[colorStyle].app_dark_overlay_ui);
            document.documentElement.style.setProperty('--app_contrast_light', constants[colorStyle].app_contrast_light);
            document.documentElement.style.setProperty('--app_contrast_dark', constants[colorStyle].app_contrast_dark);
        }
    }

    // Acciones iniciales ========================================================================
    await applySettings();
});