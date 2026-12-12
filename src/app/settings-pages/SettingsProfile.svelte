<script>
    import BaseModal from "../components/modal/BaseModal.svelte";
    import ChangePasswordModal from "../components/settings/ChangePasswordModal.svelte";
    import ChangeEmailModal from "../components/settings/ChangeEmailModal.svelte";
    import AuthPlaceholder from "../pages/AuthPlaceholder.svelte";
    import NetworkErrorPlaceholder from "../components/gui/NetworkErrorPlaceholder.svelte";
    import DropdownElement from "../components/settings/DropdownElement.svelte";
    import { onMount } from "svelte";
    import { Lottie } from "lottie-svelte";
    import { userAvatarStore } from "../stores.js";
    import SliderButton from "../components/buttons/SliderButton.svelte";
    import { shikimori } from "../../lib/services/shikimori.service.js";

    let shikiConfig = shikimori.getConfig();
    let shikiConnected = shikimori.isAuthenticated();
    let shikiUser = shikimori.cachedUser;
    let shikiLoading = false;
    let shikiError = "";
    let shikiFeedback = "";
    let shikiManualCode = "";
    let shikiQueueCount = shikimori.getOfflineQueue().length;

    async function refreshShikimoriState() {
        shikiConnected = shikimori.isAuthenticated();
        shikiQueueCount = shikimori.getOfflineQueue().length;
        if (shikiConnected) {
            shikiUser = await shikimori.getCurrentUser();
        }
    }

    async function handleShikiOAuth() {
        shikiError = "";
        shikiFeedback = "";
        shikiLoading = true;
        try {
            shikimori.saveConfig(shikiConfig);
            const { user } = await shikimori.loginWithOAuth();
            shikiUser = user;
            shikiConnected = true;
            shikiQueueCount = shikimori.getOfflineQueue().length;
            shikiFeedback = "Аккаунт Shikimori успешно подключён!";
            setTimeout(() => (shikiFeedback = ""), 4000);
        } catch (err) {
            shikiError = err?.message || "Ошибка авторизации Shikimori";
        } finally {
            shikiLoading = false;
        }
    }

    async function handleShikiManualSubmit() {
        if (!shikiManualCode.trim()) return;
        shikiError = "";
        shikiFeedback = "";
        shikiLoading = true;
        try {
            shikimori.saveConfig(shikiConfig);
            const { user } = await shikimori.exchangeCodeForToken(shikiManualCode.trim());
            shikiUser = user;
            shikiConnected = true;
            shikiManualCode = "";
            shikiQueueCount = shikimori.getOfflineQueue().length;
            shikiFeedback = "Токен Shikimori получен!";
            setTimeout(() => (shikiFeedback = ""), 4000);
        } catch (err) {
            shikiError = err?.message || "Не удалось обменять код на токен";
        } finally {
            shikiLoading = false;
        }
    }

    function handleShikiDisconnect() {
        shikimori.clearSession();
        shikiConnected = false;
        shikiUser = null;
        shikiFeedback = "Профиль Shikimori отключён";
        setTimeout(() => (shikiFeedback = ""), 3000);
    }

    async function handleShikiFlushQueue() {
        shikiLoading = true;
        shikiError = "";
        try {
            const res = await shikimori.flushOfflineQueue();
            shikiQueueCount = res.remaining;
            shikiFeedback = res.flushed > 0
                ? `Синхронизировано записей: ${res.flushed}`
                : "Очередь пуста или нет сети";
            setTimeout(() => (shikiFeedback = ""), 3500);
        } catch (err) {
            shikiError = err?.message || "Ошибка синхронизации";
        } finally {
            shikiLoading = false;
        }
    }

    function toggleShikiAutoSync(val) {
        shikiConfig = shikimori.saveConfig({ autoSync: val });
    }

    function resolveToken() {
        if (window.anixApi?.client?.token) return window.anixApi.client.token;
        try {
            const raw = localStorage.getItem("user_token");
            if (!raw || raw === "null") return null;
            let parsed = JSON.parse(raw);
            if (typeof parsed === "string") {
                try {
                    parsed = JSON.parse(parsed);
                } catch (_) {}
            }
            return parsed?.token || (typeof parsed === "string" ? parsed : null);
        } catch (e) {
            console.error("[Avatar] Error resolving token:", e);
            return null;
        }
    }

    function resolveProfileId() {
        if (window.profileInfo && !(window.profileInfo instanceof Promise) && window.profileInfo.id) {
            return String(window.profileInfo.id);
        }
        try {
            const raw = localStorage.getItem("user_token");
            if (raw && raw !== "null") {
                let p = JSON.parse(raw);
                if (typeof p === "string") p = JSON.parse(p);
                if (p?.id) return String(p.id);
            }
        } catch (_) {}
        return "—";
    }

    let profileId = resolveProfileId();
    let profileSettings = window.profileSettings || { main: null, socials: null, login: null };

    let isReloading = false;
    let profileSettingsError = "";

    let userBadges = [];
    let activeBadgeId = null;
    let isLoadingBadges = false;
    let badgeFeedback = "";
    let badgeError = "";

    async function fetchUserBadges() {
        if (!resolveToken()) return;
        isLoadingBadges = true;
        try {
            const resp = await anixApi.settings.getBadges(0);
            if (resp && resp.content) {
                userBadges = resp.content;
                if (resp.profile?.badge?.id) {
                    activeBadgeId = resp.profile.badge.id;
                } else if (window.profileInfo?.badge?.id) {
                    activeBadgeId = window.profileInfo.badge.id;
                }
            }
        } catch (e) {
            console.error("[Badges] Error loading badges:", e);
        } finally {
            isLoadingBadges = false;
        }
    }

    async function handleSetBadge(badge) {
        if (activeBadgeId === badge.id) return;
        badgeFeedback = "";
        badgeError = "";
        try {
            const res = await anixApi.settings.editBadge(badge.id);
            if (res && res.code === 0) {
                activeBadgeId = badge.id;
                if (window.profileInfo) {
                    window.profileInfo.badge = badge;
                }
                badgeFeedback = `Значок «${badge.name}» успешно надет`;
                setTimeout(() => (badgeFeedback = ""), 3000);
            } else {
                badgeError = res?.message || "Не удалось надеть значок";
                setTimeout(() => (badgeError = ""), 4000);
            }
        } catch (e) {
            badgeError = e?.message || "Ошибка соединения";
            setTimeout(() => (badgeError = ""), 4000);
        }
    }

    async function handleRemoveBadge() {
        if (!activeBadgeId) return;
        badgeFeedback = "";
        badgeError = "";
        try {
            const res = await anixApi.settings.removeBadge();
            if (res && res.code === 0) {
                activeBadgeId = null;
                if (window.profileInfo) {
                    window.profileInfo.badge = null;
                }
                badgeFeedback = "Значок успешно снят";
                setTimeout(() => (badgeFeedback = ""), 3000);
            } else {
                badgeError = res?.message || "Не удалось снять значок";
                setTimeout(() => (badgeError = ""), 4000);
            }
        } catch (e) {
            badgeError = e?.message || "Ошибка соединения";
            setTimeout(() => (badgeError = ""), 4000);
        }
    }

    async function loadProfileSettingsData() {
        const token = resolveToken();
        if (!token) return;
        isReloading = true;
        profileSettingsError = "";
        try {
            const api = (typeof window !== "undefined" && window.anixApi)
                ? (typeof window.anixApi.get === "function" ? window.anixApi.get() : window.anixApi)
                : ((typeof anixApi !== "undefined") ? (typeof anixApi.get === "function" ? anixApi.get() : anixApi) : null);
            if (!api || !api.settings) {
                throw new Error("API-клиент Anixart ещё не инициализирован");
            }
            const [main, socials, login] = await Promise.all([
                api.settings.getCurrentProfileSettings(),
                api.settings.getSocial(),
                api.settings.getLoginInfo()
            ]);
            if (main && socials && login) {
                window.profileSettings = {
                    main,
                    socials,
                    login
                };
                profileSettings = window.profileSettings;
                if (main.status) {
                    currentStatus = main.status;
                    unsavedSettings.status = main.status;
                }
                if (login.login) unsavedSettings.login = login.login;
                unsavedSettings.vk_page = socials.vk_page ?? "";
                unsavedSettings.tg_page = socials.tg_page ?? "";
                unsavedSettings.discord_page = socials.discord_page ?? "";
                unsavedSettings.inst_page = socials.inst_page ?? "";
                unsavedSettings.tt_page = socials.tt_page ?? "";
                profileId = resolveProfileId();
            } else {
                profileSettingsError = "Не удалось получить настройки профиля";
            }
        } catch (err) {
            console.error("[SettingsProfile] Error loading profile settings:", err);
            profileSettingsError = err?.message || "Ошибка подключения к сети";
        } finally {
            isReloading = false;
        }
    }

    onMount(() => {
        if (resolveToken()) {
            if (!(profileSettings?.login && profileSettings?.main && profileSettings?.socials)) {
                loadProfileSettingsData();
            }
            fetchUserBadges();
        }
    });

    let currentStatus =
        profileSettings?.main?.status ??
        (typeof window.profileInfo === "object" ? (window.profileInfo?.status || window.profileInfo?.profile?.status) : "") ??
        "";

    let unsavedSettings = {
        status: currentStatus || (profileSettings?.main?.status ?? ""),
        vk_page: profileSettings?.socials?.vk_page ?? "",
        tg_page: profileSettings?.socials?.tg_page ?? "",
        discord_page: profileSettings?.socials?.discord_page ?? "",
        inst_page: profileSettings?.socials?.inst_page ?? "",
        tt_page: profileSettings?.socials?.tt_page ?? "",
        login: profileSettings?.login?.login ?? "",
    };

    $: activeStatusText = (unsavedSettings.status !== undefined && unsavedSettings.status !== null)
        ? unsavedSettings.status
        : currentStatus;

    async function handleSaveStatus() {
        const newStatus = (unsavedSettings.status ?? "");
        if (newStatus === currentStatus && !isSavingStatus) return;
        isSavingStatus = true;
        try {
            const res = await anixApi.settings.setStatus(newStatus);
            if (res && res.code === 0) {
                currentStatus = newStatus;
                if (profileSettings?.main) profileSettings.main.status = newStatus;
                if (window.profileInfo) {
                    if (typeof window.profileInfo === "object") {
                        window.profileInfo.status = newStatus;
                        if (window.profileInfo.profile) window.profileInfo.profile.status = newStatus;
                    }
                }
                savedStatusFeedback = true;
                setTimeout(() => (savedStatusFeedback = false), 2500);
            }
        } catch (e) {
            console.error("[Status Save] Error:", e);
        } finally {
            isSavingStatus = false;
        }
    }

    let isSavingLogin = false,
        isSavingStatus = false,
        isSavingSocial = false,
        savedLoginFeedback = false,
        savedStatusFeedback = false,
        savedSocialFeedback = false,
        showChangePasswordModal = false,
        showChangeEmailModal = false,
        loginError = "",
        suggestedLogins = [];

    async function handleLoginChange() {
        const newNick = (unsavedSettings.login || "").trim();
        if (!newNick || newNick === profileSettings?.login?.login) return;

        isSavingLogin = true;
        loginError = "";
        suggestedLogins = [];

        try {
            const res = await anixApi.settings.changeLogin(newNick);
            if (res && res.code === 0) {
                profileSettings.login.login = newNick;
                profileSettings.login.is_change_available = false;

                if (window.profileInfo) {
                    if (window.profileInfo.profile) window.profileInfo.profile.login = newNick;
                    window.profileInfo.login = newNick;
                }

                try {
                    const raw = localStorage.getItem("user_token");
                    if (raw) {
                        let p = JSON.parse(raw);
                        if (typeof p === "string") p = JSON.parse(p);
                        if (p) {
                            p.login = newNick;
                            localStorage.setItem("user_token", JSON.stringify(p));
                        }
                    }
                } catch (_) {}

                savedLoginFeedback = true;
                setTimeout(() => (savedLoginFeedback = false), 3500);
            } else if (res && res.code === 3) {
                loginError = `Никнейм @${newNick} уже занят в Anixart`;
                if (Array.isArray(res.suggested_logins) && res.suggested_logins.length > 0) {
                    suggestedLogins = res.suggested_logins.slice(0, 5);
                }
            } else if (res && res.code === 2) {
                loginError = "Недопустимый никнейм (допустимы английские буквы, цифры и знаки _ -)";
            } else if (res && res.code === 4) {
                loginError = "Лимит: никнейм можно менять не чаще одного раза в 30 дней";
            } else {
                loginError = res?.message || `Ошибка смены ника (код ${res?.code ?? "неизвестен"})`;
            }
        } catch (err) {
            console.error("[Login Change] Error:", err);
            loginError = err?.message || "Ошибка соединения с сервером";
        } finally {
            isSavingLogin = false;
        }
    }

    let userAvatar =
        (typeof window.profileInfo?.avatar === "object" ? window.profileInfo?.avatar?.url : window.profileInfo?.avatar) ||
        profileSettings?.main?.avatar ||
        "./assets/icons/defaultAvatar.svg";

    function refreshAvatar() {
        profileId = resolveProfileId();
        const info = window.profileInfo;
        const main = profileSettings?.main;
        if (info && !(info instanceof Promise)) {
            const url = typeof info.avatar === "object" ? info.avatar?.url : info.avatar;
            if (url) { userAvatar = url; return; }
        }
        if (main?.avatar) {
            userAvatar = main.avatar;
            return;
        }
    }

    onMount(() => {
        refreshAvatar();
        refreshShikimoriState();
        if (userAvatar && userAvatar !== "./assets/icons/defaultAvatar.svg") {
            userAvatarStore.set(userAvatar);
        }
        if (!currentStatus && profileSettings?.main?.status) {
            currentStatus = profileSettings.main.status;
            if (!unsavedSettings.status) unsavedSettings.status = currentStatus;
        }
        if (window.profileInfo instanceof Promise) {
            window.profileInfo.then((info) => {
                refreshAvatar();
                if (userAvatar && userAvatar !== "./assets/icons/defaultAvatar.svg") {
                    userAvatarStore.set(userAvatar);
                }
                const st = info?.status || info?.profile?.status;
                if (!currentStatus && st) {
                    currentStatus = st;
                    if (!unsavedSettings.status) unsavedSettings.status = st;
                }
                if ((!profileId || profileId === "—") && (info?.id || info?.profile?.id)) {
                    profileId = String(info?.id || info?.profile?.id);
                }
            }).catch(() => {});
        }
    });

    let fileInput = null;
    let isUploadingAvatar = false;
    let isDeletingAvatar = false;
    let avatarFeedback = "";
    let avatarError = "";

    let idCopiedFeedback = false;
    let idCopiedTimeout = null;

    function copyProfileId() {
        if (!profileId || profileId === "—") return;
        try {
            if (navigator?.clipboard?.writeText) {
                navigator.clipboard.writeText(String(profileId));
            } else {
                const el = document.createElement("textarea");
                el.value = String(profileId);
                document.body.appendChild(el);
                el.select();
                document.execCommand("copy");
                document.body.removeChild(el);
            }
            idCopiedFeedback = true;
            if (idCopiedTimeout) clearTimeout(idCopiedTimeout);
            idCopiedTimeout = setTimeout(() => {
                idCopiedFeedback = false;
            }, 2000);
        } catch (err) {
            console.error("Failed to copy ID:", err);
        }
    }

    function optimizeImageForAvatar(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
            reader.onload = () => {
                const img = new Image();
                img.onerror = () => {
                    try {
                        const rawBase64 = String(reader.result || "").split(",")[1] || "";
                        resolve({ base64: rawBase64, mimeType: file.type || "image/jpeg", fileName: file.name || "avatar.jpg" });
                    } catch (e) {
                        reject(e);
                    }
                };
                img.onload = () => {
                    try {
                        const maxDim = 512;
                        let width = img.width;
                        let height = img.height;

                        if (width > maxDim || height > maxDim) {
                            if (width > height) {
                                height = Math.round((height * maxDim) / width);
                                width = maxDim;
                            } else {
                                width = Math.round((width * maxDim) / height);
                                height = maxDim;
                            }
                        }

                        const canvas = document.createElement("canvas");
                        canvas.width = Math.max(1, width);
                        canvas.height = Math.max(1, height);
                        const ctx = canvas.getContext("2d");

                        ctx.fillStyle = "#1e1e24";
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                        const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
                        const base64 = dataUrl.split(",")[1];
                        resolve({ base64, mimeType: "image/jpeg", fileName: "avatar.jpg" });
                    } catch (err) {
                        const rawBase64 = String(reader.result || "").split(",")[1] || "";
                        resolve({ base64: rawBase64, mimeType: file.type || "image/jpeg", fileName: "avatar.jpg" });
                    }
                };
                img.src = String(reader.result);
            };
            reader.readAsDataURL(file);
        });
    }

    async function handleAvatarSelected(event) {
        const file = event.target?.files?.[0];
        if (!file) return;

        if (file.size > 20 * 1024 * 1024) {
            avatarError = "Размер файла не должен превышать 20 МБ";
            setTimeout(() => (avatarError = ""), 4000);
            return;
        }

        const endpointUrl = localStorage.getItem("endpointUrl") || "api-s.anixsekai.com";
        const token = resolveToken();

        if (!token) {
            avatarError = "Токен авторизации не найден";
            setTimeout(() => (avatarError = ""), 4000);
            return;
        }

        if (!window.profileApi || typeof window.profileApi.uploadAvatar !== "function") {
            avatarError = "Требуется перезапуск приложения для применения обновлений профиля";
            setTimeout(() => (avatarError = ""), 5000);
            return;
        }

        isUploadingAvatar = true;
        avatarError = "";
        avatarFeedback = "";

        try {
            const { base64, mimeType, fileName } = await optimizeImageForAvatar(file);

            const data = await window.profileApi.uploadAvatar({
                token,
                endpointUrl,
                fileBase64: base64,
                fileName,
                mimeType
            });

            if (data && data.code === 0) {
                const rawUrl = data.avatar || data.profile?.avatar;
                if (rawUrl) {
                    const freshUrl = rawUrl + (rawUrl.includes("?") ? "&" : "?") + "t=" + Date.now();
                    userAvatar = freshUrl;
                    userAvatarStore.set(freshUrl);
                    if (profileSettings?.main) profileSettings.main.avatar = freshUrl;
                    if (window.profileInfo) {
                        if (typeof window.profileInfo.avatar === "object" && window.profileInfo.avatar !== null) {
                            window.profileInfo.avatar.url = freshUrl;
                        } else {
                            window.profileInfo.avatar = freshUrl;
                        }
                    }
                }
                avatarFeedback = "Аватар успешно обновлён!";
                setTimeout(() => (avatarFeedback = ""), 3000);
            } else {
                avatarError = data?.message || `Ошибка сервера (код ${data?.code ?? "неизвестен"})`;
                setTimeout(() => (avatarError = ""), 4000);
            }
        } catch (err) {
            console.error("[Avatar] Ошибка загрузки:", err);
            avatarError = err?.message || "Не удалось загрузить аватар на сервер";
            setTimeout(() => (avatarError = ""), 4000);
        } finally {
            isUploadingAvatar = false;
            if (fileInput) fileInput.value = "";
        }
    }

    async function handleAvatarDelete() {
        if (isDeletingAvatar || isUploadingAvatar) return;

        const endpointUrl = localStorage.getItem("endpointUrl") || "api-s.anixsekai.com";
        const token = resolveToken();

        if (!token) {
            avatarError = "Токен авторизации не найден";
            setTimeout(() => (avatarError = ""), 4000);
            return;
        }

        isDeletingAvatar = true;
        avatarError = "";
        avatarFeedback = "";

        try {
            const data = await window.profileApi.deleteAvatar({
                token,
                endpointUrl
            });

            if (data && data.code === 0) {
                const defUrl = data.avatar || "./assets/icons/defaultAvatar.svg";
                userAvatar = defUrl;
                userAvatarStore.set(defUrl);
                if (profileSettings?.main) profileSettings.main.avatar = defUrl;
                if (window.profileInfo) {
                    if (typeof window.profileInfo.avatar === "object" && window.profileInfo.avatar !== null) {
                        window.profileInfo.avatar.url = defUrl;
                    } else {
                        window.profileInfo.avatar = defUrl;
                    }
                }
                avatarFeedback = "Аватар сброшен до стандартного";
                setTimeout(() => (avatarFeedback = ""), 3000);
            } else {
                avatarError = data?.message || "Не удалось сбросить аватар";
                setTimeout(() => (avatarError = ""), 4000);
            }
        } catch (err) {
            console.error("[Avatar] Ошибка сброса:", err);
            avatarError = "Ошибка соединения при сбросе аватара";
            setTimeout(() => (avatarError = ""), 4000);
        } finally {
            isDeletingAvatar = false;
        }
    }
