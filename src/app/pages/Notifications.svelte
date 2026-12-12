<script>
    import { onMount, onDestroy, createEventDispatcher } from "svelte";
    import Icon from "../components/elements/Icon.svelte";
    import CloseIcon from "../icons/close.svg";
    import DeleteIcon from "../icons/delete.svg";
    import { notificationCount } from "../components/stores/notificationCount";
    import { notificationsList } from "../components/stores/notificationsList";
    import { drawerTransition } from "../components/gui/drawerTransition";
    import utils from "../utils";

    let notificationsContainer = null;
    export let showed = true;
    export let closeModal = null;
    const dispatchEvent = createEventDispatcher();

    function close() {
        if (closeModal) closeModal();
        dispatchEvent("closeModal");
    }

    function handleClickOutside(e) {
        if (!notificationsContainer) return;
        // Клик внутри самой панели уведомлений — не закрываем
        if (notificationsContainer.contains(e.target)) return;
        // Клик по кнопке колокольчика — пусть управляет собственный toggle
        const notifBtn = e.target.closest && e.target.closest(".profile-notif-btn");
        if (notifBtn) return;

        close();
    }

    function getNotificationImage(notification) {
        switch (notification.type) {
            case "myCollection":
                return notification.collection_comment?.profile?.avatar || "./assets/icons/defaultAvatar.svg";
            case "relatedRelease":
                return notification.release?.image || "";
            case "friend":
                return notification.by_profile?.avatar || "./assets/icons/defaultAvatar.svg";
            case "episode":
                return notification.release?.image || "";
            default:
                return "./assets/icons/defaultAvatar.svg";
        }
    }

    function getNotificationText(notification) {
        switch (notification.type) {
            case "myCollection":
                return `Новый комментарий в коллекции <b>"${notification.collection_comment?.collection?.title || ''}"</b> от <b>${notification.collection_comment?.profile?.login || ''}</b>: ${notification.collection_comment?.message || ''}`;
            case "relatedRelease":
                return `Появился новый связанный релиз <b>"${notification.release?.title_ru || ''}"</b>`;
            case "friend":
                return `Новый запрос в друзья от <b>"${notification.by_profile?.login || ''}"</b>`;
            case "episode":
                return `Вышла новая <b>${notification.episode?.position} серия</b> для релиза <b>"${notification.release?.title_ru || ''}"</b>`;
            default:
                return notification.message || "Новое уведомление";
        }
    }

    function notificationClick(e, notification) {
        const targetId = notification._localId || notification.timestamp;
        
        $notificationsList = $notificationsList.filter(n => {
            const nId = n._localId || n.timestamp;
            return nId !== targetId;
        });
        
        window.notificationsApi.save($notificationsList);
        notificationCount.set($notificationsList.length);

        switch (notification.type) {
            case "myCollection":
                if (window.updateViewportComponent && notification.collection_comment?.collection?.id) {
                    window.updateViewportComponent(12, {
                        id: notification.collection_comment.collection.id,
                    });
                }
                break;
            case "relatedRelease":
                if (window.updateViewportComponent && notification.release?.id) {
                    window.updateViewportComponent(8, { id: notification.release.id });
                }
                break;
            case "friend":
                if (window.updateViewportComponent && notification.by_profile?.id) {
                    window.updateViewportComponent(9, notification.by_profile.id);
                }
                break;
            case "episode":
                if (window.updateViewportComponent && notification.release?.id) {
                    window.updateViewportComponent(8, { id: notification.release.id });
                }
                break;
        }

        close();
    }

    function clearAll() {
        $notificationsList = [];
        notificationCount.set(0);
        window.notificationsApi.save([]);
        if (window.anixApi?.notification?.removeAllNotifications) {
            window.anixApi.notification.removeAllNotifications().catch(console.error);
        }
    }

    onMount(() => {
        const timer = setTimeout(() => {
            document.addEventListener("click", handleClickOutside);
        }, 50);

        return () => {
            clearTimeout(timer);
            document.removeEventListener("click", handleClickOutside);
        };
    });
</script>

<div
    class="notifications-panel-inner flex-column"
    bind:this={notificationsContainer}
    aria-label="Панель уведомлений"
