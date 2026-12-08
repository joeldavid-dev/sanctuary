/* Este módulo se encarga del manejo de la vista de configuración.
 * Solo necesita ser llamado en un renderer cuyo html incluya un divider con el
 * ID = "main-content".
 */

import { replaceKeysInText } from '../utils/translationsUtils.js';

export async function createSettingsPage(superuser) {
    // Constantes y variables auxiliares
    const translations = await window.sanctuaryAPI.getTranslations('settings');
    const constants = await window.sanctuaryAPI.getConstants();
    const currentLanguage = await window.sanctuaryAPI.getTranslations('language-name');
    const wallpapers = constants.wallpapers;
    const currentWallpaper = await window.sanctuaryAPI.getSetting('wallpaper');
    const wallpaperMode = await window.sanctuaryAPI.getSetting('wallpaperMode');
    const customWallpaperPath = await window.sanctuaryAPI.getSetting('customWallpaperPath');
    const customWallpaperName = await window.sanctuaryAPI.getSetting('customWallpaperName');
    const customWallpaperType = await window.sanctuaryAPI.getSetting('customWallpaperType');
    const runInBackground = await window.sanctuaryAPI.getSetting('runInBackground');
    const colorfulTheme = await window.sanctuaryAPI.getSetting('colorfulTheme');
    const paths = (await window.sanctuaryAPI.getPaths());

    // Elementos HTML ya existentes que se usarán
    const settingsArea = document.getElementById('settings-area');

    // Insertar el esqueleto HTML
    settingsArea.innerHTML = getSettingsHTML(translations, constants, superuser);

    // Elementos insertados
    const profileInitial = document.getElementById('profile-initial');
    const profileName = document.getElementById('profile-name');
    const chooseLanguageBtn = document.getElementById('choose-language');
    const wallpaperOptionsArea = document.getElementById('wallpaper-options-area');
    const motionSwitch = document.getElementById('motion-toggle-input');
    const motionSwitchArea = document.getElementById('motion-switch-area');
    const backgroundSwitch = document.getElementById('background-toggle-input');
    const colorfulThemeSwitch = document.getElementById('colorful-theme-toggle-input');

    // Llenar los datos del perfil
    profileInitial.textContent = superuser.name.charAt(0).toUpperCase();
    profileName.textContent = superuser.name;

    // Llenar el botón de selección de idioma
    if (await window.sanctuaryAPI.getSetting('language') === 'system') {
        chooseLanguageBtn.insertAdjacentText('afterbegin', translations['system-default']);
    } else
        chooseLanguageBtn.insertAdjacentText('afterbegin', currentLanguage);

    // Llenar las opciones de fondo de pantalla
    wallpapers.forEach(element => {
        const wallpaperRadio = getWallpaperRadioHTML(element.name);
        if (element.name === currentWallpaper) {
            wallpaperRadio.querySelector('input').checked = true;
        }
        wallpaperOptionsArea.appendChild(wallpaperRadio);
    });

    // Opción de fondo de pantalla personalizado
    if (customWallpaperPath !== 'none' && customWallpaperName !== 'none' && customWallpaperType !== 'none') {
        const thumbnailPath = (customWallpaperType === 'image') ? customWallpaperPath : paths.imageCachePath + '/' + customWallpaperName + '.png';
        wallpaperOptionsArea.appendChild(getCustomWallpaperHTML(thumbnailPath));
        // Seleccionar si es el actual
        if (currentWallpaper === 'custom') {
            document.getElementById('custom-radio').checked = true;
        }
    }

    wallpaperOptionsArea.appendChild(getCustomWallpaperBtnHTML());


    // Configurar el estado inicial del switch de motion
    if (currentWallpaper !== 'custom') {
        const motionBackground = wallpaperMode === 'video' ? true : false;
        motionSwitch.checked = motionBackground;
    }
    else {
        motionSwitchArea.style.display = 'none';
    }

    // Configurar el estado inicial del switch de ejecución en segundo plano
    backgroundSwitch.checked = runInBackground;

    // Configurar el estado inicial del switch de tema colorido
    colorfulThemeSwitch.checked = colorfulTheme;
};