</script>

<div class="profile-settings-page">
    {#if profileSettings?.login && profileSettings?.main && profileSettings?.socials}
        <!-- Скрытый инпут для выбора аватара -->
        <input
            bind:this={fileInput}
            type="file"
            accept="image/png, image/jpeg, image/webp"
            style="display: none;"
            onchange={handleAvatarSelected}
        />

        <!-- Профиль Hero -->
        <div class="profile-hero-card">
            <div
                class="avatar-wrapper"
                class:loading={isUploadingAvatar}
            >
                <img class="profile-avatar" src={userAvatar} alt="Аватар" onerror={(e) => e.target.src = "./assets/icons/defaultAvatar.svg"} />

                {#if isUploadingAvatar}
                    <div class="avatar-loading-overlay">
                        <span class="avatar-spinner"></span>
                    </div>
                {/if}

                <div class="avatar-badge" title="Верифицирован">✓</div>
            </div>

            <div class="profile-meta">
                <div class="profile-name-row">
                    <span class="profile-username">{profileSettings.login.login}</span>

                    <div class="profile-action-capsule">
                        <button
                            type="button"
                            class="capsule-part id-part"
                            class:copied={idCopiedFeedback}
                            onclick={copyProfileId}
                            title="Нажмите, чтобы скопировать ID"
                        >
                            {#if idCopiedFeedback}
                                <span class="capsule-icon-check">✓</span>
                                <span>Скопировано!</span>
                            {:else}
                                <span class="capsule-label">ID:</span>
                                <span class="capsule-value">{profileId}</span>
                                <span class="capsule-copy-icon">
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                                    </svg>
                                </span>
                            {/if}
                        </button>

                        <div class="capsule-divider"></div>

                        <button
                            type="button"
                            class="capsule-part photo-part"
                            disabled={isUploadingAvatar || profileSettings.main?.is_change_avatar_banned}
                            onclick={() => fileInput?.click()}
                            title="Выбрать новое изображение"
                        >
                            <span class="btn-icon">
                                <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                    <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"></path>
                                    <circle cx="12" cy="13" r="3"></circle>
                                </svg>
                            </span>
                            <span>Сменить фото</span>
                        </button>
                    </div>
                </div>

                <span class="profile-status-preview" class:empty={!activeStatusText?.trim()} title={activeStatusText}>
                    {activeStatusText?.trim() ? activeStatusText : "Статус ещё не установлен"}
                </span>

                {#if avatarFeedback}
                    <div class="avatar-alert success">
                        <span class="alert-mini-icon">✓</span> {avatarFeedback}
                    </div>
                {:else if avatarError}
                    <div class="avatar-alert error">
                        <span class="alert-mini-icon">⚠️</span> {avatarError}
                    </div>
                {/if}
            </div>
        </div>

        {#if profileSettings.main?.is_change_avatar_banned}
            <div class="alert-banner warning">
                <span class="alert-icon">🚫</span>
                <div class="alert-content">
                    <span class="alert-title">Смена аватара ограничена</span>
                    <span class="alert-text">Возможность изменять аватар профиля временно заблокирована системой Anixart.</span>
                </div>
            </div>
        {/if}

        {#if !profileSettings.login.is_change_available}
            <div class="alert-banner warning">
                <span class="alert-icon">⏳</span>
                <div class="alert-content">
                    <span class="alert-title">Смена никнейма ограничена</span>
                    <span class="alert-text">Изменить никнейм можно раз в 30 дней. Если функция заблокирована, вы недавно производили смену.</span>
                </div>
            </div>
        {/if}

        <!-- Секция: Учётные данные -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg></span> Учётные данные и безопасность
                </span>
            </div>

            <!-- Никнейм -->
            <div class="settings-row align-start">
                <div class="settings-row-info">
                    <label for="nickname-input" class="settings-label">Никнейм</label>
                    <span class="settings-hint">Отображается в профиле, комментариях и коллекциях</span>

                    {#if loginError}
                        <div class="field-error-text">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="8" x2="12" y2="12"></line>
                                <line x1="12" y1="16" x2="12.01" y2="16"></line>
                            </svg>
                            <span>{loginError}</span>
                        </div>
                    {/if}

                    {#if suggestedLogins.length > 0}
                        <div class="suggested-box">
                            <span class="suggested-label">Свободные варианты:</span>
                            <div class="suggested-chips">
                                {#each suggestedLogins as sugg}
                                    <button
                                        type="button"
                                        class="suggested-chip"
                                        onclick={() => {
                                            unsavedSettings.login = sugg;
                                            loginError = "";
                                            suggestedLogins = [];
                                        }}
                                        title="Использовать @{sugg}"
                                    >
                                        @{sugg}
                                    </button>
                                {/each}
                            </div>
                        </div>
                    {/if}

                    {#if savedLoginFeedback}
                        <div class="field-success-text">
                            ✓ Никнейм успешно изменён!
                        </div>
                    {/if}
                </div>

                <div class="settings-inline-action">
                    <div class="input-prefix-box">
                        <span class="prefix">@</span>
                        <input
                            id="nickname-input"
                            type="text"
                            class="settings-input with-prefix"
                            value={unsavedSettings.login}
                            disabled={!profileSettings.login.is_change_available || isSavingLogin}
                            placeholder="Логин"
                            oninput={(e) => {
                                unsavedSettings.login = e.target.value;
                                if (loginError) loginError = "";
                            }}
                            onkeydown={(e) => {
                                if (e.key === 'Enter' && !isSavingLogin && unsavedSettings.login !== profileSettings.login.login) {
                                    handleLoginChange();
                                }
                            }}
                        />
                    </div>
                    <button
                        class="btn-inline-action"
                        disabled={!profileSettings.login.is_change_available || isSavingLogin || unsavedSettings.login === profileSettings.login.login}
                        onclick={handleLoginChange}
                    >
                        {#if isSavingLogin}
                            <span class="btn-spinner"></span>
                        {:else if savedLoginFeedback}
                            ✓ Сохранено
                        {:else}
                            Сменить
                        {/if}
                    </button>
                </div>
            </div>

            <div class="settings-divider"></div>

            <!-- Email -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Электронная почта</span>
                    <span class="settings-hint">Используется для подтверждения аккаунта и восстановления пароля</span>
                </div>
                <button
                    class="btn-glass-action"
                    onclick={() => showChangeEmailModal = true}
                >
                    <span class="btn-icon">✉️</span> Изменить email
                </button>
            </div>

            <div class="settings-divider"></div>

            <!-- Пароль -->
            <div class="settings-row">
                <div class="settings-row-info">
                    <span class="settings-label">Пароль</span>
                    <span class="settings-hint">Регулярно обновляйте пароль для надежной защиты учётной записи</span>
                </div>
                <button
                    class="btn-glass-action"
                    onclick={() => showChangePasswordModal = true}
                >
                    <span class="btn-icon">🔑</span> Изменить пароль
                </button>
            </div>
        </div>

        <!-- Секция: Статус -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon">💬</span> Статус профиля
                </span>
                <span class="character-count">{unsavedSettings.status?.length || 0} символов</span>
            </div>

            <div class="status-edit-box">
                <textarea
                    class="settings-textarea"
                    placeholder="Напишите пару слов о себе или любимом аниме..."
                    rows="3"
                    bind:value={unsavedSettings.status}
                    onkeydown={(e) => {
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                            e.preventDefault();
                            handleSaveStatus();
                        }
                    }}
                ></textarea>
                <div class="status-actions">
                    <button
                        class="btn-inline-action"
                        disabled={isSavingStatus || (unsavedSettings.status ?? "") === (currentStatus ?? "")}
                        onclick={handleSaveStatus}
                    >
                        {#if isSavingStatus}
                            <span class="btn-spinner"></span>
                        {:else if savedStatusFeedback}
                            ✓ Сохранено!
                        {:else}
                            Сохранить статус
                        {/if}
                    </button>
                </div>
            </div>
        </div>

        <!-- Секция: Социальные сети -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg></span> Социальные сети
                </span>
                <span class="settings-hint">Ссылки отображаются на вашей публичной странице</span>
            </div>

            <div class="socials-grid">
                <div class="social-input-group">
                    <span class="social-badge vk">VK</span>
                    <input
                        type="text"
                        class="settings-input"
                        placeholder="https://vk.com/id..."
                        value={unsavedSettings.vk_page}
                        oninput={(e) => (unsavedSettings.vk_page = e.target.value)}
                    />
                </div>

                <div class="social-input-group">
                    <span class="social-badge tg">TG</span>
                    <input
                        type="text"
                        class="settings-input"
                        placeholder="https://t.me/username..."
                        value={unsavedSettings.tg_page}
                        oninput={(e) => (unsavedSettings.tg_page = e.target.value)}
                    />
                </div>

                <div class="social-input-group">
                    <span class="social-badge dc">DC</span>
                    <input
                        type="text"
                        class="settings-input"
                        placeholder="username"
                        value={unsavedSettings.discord_page}
                        oninput={(e) => (unsavedSettings.discord_page = e.target.value)}
                    />
                </div>

                <div class="social-input-group">
                    <span class="social-badge inst">IG</span>
                    <input
                        type="text"
                        class="settings-input"
                        placeholder="https://instagram.com/..."
                        value={unsavedSettings.inst_page}
                        oninput={(e) => (unsavedSettings.inst_page = e.target.value)}
                    />
                </div>

                <div class="social-input-group">
                    <span class="social-badge tt">TT</span>
                    <input
                        type="text"
                        class="settings-input"
                        placeholder="https://tiktok.com/@..."
                        value={unsavedSettings.tt_page}
                        oninput={(e) => (unsavedSettings.tt_page = e.target.value)}
                    />
                </div>
            </div>

            <div class="card-footer-right">
                <button
                    class="btn-inline-action"
                    disabled={isSavingSocial}
                    onclick={async () => {
                        isSavingSocial = true;
                        const res = await anixApi.settings.setSocial(unsavedSettings);
                        if (res && res.code === 0) {
                            profileSettings.socials = {
                                vk_page: unsavedSettings.vk_page,
                                tg_page: unsavedSettings.tg_page,
                                discord_page: unsavedSettings.discord_page,
                                inst_page: unsavedSettings.inst_page,
                                tt_page: unsavedSettings.tt_page,
                            };
                            savedSocialFeedback = true;
                            setTimeout(() => savedSocialFeedback = false, 2500);
                        }
                        isSavingSocial = false;
                    }}
                >
                    {#if isSavingSocial}
                        <span class="btn-spinner"></span>
                    {:else if savedSocialFeedback}
                        ✓ Ссылки сохранены!
                    {:else}
                        Сохранить соцсети
                    {/if}
                </button>
            </div>
        </div>

        <!-- Секция: Значки профиля -->
        <div class="settings-card flex-column">
            <div class="settings-card-header flex-row justify-between align-center">
                <span class="settings-card-title flex-row align-center">
                    <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg></span> Значок профиля
                </span>
                {#if activeBadgeId}
                    <button type="button" class="btn-remove-badge" onclick={handleRemoveBadge}>
                        Снять значок
                    </button>
                {/if}
            </div>

            {#if badgeFeedback}
                <div class="badge-toast success">{badgeFeedback}</div>
            {/if}
            {#if badgeError}
                <div class="badge-toast error">{badgeError}</div>
            {/if}

            <div class="badges-wrapper">
                {#if isLoadingBadges}
                    <div class="badges-info-msg">Загрузка значков...</div>
                {:else if userBadges.length === 0}
                    <div class="badges-empty-box flex-column align-center">
                        <span class="empty-badge-title">У вас пока нет доступных значков</span>
                        <span class="empty-badge-sub">Значки выдаются за участие в жизни сообщества, особые события и конкурсы Anixart.</span>
                    </div>
                {:else}
                    <div class="badges-grid">
                        {#each userBadges as badge (badge.id)}
                            <div class="badge-card flex-column align-center" class:active={activeBadgeId === badge.id}>
                                <div class="badge-image-container">
                                    {#if badge.image_url?.endsWith(".json")}
                                        <Lottie path={badge.image_url} autoplay={true} renderer="svg" height="52" width="52" />
                                    {:else}
                                        <img src={badge.image_url} alt={badge.name} width="52" height="52" />
                                    {/if}
                                </div>
                                <span class="badge-item-name" title={badge.name}>{badge.name}</span>
                                <button
                                    type="button"
                                    class="badge-toggle-btn"
                                    class:is-active={activeBadgeId === badge.id}
                                    onclick={() => handleSetBadge(badge)}
                                >
                                    {activeBadgeId === badge.id ? "Активен ✓" : "Надеть"}
                                </button>
                            </div>
                        {/each}
                    </div>
                {/if}
            </div>
        </div>

        <!-- Секция: Приватность -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg></span> Приватность
                </span>
            </div>

            <div class="privacy-dropdown-container">
                <DropdownElement
                    title="Кто видит мою статистику, оценки и историю просмотра"
                    description="Отображение счетчиков просмотренного, брошенного и оценок в профиле"
                    value={profileSettings.main.privacy_stats}
                    values={utils.privacyOptions}
                    placeholder="Выберите доступ"
                    onChangeCallback={async (e, v) => {
                        const res = await anixApi.settings.setPrivacyStats(v);
                        if (res && res.code === 0) profileSettings.main.privacy_stats = v;
                    }}
                />

                <DropdownElement
                    title="Кто видит комментарии, коллекции, видео и друзей"
                    description="Видимость публичных списков и активности на странице профиля"
                    value={profileSettings.main.privacy_counts}
                    values={utils.privacyOptions}
                    placeholder="Выберите доступ"
                    onChangeCallback={async (e, v) => {
                        const res = await anixApi.settings.setPrivacyCounts(v);
                        if (res && res.code === 0) profileSettings.main.privacy_counts = v;
                    }}
                />

                <DropdownElement
                    title="Кто видит привязанные социальные сети"
                    description="Отображение ссылок на VK, Telegram, Discord в блоке профиля"
                    value={profileSettings.main.privacy_social}
                    values={utils.privacyOptions}
                    placeholder="Выберите доступ"
                    onChangeCallback={async (e, v) => {
                        const res = await anixApi.settings.setPrivacySocial(v);
                        if (res && res.code === 0) profileSettings.main.privacy_social = v;
                    }}
                />

                <DropdownElement
                    title="Кто может отправлять мне заявки в друзья"
                    description="Разрешить или запретить входящие запросы в список друзей"
                    value={profileSettings.main.privacy_friend_requests}
                    values={utils.privacyFriendsOptions}
                    placeholder="Выберите доступ"
                    onChangeCallback={async (e, v) => {
                        const res = await anixApi.settings.setPrivacyFriendRequests(v);
                        if (res && res.code === 0) profileSettings.main.privacy_friend_requests = v;
                    }}
                />
            </div>
        </div>

        <!-- Секция: Интеграция с Shikimori -->
        <div class="settings-card">
            <div class="settings-card-header">
                <span class="settings-card-title">
                    <span class="card-icon"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg></span> Синхронизация с Shikimori
                </span>
                <span class="card-tag">OAuth2 Sync</span>
            </div>

            {#if shikiFeedback}
                <div class="badge-toast success">{shikiFeedback}</div>
            {/if}
            {#if shikiError}
                <div class="badge-toast error">{shikiError}</div>
            {/if}

            {#if shikiConnected}
                <div class="shiki-connected-box">
                    <div class="shiki-user-meta">
                        {#if shikiUser?.image?.x48 || shikiUser?.avatar}
                            <img class="shiki-avatar" src={shikiUser?.image?.x48 || shikiUser?.avatar} alt={shikiUser?.nickname || 'Shikimori'} />
                        {/if}
                        <div class="shiki-user-info">
                            <span class="shiki-nickname">{shikiUser?.nickname || 'Профиль подключён'}</span>
                            <span class="shiki-sub">Автоматическое сопоставление тайтлов и отметка серий</span>
                        </div>
                    </div>
                    <button type="button" class="btn-glass-action danger-ghost" onclick={handleShikiDisconnect}>
                        Отключить
                    </button>
                </div>

                <div class="settings-divider"></div>

                <div class="settings-row">
                    <div class="settings-row-info">
                        <span class="settings-label">Автосинхронизация при просмотре</span>
                        <span class="settings-hint">Отправлять просмотренные серии и статус в список Shikimori (с офлайн-очередью)</span>
                    </div>
                    <SliderButton
                        value={shikiConfig.autoSync ?? true}
                        onClickCallback={toggleShikiAutoSync}
                    />
                </div>

                {#if shikiQueueCount > 0}
                    <div class="settings-divider"></div>
                    <div class="settings-row">
                        <div class="settings-row-info">
                            <span class="settings-label">Офлайн-очередь ({shikiQueueCount})</span>
                            <span class="settings-hint">Неотправленные обновления будут отправлены при восстановлении сети</span>
                        </div>
                        <button type="button" class="btn-glass-action" disabled={shikiLoading} onclick={handleShikiFlushQueue}>
                            {shikiLoading ? "Отправка..." : "Отправить сейчас"}
                        </button>
                    </div>
                {/if}
            {:else}
                <div class="shiki-setup-form">
                    <p class="shiki-hint-text">
                        Создайте OAuth-приложение на <a href="https://shikimori.one/oauth/applications" target="_blank" rel="noreferrer">shikimori.one/oauth/applications</a> (Redirect URI по умолчанию: <code>urn:ietf:wg:oauth:2.0:oob</code>) и введите данные ниже:
                    </p>
                    <div class="shiki-fields-grid">
                        <input
                            type="text"
                            class="shiki-input"
                            placeholder="Client ID"
                            bind:value={shikiConfig.clientId}
                            onchange={() => shikimori.saveConfig(shikiConfig)}
                        />
                        <input
                            type="password"
                            class="shiki-input"
                            placeholder="Client Secret"
                            bind:value={shikiConfig.clientSecret}
                            onchange={() => shikimori.saveConfig(shikiConfig)}
                        />
                    </div>
                    <input
                        type="text"
                        class="shiki-input"
                        placeholder="Redirect URI (urn:ietf:wg:oauth:2.0:oob)"
                        bind:value={shikiConfig.redirectUri}
                        onchange={() => shikimori.saveConfig(shikiConfig)}
                    />
                    <div class="shiki-actions-row">
                        <button type="button" class="btn-glass-action" disabled={shikiLoading || !shikiConfig.clientId || !shikiConfig.clientSecret} onclick={handleShikiOAuth}>
                            {shikiLoading ? "Авторизация..." : "Войти через Shikimori"}
                        </button>
                        <div class="shiki-oob-box">
                            <input
                                type="text"
                                class="shiki-input"
                                placeholder="или вставьте OOB код вручную"
                                bind:value={shikiManualCode}
                            />
                            <button type="button" class="btn-glass-action" disabled={shikiLoading || !shikiManualCode.trim()} onclick={handleShikiManualSubmit}>
                                Применить код
                            </button>
                        </div>
                    </div>
                </div>
            {/if}
        </div>

    {:else if isReloading}
        <div class="settings-profile-loading flex-column align-center justify-center">
            <div class="profile-loader"></div>
            <span class="loading-text">Загрузка настроек профиля...</span>
        </div>
    {:else if resolveToken()}
        <NetworkErrorPlaceholder
            title="Не удалось загрузить настройки профиля"
            message={profileSettingsError || "Проверьте интернет-соединение или статус серверов Anixart"}
            onRetry={loadProfileSettingsData}
            isLoading={isReloading}
        />
    {:else}
        <AuthPlaceholder />
    {/if}
</div>

<!-- Модальные окна монтируются на верхнем уровне вне трансформируемого контейнера -->
<BaseModal
    modalComponent={ChangePasswordModal}
    showed={showChangePasswordModal}
    modalSize={{ width: "440px", height: "auto" }}
    on:closeModal={() => (showChangePasswordModal = false)}
/>
<BaseModal
    modalComponent={ChangeEmailModal}
    showed={showChangeEmailModal}
    modalSize={{ width: "440px", height: "auto" }}
    on:closeModal={() => (showChangeEmailModal = false)}
/>

<style>
    .profile-settings-page {
        width: 100%;
        max-width: 820px;
        display: flex;
        flex-direction: column;
        gap: 18px;
        padding: 4px 0 32px 0;
        box-sizing: border-box;
        animation: fadeInPage 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }

    @keyframes fadeInPage {
        from {
            opacity: 0;
        }
        to {
            opacity: 1;
        }
    }

    /* Hero Card */
    .profile-hero-card {
        background: linear-gradient(180deg, #222222 0%, #191919 100%);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 16px;
        padding: 20px 24px;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 20px;
        box-shadow: 0 4px 24px rgba(0, 0, 0, 0.45);
        position: relative;
        overflow: hidden;
    }

    .profile-hero-card::before {
        content: "";
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        height: 1px;
        background: linear-gradient(90deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 107, 74, 0.28) 45%, rgba(255, 255, 255, 0.04) 100%);
        pointer-events: none;
    }

    .avatar-wrapper {
        position: relative;
        width: 72px;
        height: 72px;
        flex-shrink: 0;
        border-radius: 50%;
    }

    .profile-avatar {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        border: 2px solid rgba(255, 255, 255, 0.14);
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.4);
        display: block;
        transition: border-color 0.25s ease, transform 0.25s ease;
    }

    .avatar-wrapper:hover .profile-avatar {
        border-color: rgba(255, 107, 74, 0.6);
    }

    .avatar-loading-overlay {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        background: rgba(0, 0, 0, 0.72);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 3;
    }

    .avatar-spinner {
        width: 24px;
        height: 24px;
        border: 2.5px solid rgba(255, 107, 74, 0.3);
        border-top-color: var(--accent-primary, #ff6b4a);
        border-radius: 50%;
        animation: spinAvatar 0.8s linear infinite;
    }

    @keyframes spinAvatar {
        to {
            transform: rotate(360deg);
        }
    }

    .avatar-badge {
        position: absolute;
        bottom: -2px;
        right: -2px;
        width: 22px;
        height: 22px;
        border-radius: 50%;
        background: var(--accent-primary, #ff6b4a);
        color: #ffffff;
        font-size: 11px;
        font-weight: 800;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 2px solid #191919;
        box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
        z-index: 4;
    }

    /* Unified Action Capsule */
    .profile-action-capsule {
        display: inline-flex;
        align-items: center;
        height: 28px;
        border-radius: 20px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
        transition: border-color 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
    }

    .profile-action-capsule:hover {
        border-color: rgba(255, 255, 255, 0.18);
        background: rgba(255, 255, 255, 0.07);
    }

    .capsule-part {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 100%;
        padding: 0 11px;
        background: transparent;
        border: none;
        outline: none;
        color: rgba(255, 255, 255, 0.78);
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        user-select: none;
        transition: background 0.18s ease, color 0.18s ease;
    }

    .capsule-part.id-part {
        border-top-left-radius: 20px;
        border-bottom-left-radius: 20px;
    }

    .capsule-part.id-part:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #ffffff;
    }

    .capsule-part.id-part.copied {
        color: #34d399;
    }

    .capsule-icon-check {
        font-weight: 800;
        font-size: 12px;
        color: #34d399;
    }

    .capsule-label {
        font-size: 11px;
        font-weight: 500;
        color: rgba(255, 255, 255, 0.45);
    }

    .capsule-value {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 12px;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.9);
        letter-spacing: 0.02em;
    }

    .capsule-copy-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        opacity: 0.45;
        transition: opacity 0.18s ease, color 0.18s ease, transform 0.18s ease;
    }

    .capsule-part.id-part:hover .capsule-copy-icon {
        opacity: 1;
        color: var(--accent-primary, #ff6b4a);
        transform: scale(1.08);
    }

    .capsule-divider {
        width: 1px;
        height: 14px;
        background: rgba(255, 255, 255, 0.12);
        flex-shrink: 0;
    }

    .capsule-part.photo-part {
        border-top-right-radius: 20px;
        border-bottom-right-radius: 20px;
        color: rgba(255, 255, 255, 0.78);
    }

    .capsule-part.photo-part:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.08);
        color: #ffffff;
    }

    .capsule-part.photo-part:disabled {
        opacity: 0.45;
        cursor: not-allowed;
    }

    .capsule-part.photo-part .btn-icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        opacity: 0.75;
        transition: opacity 0.18s ease, color 0.18s ease;
    }

    .capsule-part.photo-part:hover:not(:disabled) .btn-icon {
        opacity: 1;
        color: var(--accent-primary, #ff6b4a);
    }

    .avatar-alert {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 8px;
        width: fit-content;
        margin-top: 2px;
        animation: fadeInPage 0.2s ease forwards;
    }

    .avatar-alert.success {
        background: rgba(52, 211, 153, 0.15);
        border: 1px solid rgba(52, 211, 153, 0.35);
        color: #34d399;
    }

    .avatar-alert.error {
        background: rgba(248, 113, 113, 0.15);
        border: 1px solid rgba(248, 113, 113, 0.35);
        color: #f87171;
    }

    .alert-mini-icon {
        font-size: 12px;
    }

    .profile-meta {
        display: flex;
        flex-direction: column;
        gap: 6px;
        overflow: hidden;
        flex: 1;
        min-width: 0;
    }

    .profile-name-row {
        display: flex;
        align-items: center;
        gap: 14px;
        flex-wrap: wrap;
    }

    .profile-username {
        font-size: 21px;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: -0.02em;
        line-height: 1.2;
    }

    .profile-status-preview {
        font-size: 13.5px;
        color: rgba(255, 255, 255, 0.72);
        font-style: italic;
        line-height: 1.45;
        white-space: pre-line;
        word-break: break-word;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        margin-top: 2px;
    }

    .profile-status-preview.empty {
        color: rgba(255, 255, 255, 0.35);
    }

    /* Alert Banner */
    .alert-banner {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 14px 18px;
        border-radius: 14px;
        background: rgba(221, 202, 27, 0.08);
        border: 1px solid rgba(221, 202, 27, 0.25);
    }

    .alert-icon {
        font-size: 20px;
        flex-shrink: 0;
    }

    .alert-content {
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .alert-title {
        font-size: 13.5px;
        font-weight: 700;
        color: #f7df57;
    }

    .alert-text {
        font-size: 12px;
        color: rgba(255, 255, 255, 0.7);
        line-height: 1.4;
    }

    /* Generic Settings Card */
    .settings-card {
        background: #181818;
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 14px;
        padding: 20px 22px;
        display: flex;
        flex-direction: column;
        gap: 16px;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
        position: relative;
    }

    .settings-card:has(.is-open),
    .settings-card.has-open-dropdown {
        z-index: 1000;
    }

    .privacy-dropdown-container {
        display: flex;
        flex-direction: column;
        gap: 16px;
        position: relative;
    }

    .settings-card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 12px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }

    .settings-card-title {
        font-size: 15.5px;
        font-weight: 700;
        color: #ffffff;
        display: flex;
        align-items: center;
        gap: 10px;
        letter-spacing: -0.01em;
    }

    .card-icon {
        font-size: 17px;
    }

    .character-count {
        font-size: 12px;
        color: var(--secondary-text-color, #a8a29e);
        font-variant-numeric: tabular-nums;
    }

    .settings-divider {
        height: 1px;
        background: rgba(255, 255, 255, 0.05);
        margin: 2px 0;
    }

    /* Row layout */
    .settings-row {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        gap: 20px;
        padding: 4px 0;
    }

    .settings-row.align-start {
        align-items: flex-start;
    }

    .settings-row-info {
        display: flex;
        flex-direction: column;
        gap: 3px;
        flex: 1;
    }

    .settings-label {
        font-size: 14.5px;
        font-weight: 600;
        color: #ffffff;
    }

    .settings-hint {
        font-size: 12.5px;
        color: var(--secondary-text-color, #a8a29e);
        line-height: 1.4;
    }

    .field-error-text {
        margin-top: 6px;
        font-size: 12.5px;
        font-weight: 500;
        color: #ff6b6b;
        gap: 6px;
        display: flex;
        align-items: center;
    }

    .field-success-text {
        margin-top: 6px;
        font-size: 12.5px;
        font-weight: 600;
        color: #4ade80;
    }

    .suggested-box {
        margin-top: 8px;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .suggested-label {
        font-size: 11.5px;
        color: rgba(255, 255, 255, 0.45);
        font-weight: 600;
    }

    .suggested-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }

    .suggested-chip {
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: var(--accent-primary, #ff6b4a);
        font-size: 12px;
        font-weight: 600;
        padding: 4px 10px;
        border-radius: 8px;
        cursor: pointer;
        transition: all 0.18s ease;
    }

    .suggested-chip:hover {
        background: rgba(255, 107, 74, 0.15);
        border-color: var(--accent-primary, #ff6b4a);
        transform: translateY(-1px);
    }

    /* Inline input and actions */
    .settings-inline-action {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
    }

    .input-prefix-box {
        position: relative;
        display: flex;
        align-items: center;
    }

    .input-prefix-box .prefix {
        position: absolute;
        left: 12px;
        color: var(--secondary-text-color, #a8a29e);
        font-weight: 600;
        font-size: 14px;
        pointer-events: none;
    }

    .settings-input {
        background: rgba(0, 0, 0, 0.35);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 10px;
        padding: 0 14px;
        height: 38px;
        color: #ffffff;
        font-size: 13.5px;
        font-family: inherit;
        transition: all 0.2s ease;
        outline: none;
        box-sizing: border-box;
    }

    .settings-input.with-prefix {
        padding-left: 28px;
        width: 200px;
    }

    .settings-input:focus {
        border-color: var(--accent-primary, #ff6b4a);
        box-shadow: 0 0 0 3px rgba(255, 107, 74, 0.2);
        background: rgba(0, 0, 0, 0.55);
    }

    .settings-input:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    /* Buttons */
    .btn-inline-action {
        height: 38px;
        padding: 0 18px;
        border-radius: 10px;
        background: linear-gradient(135deg, var(--accent-primary, #ff6b4a), #e05334);
        color: #ffffff;
        font-weight: 600;
        font-size: 13px;
        border: none;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        white-space: nowrap;
        transition: all 0.2s ease;
        box-shadow: 0 4px 14px rgba(255, 107, 74, 0.25);
    }

    .btn-inline-action:hover:not(:disabled) {
        transform: translateY(-1px);
        box-shadow: 0 6px 20px rgba(255, 107, 74, 0.4);
        filter: brightness(1.08);
    }

    .btn-inline-action:disabled {
        opacity: 0.45;
        cursor: not-allowed;
        box-shadow: none;
        filter: grayscale(0.5);
    }

    .btn-glass-action {
        height: 38px;
        padding: 0 16px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #ffffff;
        font-weight: 500;
        font-size: 13px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        white-space: nowrap;
        transition: all 0.2s ease;
    }

    .btn-glass-action:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.24);
        transform: translateY(-1px);
    }

    .btn-icon {
        font-size: 14px;
    }

    .btn-spinner {
        width: 14px;
        height: 14px;
        border: 2px solid #ffffff;
        border-bottom-color: transparent;
        border-radius: 50%;
        animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
        to { transform: rotate(360deg); }
    }

    /* Status editor */
    .status-edit-box {
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .settings-textarea {
        width: 100%;
        background: rgba(0, 0, 0, 0.35);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 12px;
        padding: 12px 14px;
        color: #ffffff;
        font-size: 13.5px;
        font-family: inherit;
        resize: vertical;
        box-sizing: border-box;
        outline: none;
        transition: all 0.2s ease;
    }

    .settings-textarea:focus {
        border-color: var(--accent-primary, #ff6b4a);
        box-shadow: 0 0 0 3px rgba(255, 107, 74, 0.2);
        background: rgba(0, 0, 0, 0.55);
    }

    .status-actions {
        display: flex;
        justify-content: flex-end;
    }

    /* Socials grid */
    .socials-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
        gap: 12px;
    }

    .social-input-group {
        display: flex;
        align-items: center;
        background: rgba(0, 0, 0, 0.28);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        overflow: hidden;
        transition: border-color 0.2s ease;
    }

    .social-input-group:focus-within {
        border-color: var(--accent-primary, #ff6b4a);
        box-shadow: 0 0 0 2px rgba(255, 107, 74, 0.18);
    }

    .social-badge {
        padding: 0 12px;
        height: 38px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 11px;
        font-weight: 800;
        letter-spacing: 0.05em;
        color: #ffffff;
        user-select: none;
        border-right: 1px solid rgba(255, 255, 255, 0.08);
    }

    .social-badge.vk { background: rgba(0, 119, 255, 0.25); color: #70b0ff; }
    .social-badge.tg { background: rgba(36, 161, 222, 0.25); color: #62c3f7; }
    .social-badge.dc { background: rgba(88, 101, 242, 0.25); color: #9aa5ff; }
    .social-badge.inst { background: rgba(225, 48, 108, 0.25); color: #ff85ab; }
    .social-badge.tt { background: rgba(0, 242, 234, 0.25); color: #4ff7ee; }

    .social-input-group .settings-input {
        flex: 1;
        border: none;
        background: transparent;
        border-radius: 0;
    }

    .social-input-group .settings-input:focus {
        box-shadow: none;
        background: transparent;
    }

    .card-footer-right {
        display: flex;
        justify-content: flex-end;
        padding-top: 6px;
    }

    /* Privacy section */
    .privacy-dropdown-container {
        display: flex;
        flex-direction: column;
        gap: 14px;
    }

    :global(.privacy-dropdown-container .dropdown-container) {
        width: 100% !important;
        max-width: 100% !important;
        margin: 0 !important;
    }

    :global(.privacy-dropdown-container .dropdown-container .text-title) {
        font-size: 13.5px !important;
        color: rgba(255, 255, 255, 0.9) !important;
        margin-bottom: 6px !important;
    }
    /* Значки профиля */
    .btn-remove-badge {
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: var(--secondary-text-color);
        font-size: 12px;
        padding: 4px 10px;
        border-radius: 6px;
        cursor: pointer;
        transition: all 0.15s ease;
    }

    .btn-remove-badge:hover {
        background: rgba(255, 80, 80, 0.15);
        color: #ff6b6b;
        border-color: rgba(255, 80, 80, 0.3);
    }

    .badge-toast {
        padding: 8px 12px;
        border-radius: 8px;
        font-size: 13px;
        margin: 6px 0;
    }

    .badge-toast.success {
        background: rgba(60, 200, 120, 0.1);
        color: var(--good-reputation-color);
        border: 1px solid rgba(60, 200, 120, 0.2);
    }

    .badge-toast.error {
        background: rgba(255, 80, 80, 0.1);
        color: var(--bad-reputation-color);
        border: 1px solid rgba(255, 80, 80, 0.2);
    }

    .badges-wrapper {
        margin-top: 10px;
        width: 100%;
    }

    .badges-info-msg {
        font-size: 13px;
        color: var(--secondary-text-color);
        padding: 16px 0;
        text-align: center;
    }

    .badges-empty-box {
        padding: 24px 16px;
        text-align: center;
        background: rgba(255, 255, 255, 0.02);
        border: 1px dashed rgba(255, 255, 255, 0.08);
        border-radius: 10px;
        gap: 6px;
    }

    .empty-badge-title {
        font-size: 14px;
        font-weight: 500;
        color: var(--main-text-color);
    }

    .empty-badge-sub {
        font-size: 12px;
        color: var(--secondary-text-color);
        max-width: 440px;
    }

    .badges-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
        gap: 12px;
        width: 100%;
    }

    .badge-card {
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.07);
        border-radius: 12px;
        padding: 14px 10px;
        gap: 8px;
        transition: all 0.15s ease;
    }

    .badge-card.active {
        background: rgba(255, 255, 255, 0.06);
        border-color: rgba(255, 255, 255, 0.3);
        box-shadow: 0 0 16px rgba(255, 255, 255, 0.05);
    }

    .badge-image-container {
        height: 52px;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .badge-item-name {
        font-size: 12px;
        font-weight: 600;
        color: var(--main-text-color);
        text-align: center;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 110px;
    }

    .badge-toggle-btn {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: var(--main-text-color);
        font-size: 11px;
        font-weight: 500;
        border-radius: 6px;
        padding: 4px 10px;
        cursor: pointer;
        width: 100%;
        transition: all 0.15s ease;
    }

    .badge-toggle-btn:hover:not(.is-active) {
        background: var(--main-text-color);
        color: var(--background-color);
    }

    .badge-toggle-btn.is-active {
        background: rgba(60, 200, 120, 0.15);
        color: var(--good-reputation-color);
        border-color: rgba(60, 200, 120, 0.3);
        cursor: default;
    }

    .shiki-connected-box {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 14px;
        border-radius: 10px;
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.08);
    }

    .shiki-user-meta {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 0;
    }

    .shiki-avatar {
        width: 40px;
        height: 40px;
        border-radius: 50%;
        object-fit: cover;
        border: 1px solid rgba(255, 255, 255, 0.15);
    }

    .shiki-user-info {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
    }

    .shiki-nickname {
        font-size: 14px;
        font-weight: 700;
        color: #fff;
    }

    .shiki-sub {
        font-size: 12px;
        color: rgba(255, 255, 255, 0.55);
    }

    .shiki-setup-form {
        display: flex;
        flex-direction: column;
        gap: 10px;
    }

    .shiki-hint-text {
        margin: 0;
        font-size: 12.5px;
        color: rgba(255, 255, 255, 0.65);
        line-height: 1.45;
    }

    .shiki-hint-text a {
        color: var(--accent-primary, #ff6b4a);
        text-decoration: none;
    }

    .shiki-hint-text code {
        background: rgba(255, 255, 255, 0.08);
        padding: 1px 6px;
        border-radius: 4px;
        font-size: 11.5px;
    }

    .shiki-fields-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
    }

    .shiki-input {
        width: 100%;
        box-sizing: border-box;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 8px;
        padding: 8px 11px;
        color: #fff;
        font-size: 12.5px;
        outline: none;
    }

    .shiki-input:focus {
        border-color: rgba(255, 107, 74, 0.6);
    }

    .shiki-actions-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 10px;
    }

    .shiki-oob-box {
        display: flex;
        align-items: center;
        gap: 8px;
        flex: 1;
        min-width: 220px;
    }

    .danger-ghost {
        color: #f87171;
        border-color: rgba(248, 113, 113, 0.25);
    }
</style>
