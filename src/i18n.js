// Texts come from _locales/<lang>/messages.json; the browser picks the language.
export const msg = (key, substitutions) => chrome.i18n.getMessage(key, substitutions);

// Fills elements marked with data-i18n (text) and data-i18n-placeholder.
document.documentElement.lang = chrome.i18n.getUILanguage();
for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = msg(el.dataset.i18n);
for (const el of document.querySelectorAll("[data-i18n-placeholder]")) el.placeholder = msg(el.dataset.i18nPlaceholder);