>
    <div class="notifications-panel-header flex-row align-center justify-between">
        <div class="notifications-title-box flex-row align-center">
            <span class="notifications-title">Уведомления</span>
            {#if $notificationCount > 0}
                <span class="notifications-badge">{$notificationCount > 99 ? '99+' : $notificationCount}</span>
            {/if}
        </div>
        <div class="header-actions flex-row align-center">
            {#if $notificationsList && $notificationsList.length > 0}
                <button
                    class="notif-action-btn"
                    title="Очистить все"
                    onclick={clearAll}
                    aria-label="Очистить все уведомления"
                >
                    <Icon
                        src={DeleteIcon}
                        size={{ width: 14, height: 14 }}
                        varColor="--text-secondary"
                    />
                </button>
            {/if}
            <button
                class="notif-action-btn"
                title="Закрыть (Esc)"
                onclick={close}
                aria-label="Закрыть уведомления"
            >
                <Icon
                    src={CloseIcon}
                    size={{ width: 13, height: 13 }}
                    varColor="--text-secondary"
                />
            </button>
        </div>
    </div>

    <div class="notifications-list flex-column">
        {#if !$notificationsList || $notificationsList.length === 0}
            <div class="notifications-empty flex-column align-center justify-center">
                <span class="empty-icon">🔔</span>
                <span class="empty-text">Нет новых уведомлений</span>
            </div>
        {:else}
            {#each $notificationsList as notification (notification.id || Math.random())}
                <button
                    class="notification-item flex-row"
                    onclick={() => handleNotificationClick(notification)}
                >
                    <div class="notification-avatar-box">
                        <img
                            class="notification-avatar"
                            src={getNotificationImage(notification)}
                            alt="avatar"
                            onerror={(e) => e.target.src = "./assets/icons/defaultAvatar.svg"}
                        />
                    </div>
                    <div class="notification-body flex-column">
                        <div class="notification-text">
                            {@html getNotificationText(notification)}
                        </div>
                        <span class="notification-time"
                            >{utils.returnTimeString(
                                notification.timestamp * 1000,
                            )}</span
                        >
                    </div>
                </button>
            {/each}
        {/if}
    </div>
</div>

<style>
    .notifications-panel-inner {
        width: 320px;
        min-width: 320px;
        max-width: 320px;
        height: 100%;
        position: absolute;
        right: 0;
        top: 0;
        bottom: 0;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        background-color: rgba(26, 25, 25, 0.82);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-left: none;
        border-top-right-radius: 16px;
        border-bottom-right-radius: 16px;
        box-shadow: 12px 8px 32px rgba(0, 0, 0, 0.35);
        box-sizing: border-box;
        z-index: 50;
    }

    .notifications-panel-header {
        padding: 16px 14px 12px 14px;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        background: rgba(26, 25, 25, 0.5);
        flex-shrink: 0;
        box-sizing: border-box;
    }

    .notifications-title-box {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 8px;
    }

    .notifications-title {
        font-size: 15px;
        font-weight: 700;
        color: var(--text-primary, #ffffff);
        letter-spacing: 0.02em;
    }

    .notifications-badge {
        font-size: 10px;
        font-weight: 700;
        color: #ffffff;
        background: var(--accent-primary, #ff6b4a);
        padding: 1px 6px;
        border-radius: 10px;
        line-height: 14px;
        box-shadow: 0 0 6px var(--accent-glow, rgba(255, 107, 74, 0.45));
    }

    .header-actions {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 6px;
    }

    .notif-action-btn {
        width: 28px;
        height: 28px;
        border-radius: 7px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.06);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        padding: 0;
        outline: none;
        transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
    }

    .notif-action-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.15);
    }

    .notif-action-btn:active {
        transform: scale(0.92);
    }

    .notifications-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px;
        overflow-y: auto;
        overflow-x: hidden;
        flex: 1;
        box-sizing: border-box;
    }

    .notify-empty {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 220px;
        gap: 8px;
        color: var(--text-secondary, #777777);
    }

    .empty-icon {
        font-size: 32px;
        opacity: 0.35;
    }

    .empty-text {
        font-size: 13px;
        font-weight: 500;
        color: var(--text-secondary, #888888);
    }

    .notification-card {
        width: 100%;
        margin: 0;
        padding: 10px 12px;
        gap: 10px;
        background: rgba(255, 255, 255, 0.035);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 12px;
        display: flex;
        flex-direction: row;
        align-items: flex-start;
        cursor: pointer;
        outline: none;
        transition: background-color 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
        box-sizing: border-box;
        text-align: left;
    }

    .notification-card:hover {
        background: rgba(255, 255, 255, 0.07);
        border-color: rgba(255, 255, 255, 0.12);
    }

    .notification-card:active {
        transform: scale(0.98);
    }

    .notification-icon {
        width: 44px;
        height: 44px;
        min-width: 44px;
        border-radius: 10px;
        object-fit: cover;
        flex-shrink: 0;
        background: rgba(255, 255, 255, 0.05);
    }

    .notification-content {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
    }

    .notification-text {
        font-size: 12.5px;
        color: var(--text-primary, #ffffff);
        line-height: 1.38;
        text-align: left;
        word-break: break-word;
    }

    .notification-date {
        font-size: 11px;
        color: var(--text-secondary, #888888);
        margin-top: 5px;
        text-align: left;
    }
</style>