function getSettingsHTML(translations, constants) {
    return `
        <div class="vertical-flex big-spaced settings-width">
            <div class="vertical-elem-area centered">
                <div class="profile-pic-container">
                    <p id="profile-initial" class="expresive-text"></p>
                </div>
                <p id="profile-name" class="expresive-text ultra-text"></p>
            </div>

            <div class="div-options vertical-elem-area narrow-padding external-radius-1">
                <button id="edit-ID" class="option-btn radius-1 left-text horizontal-flex centered spaced">
                    ${translations['edit-ID']}
                    <span class="svg-icon mini-icon icon-edit-2"></span>
                </button>
                <button id="edit-password" class="option-btn radius-1 left-text horizontal-flex centered spaced">
                    ${translations['edit-password']}
                    <span class="svg-icon mini-icon icon-edit-3"></span>
                </button>
                
                <button id="export-data" class="option-btn radius-1 left-text horizontal-flex centered spaced">
                    ${translations['export-data']}
                    <span class="svg-icon mini-icon icon-download"></span>
                </button>

                <button id="delete-ID" class="option-btn-warning radius-1 left-text horizontal-flex centered spaced">
                    ${translations['delete-ID']}
                    <span class="svg-icon mini-icon icon-trash-2"></span>
                </button>
            </div>

            <div class="vertical-elem-area">
                <h3>${translations['language']}</h3>
                <div class="div-options vertical-elem-area narrow-padding external-radius-1">
                    <div class="horizontal-flex centered spaced minimal-margin-left-right">
                        <p>${translations['app-language']}</p>
                        <div class="horizontal-elem-area centered">
                            <button id="choose-language" class="option-btn radius-1 left-text horizontal-elem-area centered">
                                <span class="svg-icon mini-icon icon-chevron-down"></span>
                            </button>
                            <span class="svg-icon mini-icon icon-globe"></span>
                        </div>
                    </div>
                </div>
            </div>

            <div class="vertical-elem-area">
                <h3>${translations['customization']}</h3>
                <div class="div-options vertical-elem-area narrow-padding external-radius-1">
                    <p class="minimal-margin-left-right">${translations['lock-wallpaper']}</p>
                    <div id="wallpaper-options-area" class="elements-container minimal-spaced"></div>
                    <div id="motion-switch-area" class="horizontal-flex centered spaced minimal-margin-left-right">
                        <p>${translations['background-motion']}</p>
                        <label class="switch">
                            <input type="checkbox" id="motion-toggle-input">
                            <span class="slider"></span>
                        </label>
                    </div>
                    <p class="minimum-text centered-text">${translations['background-motion-info']}</p>
                    <div class="horizontal-flex centered spaced minimal-margin-left-right">
                        <p>${translations['colorful-theme']}</p>
                        <label class="switch">
                            <input type="checkbox" id="colorful-theme-toggle-input">
                            <span class="slider"></span>
                        </label>
                    </div>
                </div>
            </div>

            <div class="vertical-elem-area">
                <h3>${translations['general']}</h3>
                <div class="div-options vertical-elem-area narrow-padding external-radius-1">
                    <div class="horizontal-flex centered spaced minimal-margin-left-right">
                        <p>${translations['run-in-background']}</p>
                        <label class="switch">
                            <input type="checkbox" id="background-toggle-input">
                            <span class="slider"></span>
                        </label>
                    </div>
                    <p class="minimum-text centered-text">${translations['run-in-background-info']}</p>
                </div>
            </div>

            <div class="vertical-elem-area">
                <h3>${translations['about']}</h3>
                <div class="div-options vertical-elem-area narrow-padding external-radius-1">
                    <button id="view-info-about" class="option-btn radius-1 left-text horizontal-flex centered spaced">
                        ${replaceKeysInText(translations['view-info-about'], { 'appName': constants.about.appName })}
                        <img src="../assets/ico/sanctuary-mini.png" class="mini-icon">
                    </button>

                    <button id="view-license" class="option-btn radius-1 left-text horizontal-flex centered spaced">
                        ${translations['view-license']}
                        <span class="svg-icon mini-icon icon-file-text"></span>
                    </button>
                </div>
            </div>
        </div>
    `;
}

function getWallpaperRadioHTML(img) {
    const wallpaperRadioBody = document.createElement('label');
    wallpaperRadioBody.classList.add('transparent-radio', 'external-radius-1', 'nano-padding');

    wallpaperRadioBody.innerHTML = `
        <img src="../assets/thumbnail/${img}.jpg" class="wallpaper-icon external-radius-1">
        <input type="radio" name="settings-wallpaper-option" id="${img}-radio" value="${img}">
    `;
    return wallpaperRadioBody;
}

function getCustomWallpaperHTML(imgPath) {
    const customWallpaperRadioBody = document.createElement('label');
    customWallpaperRadioBody.classList.add('transparent-radio', 'external-radius-1', 'nano-padding');

    customWallpaperRadioBody.innerHTML = `
        <img src="${imgPath}" class="wallpaper-icon external-radius-1">
        <input type="radio" name="settings-wallpaper-option" id="custom-radio" value="custom">
    `;
    return customWallpaperRadioBody;
}

function getCustomWallpaperBtnHTML() {
    const customWallpaperBody = document.createElement('button');
    customWallpaperBody.id = 'custom-wallpaper-btn';
    customWallpaperBody.classList.add('option-btn', 'external-radius-1', 'nano-margin', 'wallpaper-icon', 'radius-1');

    customWallpaperBody.innerHTML = `
        <span class="svg-icon normal-icon icon-plus"></span>
    `;
    return customWallpaperBody;
}