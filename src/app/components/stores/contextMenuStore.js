import { writable } from "svelte/store";

function getInitialSetting(key, fallback) {
    try {
        const raw = localStorage.getItem("guiSettings");
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed[key] === "number") {
                return parsed[key];
            }
        }
    } catch (e) {}
    return fallback;
}

// Состояние ленты Главной страницы (по умолчанию: 1 - «Последние»)
export const homeFeedType = writable(getInitialSetting("defaultHomeFeed", 1));
export const showFeedSettingsModal = writable(false);

// Состояние категорий раздела «Закладки» (по умолчанию: 1 - «Смотрю»)
// 0: Избранное, 1: Смотрю, 2: В планах, 3: Просмотрено, 4: Отложено, 5: Брошено
export const bookmarksType = writable(getInitialSetting("defaultBookmarksCategory", 1));

// Состояние сортировки раздела «Закладки» (по умолчанию: 1 - «По дате: сначала новые»)
// 1: По дате добавления (сначала новые), 2: По дате (сначала старые), 5: A-Z, 6: Z-A, 3: По году (новые), 4: По году (старые)
export const bookmarksSort = writable(getInitialSetting("defaultBookmarksSort", 1));

// Состояние сортировки раздела «Коллекции»
// 0: В закладках, 1: Лидеры рейтинга, 2: Популярные за год, 3: Популярные за сезон, 4: Популярные за неделю, 5: Недавно добавленные, 6: Случайные
export const collectionsSort = writable(4);

// Количество тайтлов в активной категории закладок
export const bookmarksTotalCount = writable(null);

// Количество скачанных тайтлов в разделе «Загрузки»
export const offlineTotalCount = writable(null);
