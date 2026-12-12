<script>
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";
    import LeftMenuButton from "../left-menu/Button.svelte";
    import LeftMenuAvatar from "../left-menu/Avatar.svelte";
    import FeedSelector from "../left-menu/FeedSelector.svelte";
    import Home from "../../pages/Home.svelte";
    import Release from "../../pages/Release.svelte";
    import Profile from "../../pages/Profile.svelte";
    import Login from "../../pages/Login.svelte";
    import Player from "../../pages/Player.svelte";
    import { onMount, onDestroy } from "svelte";
    import Bookmarks from "../../pages/Bookmarks.svelte";
    import { pageHistory, pageForwardHistory } from "../stores/pageHistory.js";
    import Discover from "../../pages/Discover.svelte";
    import Search from "../../pages/Search.svelte";
    import HomeIcon from "../../icons/home.svg";
    import BookmarkIcon from "../../icons/bookmark.svg";
    import FriendsIcon from "../../icons/friends.svg";
    import DiscoverIcon from "../../icons/discover.svg";
    import SearchIcon from "../../icons/search.svg";
    import SettingsIcon from "../../icons/settings.svg";
    import Settings from "../../pages/Settings.svelte";
    import Friends from "../../pages/Friends.svelte";
    import NotAvaliable from "../../pages/NotAvaliable.svelte";
    import CollectionIcon from "../../icons/collection.svg";
    import CollectionList from "../../pages/CollectionList.svelte";
    import Collection from "../../pages/Collection.svelte";
    import Notifications from "../../pages/Notifications.svelte";
    import DownloadIcon from "../../icons/download.svg";
    import Offline from "../../pages/Offline.svelte";
    import ScheduleCalendar from "../../pages/ScheduleCalendar.svelte";
    import CalendarIcon from "../../icons/calendar.svg";
    import { notificationCount } from "../stores/notificationCount";
    import { homeFeedType, bookmarksType, bookmarksSort } from "../stores/contextMenuStore.js";
    import { userAvatarStore } from "../../stores.js";
    import { episodesPanelStore } from "../stores/episodesPanelStore.js";
    import EpisodesSidebarPanel from "../release/EpisodesSidebarPanel.svelte";
    import { drawerTransition } from "./drawerTransition.js";

    let showNotifications = false;
    let isNotifActive = false;
    let isNotifInDom = false;
    let notifTimer = null;

    let isEpisodesActive = false;
    let isEpisodesInDom = false;
    let episodesTimer = null;
    let activeRelease = null;

    let notifLockedUntil = 0;
    const NOTIF_ANIMATION_COOLDOWN = 320; // 280ms transition + 40ms safety buffer

    export const views = [
        Home,
        Bookmarks,
        Friends,
        CollectionList,
        Discover,
        Search,
        NotAvaliable,
        Settings,
        Release,
        Profile,
        Login,
        Player,
        Collection,
        Offline
    ];

    export let viewportComponent = null;
    export let argsComponent = null;

    // Восстановление активного экрана после перезагрузки страницы (F5)
    let initialView = null;
    let initialRestoredScroll = 0;
    try {
        const savedRaw = sessionStorage.getItem("anisu_active_view");
        if (savedRaw) {
            const saved = JSON.parse(savedRaw);
            if (typeof saved?.viewIndex === "number" && views[saved.viewIndex]) {
                initialView = saved;
                viewportComponent = views[saved.viewIndex];
                argsComponent = saved.args ?? {};
                initialRestoredScroll = saved.scrollTop || 0;
            }
        }
    } catch (e) {
        console.error("[Navigation] Restore view error:", e);
    }

    export let viewInfoOld = {
        viewportComponent: null,
        args: null,
    };

    let utoken;

    $: nCount = $notificationCount;
    $: canGoBack = $pageHistory.length > 0;
    $: canGoForward = $pageForwardHistory.length > 0;

    const user_token = localStorageWritable("user_token", null);
    user_token.subscribe((value) => (utoken = JSON.parse(value)));

    let currentScrollInterval = null;

    window.updateViewportComponent = (page, args, history = false, targetScroll = 0) => {
        showNotifications = false;
        if (currentScrollInterval) {
            clearInterval(currentScrollInterval);
            currentScrollInterval = null;
        }

        const targetView = typeof(page) == "number" ? views[page] : page;
        const targetArgs = args ?? {};

        if (
            viewportComponent === targetView &&
            (JSON.stringify(argsComponent ?? {}) === JSON.stringify(targetArgs) ||
                argsComponent === targetArgs)
        ) {
            return;
        }

        if (typeof window.cancelActiveRequests === 'function') {
            window.cancelActiveRequests();
        }

        const viewport = document.getElementById("viewport");
        const currentScrollTop = viewport ? viewport.scrollTop : 0;

        setViewportScrollEvent(null);
        viewInfoOld.viewportComponent = viewportComponent;
        viewInfoOld.args = argsComponent;
        if (
            viewInfoOld.viewportComponent == targetView &&
            (JSON.stringify(viewInfoOld.args) === JSON.stringify(targetArgs) ||
                viewInfoOld.args == targetArgs)
        )
            return;

        argsComponent = targetArgs;
        viewportComponent = targetView;

        try {
            const curIdx = typeof(page) == "number" ? page : views.indexOf(viewportComponent);
            if (curIdx !== -1) {
                sessionStorage.setItem("anisu_active_view", JSON.stringify({
                    viewIndex: curIdx,
                    args: argsComponent,
                    scrollTop: currentScrollTop
                }));
            }
        } catch (e) {}

        const oldReleaseId = viewInfoOld.args?.id ?? viewInfoOld.args?.release?.id;
        const newReleaseId = args?.id ?? args?.release?.id;

        if (viewportComponent != Player && viewportComponent != Release && viewportComponent != views[8]) {
            episodesPanelStore.close(true);
            closeNotifications(true);
            discordRPC.setActivity({
                type: 3,
                state: "Ожидание...",
                largeImageKey: "anidesk-transparent",
                largeImageText: "Anisu - Anixart Client",
                instance: true,
                buttons: [
                    { label: "GitHub проекта", url: "https://github.com/Ar3sSs-dev/re-AniDesk" },
                ],
            });
        } else if ((viewportComponent == Release || viewportComponent == views[8]) && oldReleaseId && newReleaseId && String(oldReleaseId) !== String(newReleaseId)) {
            episodesPanelStore.close(true);
        }

        if (!history && viewInfoOld.viewportComponent !== Player && viewInfoOld.viewportComponent !== null) {
            pageHistory.update(h => {
                if (h[0]?.page !== viewInfoOld.viewportComponent || JSON.stringify(h[0].args) !== JSON.stringify(viewInfoOld.args)) {
                    h.unshift({ page: viewInfoOld.viewportComponent, args: viewInfoOld.args, scrollTop: currentScrollTop });
                }
                return h;
            });
            pageForwardHistory.set([]);
        }

        if (history && targetScroll) {
            let attempts = 0;
            const maxAttempts = 100;
            currentScrollInterval = setInterval(() => {
                const vp = document.getElementById("viewport");
                if (vp) {
                    vp.scrollTop = targetScroll;
                    if (Math.abs(vp.scrollTop - targetScroll) < 5 || attempts >= maxAttempts) {
                        clearInterval(currentScrollInterval);
                        currentScrollInterval = null;
                    }
                }
                attempts++;
            }, 50);
        } else {
            setTimeout(() => {
                const vp = document.getElementById("viewport");
                if (vp) vp.scrollTop = 0;
            }, 50);
        }
    };

    function goBack() {
        if ($pageHistory.length === 0) return;

        const vp = document.getElementById("viewport");
        const currentScrollTop = vp ? vp.scrollTop : 0;

        let prev = null;
        pageHistory.update(h => {
            prev = h.shift();
            return h;
        });

        if (prev) {
            pageForwardHistory.update(f => {
                f.unshift({
                    page: viewportComponent,
                    args: argsComponent,
                    scrollTop: currentScrollTop
                });
                return f;
            });

            window.updateViewportComponent(prev.page, prev.args, true, prev.scrollTop);
        }
    }

    function goForward() {
        if ($pageForwardHistory.length === 0) return;

        const vp = document.getElementById("viewport");
        const currentScrollTop = vp ? vp.scrollTop : 0;

        let next = null;
        pageForwardHistory.update(f => {
            next = f.shift();
            return f;
        });

        if (next) {
            pageHistory.update(h => {
                h.unshift({
                    page: viewportComponent,
                    args: argsComponent,
                    scrollTop: currentScrollTop
                });
                return h;
            });

            window.updateViewportComponent(next.page, next.args, true, next.scrollTop);
        }
    }

    function triggerReload() {
        if (typeof window.refreshCurrentView === "function") {
            window.refreshCurrentView();
        } else if (typeof window !== "undefined" && window.winApi?.reload) {
            window.winApi.reload();
        } else {
            window.location.reload();
        }
    }

    window.navigationGoBack = goBack;
    window.navigationGoForward = goForward;

    onMount(() => {
        const handleKeyDown = (e) => {
            if (e.key === "F5" || ((e.ctrlKey || e.metaKey) && (e.key === "r" || e.key === "R" || e.key === "к" || e.key === "К"))) {
                e.preventDefault();
                triggerReload();
                return;
            }
            if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K" || e.key === "л" || e.key === "Л")) {
                e.preventDefault();
                updateViewportComponent(5, { query: null });
                return;
            }
            if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
            if (e.altKey && e.key === "ArrowLeft") {
                e.preventDefault();
                goBack();
            } else if (e.altKey && e.key === "ArrowRight") {
                e.preventDefault();
                goForward();
            }
        };

        const handleMouseUp = (e) => {
            if (e.button === 3) {
                e.preventDefault();
                goBack();
            } else if (e.button === 4) {
                e.preventDefault();
                goForward();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        window.addEventListener("mouseup", handleMouseUp);

        if (initialView && typeof initialView.viewIndex === "number" && views[initialView.viewIndex]) {
            window.updateViewportComponent(initialView.viewIndex, initialView.args, true, initialRestoredScroll);
        }

        const handleBeforeUnload = () => {
            try {
                const vp = document.getElementById("viewport");
                const curIdx = typeof viewportComponent === "number" ? viewportComponent : views.indexOf(viewportComponent);
                if (curIdx !== -1) {
                    sessionStorage.setItem("anisu_active_view", JSON.stringify({
                        viewIndex: curIdx,
                        args: argsComponent,
                        scrollTop: vp ? vp.scrollTop : 0
                    }));
                }
            } catch (e) {}
        };
        window.addEventListener("beforeunload", handleBeforeUnload);

        return () => {
            window.removeEventListener("keydown", handleKeyDown);
            window.removeEventListener("mouseup", handleMouseUp);
            window.removeEventListener("beforeunload", handleBeforeUnload);
        };
    });

    let myProfile = utoken ? anixApi.profile.info(utoken.id).then(res => {
        if (res?.profile?.avatar && !$userAvatarStore) {
            userAvatarStore.set(res.profile.avatar);
        }
        return res;
    }).catch(err => {
        console.error("[LeftMenu] profile info error:", err);
        return null;
    }) : null;

    function toggleNotifications(force = false) {
        const now = Date.now();
        if (!force && now < notifLockedUntil) return;
        notifLockedUntil = now + NOTIF_ANIMATION_COOLDOWN;

        showNotifications = !showNotifications;
        if (showNotifications) {
            episodesPanelStore.close(true);
        }
    }

    function closeNotifications(force = false) {
        const now = Date.now();
        if (!force && now < notifLockedUntil) return;
        notifLockedUntil = force ? 0 : now + NOTIF_ANIMATION_COOLDOWN;
        showNotifications = false;
    }

    // Синхронизация жизненного цикла панели уведомлений с CSS-анимацией дока
    $: {
        if (showNotifications) {
            if (notifTimer) {
                clearTimeout(notifTimer);
                notifTimer = null;
            }
            isNotifInDom = true;
            isNotifActive = true;
        } else if (isNotifActive) {
            isNotifActive = false;
            if (notifTimer) clearTimeout(notifTimer);
            notifTimer = setTimeout(() => {
                isNotifInDom = false;
                notifTimer = null;
            }, 290);
        }
    }

    // Синхронизация жизненного цикла панели эпизодов с CSS-анимацией дока
    $: isReleaseActivePage = (viewportComponent == views[8] || viewportComponent == Release);
    $: {
        const shouldOpen = $episodesPanelStore.isOpen && $episodesPanelStore.release && isReleaseActivePage;
        if (shouldOpen) {
            if (episodesTimer) {
                clearTimeout(episodesTimer);
                episodesTimer = null;
            }
            activeRelease = $episodesPanelStore.release;
            isEpisodesInDom = true;
            isEpisodesActive = true;
        } else if (isEpisodesActive) {
            isEpisodesActive = false;
            if (episodesTimer) clearTimeout(episodesTimer);
            episodesTimer = setTimeout(() => {
                isEpisodesInDom = false;
                episodesTimer = null;
                if (!$episodesPanelStore.isOpen) {
                    activeRelease = null;
                }
            }, 290);
        }
    }

    let isPanelsPrewarmed = false;
    let prewarmTimeout = null;

    onMount(() => {
        // Фоновый разогрев V8-шаблонов и CSS-правил выезжающих панелей в окне
        const idleCallback = window.requestIdleCallback || ((cb) => setTimeout(cb, 900));
        const idleId = idleCallback(() => {
            isPanelsPrewarmed = true;
            prewarmTimeout = setTimeout(() => {
                isPanelsPrewarmed = false;
            }, 200);
        });
        return () => {
            if (window.cancelIdleCallback && idleId) window.cancelIdleCallback(idleId);
            if (prewarmTimeout) clearTimeout(prewarmTimeout);
        };
    });

    onDestroy(() => {
        if (notifTimer) clearTimeout(notifTimer);
        if (episodesTimer) clearTimeout(episodesTimer);
        if (prewarmTimeout) clearTimeout(prewarmTimeout);
    });
</script>

{#snippet defaultAvatar(callback)}
    <LeftMenuAvatar
        onClickCallback={callback}
        avatar={$userAvatarStore || "./assets/icons/defaultAvatar.svg"}
        {nCount}
        isNotificationsOpen={showNotifications}
        onNotificationClick={toggleNotifications}
    />
{/snippet}

<div
    class="left-dock"
    class:hide={viewportComponent == views[11]}
    class:has-notifications={isNotifActive}
    class:has-episodes={isEpisodesActive}
    class:settings-page={viewportComponent == views[7]}
>
    <div
        class="left-menu unselectable"
        class:settings-open={viewportComponent == views[7] || isNotifActive || isEpisodesActive}
    >
        <div class="top-menu-content">
            {#if !utoken}
                {@render defaultAvatar(() => updateViewportComponent(10))}
            {:else}
                {#await myProfile}
                    <LeftMenuAvatar
                        onClickCallback={() =>
                            updateViewportComponent(9, utoken.id)}
                        avatar={$userAvatarStore || "./assets/icons/defaultAvatar.svg"}
                        {nCount}
                        isNotificationsOpen={showNotifications}
                        onNotificationClick={toggleNotifications}
                    />
                {:then p}
                    <LeftMenuAvatar
                        onClickCallback={() =>
                            updateViewportComponent(9, utoken.id)}
                        avatar={$userAvatarStore || p?.profile?.avatar || "./assets/icons/defaultAvatar.svg"}
                        {nCount}
                        isNotificationsOpen={showNotifications}
                        onNotificationClick={toggleNotifications}
                    />
                {:catch}
                    <LeftMenuAvatar
                        onClickCallback={() =>
                            updateViewportComponent(9, utoken.id)}
                        avatar={$userAvatarStore || "./assets/icons/defaultAvatar.svg"}
                        {nCount}
                        isNotificationsOpen={showNotifications}
                        onNotificationClick={toggleNotifications}
                    />
                {/await}
            {/if}

            <LeftMenuButton
                icon={HomeIcon}
                selected={viewportComponent == views[0]}
                viewportComponentIndex={0}
                tooltip="Главная"
                argsComponent={{
                    typeReleases: $homeFeedType ?? 0
                }}
            />
            <LeftMenuButton
                icon={BookmarkIcon}
                selected={viewportComponent == views[1]}
                viewportComponentIndex={1}
                tooltip="Закладки"
                argsComponent={{
                    typeBookmark: $bookmarksType ?? 0,
                    sort: $bookmarksSort ?? 1
                }}
            />
            <LeftMenuButton
                icon={FriendsIcon}
                selected={viewportComponent == views[2]}
                viewportComponentIndex={2}
                tooltip="Друзья"
                argsComponent={{}}
            />
            <LeftMenuButton
                icon={CollectionIcon}
                selected={viewportComponent == views[3]}
                viewportComponentIndex={3}
                tooltip="Коллекции"
                argsComponent={{}}
            />
            <LeftMenuButton
                icon={DiscoverIcon}
                selected={viewportComponent == views[4]}
                viewportComponentIndex={4}
                tooltip="Каталог"
                argsComponent={{}}
            />
            <LeftMenuButton
                icon={SearchIcon}
                selected={viewportComponent == views[5]}
                viewportComponentIndex={5}
                tooltip="Поиск"
                argsComponent={{
                    query: null
                }}
            />
            <div class="feed-selector-section" class:hide-feed-selector={viewportComponent != views[0] && viewportComponent != views[1] && viewportComponent != views[3] && viewportComponent != views[13]}>
                <div class="feed-divider"></div>
                <FeedSelector {viewportComponent} {views} />
            </div>
        </div>
        <div class="bottom-menu-content">
            <LeftMenuButton
                icon={DownloadIcon}
                selected={viewportComponent == views[13]}
                viewportComponentIndex={13}
                tooltip="Загрузки"
                argsComponent={{}}
            />
            <LeftMenuButton
                icon={SettingsIcon}
                selected={viewportComponent == views[7]}
                viewportComponentIndex={7}
                tooltip="Настройки"
                argsComponent={{}}
            />
            <div class="sidebar-collapsed-reload-wrapper">
                <button
                    class="collapsed-reload-btn"
                    onclick={triggerReload}
                    title="Перезагрузить страницу (F5)"
                    aria-label="Перезагрузить страницу"
                >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                        <path d="M3 3v5h5"/>
                        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
                        <path d="M16 16h5v5"/>
                    </svg>
                </button>
            </div>
            <div class="sidebar-nav-history">
                <button 
                    class="nav-history-btn nav-reload-btn"
                    onclick={triggerReload}
                    title="Перезагрузить страницу (F5)"
                    aria-label="Перезагрузить страницу"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                        <path d="M3 3v5h5"/>
                        <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
                        <path d="M16 16h5v5"/>
                    </svg>
                </button>
                <div class="nav-history-divider"></div>
                <button 
                    class="nav-history-btn" 
                    class:disabled={!canGoBack}
                    disabled={!canGoBack}
                    onclick={goBack}
                    title="Назад (Alt+←)"
                    aria-label="Назад"
                >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M19 12H5M12 19l-7-7 7-7"/>
                    </svg>
                </button>
                <button 
                    class="nav-history-btn" 
                    class:disabled={!canGoForward}
                    disabled={!canGoForward}
                    onclick={goForward}
                    title="Вперёд (Alt+→)"
                    aria-label="Вперёд"
                >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M5 12h14M12 5l7 7-7 7"/>
                    </svg>
                </button>
            </div>
        </div>
    </div>

    {#if isNotifInDom}
        <aside class="sidebar-panel-wrapper notifications-wrapper flex-column">
            <Notifications
                showed={showNotifications}
                closeModal={() => closeNotifications(false)}
                on:closeModal={() => closeNotifications(false)}
            />
        </aside>
    {/if}

    {#if isEpisodesInDom && activeRelease}
        <aside class="sidebar-panel-wrapper episodes-wrapper flex-column">
            <EpisodesSidebarPanel
                release={activeRelease}
                onClose={() => episodesPanelStore.close(false)}
            />
        </aside>
    {/if}

    {#if isPanelsPrewarmed}
        <div
            class="prewarm-host"
            aria-hidden="true"
            tabindex="-1"
        >
            <aside class="sidebar-panel-wrapper episodes-wrapper flex-column">
                <EpisodesSidebarPanel release={null} />
            </aside>
            <aside class="sidebar-panel-wrapper notifications-wrapper flex-column">
                <Notifications showed={false} />
            </aside>
        </div>
    {/if}
</div>

<style>
    .prewarm-host {
        position: fixed;
        top: 0;
        left: 0;
        width: 1px;
        height: 1px;
        opacity: 0.001;
        pointer-events: none;
        overflow: hidden;
        contain: strict;
        z-index: -100;
    }

    .left-dock {
        display: flex;
        flex-direction: row;
        align-items: stretch;
        height: 100%;
        position: relative;
        z-index: 100;
        width: 212px;
        min-width: 212px;
        max-width: 212px;
        flex-shrink: 0;
        transition: width 0.28s cubic-bezier(0.25, 1, 0.5, 1),
                    min-width 0.28s cubic-bezier(0.25, 1, 0.5, 1),
                    max-width 0.28s cubic-bezier(0.25, 1, 0.5, 1);
        will-change: width;
        box-sizing: border-box;
    }

    .left-dock.hide {
        display: none !important;
    }

    .left-dock.settings-page {
        width: 80px;
        min-width: 80px;
        max-width: 80px;
    }

    .left-dock.has-notifications {
        width: 400px;
        min-width: 400px;
        max-width: 400px;
    }

    .left-dock.has-episodes {
        width: 340px;
        min-width: 340px;
        max-width: 340px;
    }

    .left-menu {
        display: flex;
        flex-direction: column;
        height: calc(100% - 24px);
        margin: 12px 0 12px 12px;
        background-color: rgba(26, 25, 25, 0.82);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: var(--radius-md, 16px);
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.35);
        align-items: flex-start;
        z-index: 100;
        width: 200px;
        min-width: 200px;
        transition: width 0.28s cubic-bezier(0.25, 1, 0.5, 1),
                    box-shadow 0.28s ease,
                    border-radius 0.28s ease;
        will-change: width;
        overflow: hidden;
        box-sizing: border-box;
        flex-shrink: 0;
        position: relative;
    }

    .left-menu.settings-open {
        width: 68px;
        min-width: 68px;
        border-top-right-radius: 0;
        border-bottom-right-radius: 0;
        border-right: 1px solid rgba(255, 255, 255, 0.06);
        box-shadow: none;
        transition: width 0.28s cubic-bezier(0.25, 1, 0.5, 1),
                    box-shadow 0.28s ease,
                    border-radius 0.28s ease;
    }

    .sidebar-panel-wrapper {
        height: calc(100% - 24px);
        margin: 12px 0 12px 0;
        display: flex;
        flex-direction: column;
        align-items: stretch;
        overflow: hidden;
        box-sizing: border-box;
        z-index: 50;
        flex: 1 1 0%;
        min-width: 0;
        position: relative;
    }

    .notifications-wrapper {
        min-width: 0;
    }

    .episodes-wrapper {
        min-width: 0;
    }

    .top-menu-content {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        margin-top: 14px;
    }

    .bottom-menu-content {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        margin-top: auto;
        width: 100%;
        margin-bottom: 14px;
    }

    .feed-selector-section {
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        margin-top: 4px;
        transition: opacity 0.25s ease;
    }

    .feed-divider {
        width: calc(100% - 24px);
        height: 1px;
        background: rgba(255, 255, 255, 0.07);
        margin: 4px 0 6px 0;
    }

    .hide-feed-selector,
    :global(.left-menu.settings-open) .feed-selector-section {
        display: none !important;
    }

    .sidebar-nav-history {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        width: calc(100% - 16px);
        margin: 6px 8px 0 8px;
        padding: 3px;
        height: 32px;
        background: rgba(255, 255, 255, 0.035);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 9px;
        box-sizing: border-box;
        gap: 4px;
        flex-shrink: 0;
        transition: background-color 0.2s ease, border-color 0.2s ease;
    }

    .nav-history-divider {
        width: 1px;
        height: 14px;
        background: rgba(255, 255, 255, 0.08);
        flex-shrink: 0;
        margin: 0 1px;
    }

    .nav-history-btn {
        flex: 1;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: transparent;
        border: 1px solid transparent;
        border-radius: 6px;
        color: var(--text-secondary, #a8a29e);
        cursor: pointer;
        padding: 0;
        outline: none;
        opacity: 0.85;
        transition: background-color 0.28s ease,
                    border-color 0.28s ease,
                    color 0.24s ease,
                    opacity 0.24s ease,
                    transform 0.15s ease;
    }

    .nav-history-btn:not(.disabled):hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.12);
        color: var(--text-primary, #ffffff);
        opacity: 1;
    }

    .nav-history-btn:not(.disabled):active {
        background: rgba(255, 255, 255, 0.14);
        border-color: rgba(255, 255, 255, 0.18);
        transform: scale(0.94);
    }

    .nav-history-btn.disabled {
        opacity: 0.22;
        cursor: default;
        pointer-events: none;
        color: var(--text-secondary, #666666);
        background: transparent;
        border-color: transparent;
        box-shadow: none;
    }

    :global(.left-menu.settings-open) .sidebar-nav-history {
        gap: 2px;
        padding: 2px;
    }
    .sidebar-collapsed-reload-wrapper {
        display: none;
        max-height: 0;
        opacity: 0;
        margin: 0 8px;
        transform: translateY(8px) scale(0.92);
        pointer-events: none;
        overflow: hidden;
        transition: max-height 0.25s cubic-bezier(0.16, 1, 0.3, 1),
                    opacity 0.22s ease,
                    transform 0.25s cubic-bezier(0.16, 1, 0.3, 1),
                    margin 0.25s cubic-bezier(0.16, 1, 0.3, 1);
        width: calc(100% - 16px);
        box-sizing: border-box;
    }

    .collapsed-reload-btn {
        width: 100%;
        height: 32px;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(255, 255, 255, 0.035);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 9px;
        color: var(--text-secondary, #a8a29e);
        cursor: pointer;
        padding: 0;
        outline: none;
        box-sizing: border-box;
        transition: background-color 0.2s ease,
                    border-color 0.2s ease,
                    color 0.2s ease,
                    transform 0.15s ease;
    }

    .collapsed-reload-btn:hover {
        background: rgba(255, 255, 255, 0.08);
        border-color: rgba(255, 255, 255, 0.12);
        color: var(--text-primary, #ffffff);
    }

    .collapsed-reload-btn:active {
        background: rgba(255, 255, 255, 0.14);
        border-color: rgba(255, 255, 255, 0.18);
        transform: scale(0.94);
    }

    :global(.left-menu.settings-open) .sidebar-collapsed-reload-wrapper {
        display: flex;
        max-height: 38px;
        opacity: 1;
        margin: 4px 8px 0 8px;
        transform: translateY(0) scale(1);
        pointer-events: auto;
    }

    :global(.left-menu.settings-open) .sidebar-nav-history {
        gap: 3px;
        padding: 3px;
    }

    :global(.left-menu.settings-open) .nav-reload-btn,
    :global(.left-menu.settings-open) .nav-history-divider {
        display: none !important;
    }
</style>
