<script>
    import Icon from "../elements/Icon.svelte";
    import NotificationIcon from "../../icons/notification.svg";
    import NotifiactionAvaliable from "../../icons/notificationAvaliable.svg";

    export let onClickCallback;
    export let avatar;
    export let tooltip = "Профиль";
    export let nCount = 0;
    export let onNotificationClick = null;
    export let isNotificationsOpen = false;

    function handleNotificationClick(e) {
        e.stopPropagation();
        if (onNotificationClick) {
            onNotificationClick();
        }
    }
</script>

<div class="left-menu-profile-row flex-row align-center" class:notif-active={isNotificationsOpen}>
    <button 
        class="profile-main-btn flex-row align-center" 
        onclick={onClickCallback} 
        data-tooltip={tooltip}
        title={tooltip}
    >
        <div class="avatar-icon-box flex-row align-center justify-center">
            <img 
                width="38" 
                height="38" 
                src={avatar || "./assets/icons/defaultAvatar.svg"} 
                alt="avatar" 
                onerror={(e) => e.target.src = "./assets/icons/defaultAvatar.svg"}
            />
        </div>
        <span class="profile-text">{tooltip}</span>
    </button>

    <button 
        class="profile-notif-btn flex-row align-center justify-center" 
        onclick={handleNotificationClick}
        title={nCount > 0 ? `Уведомления (${nCount})` : "Уведомления"}
        aria-label="Уведомления"
    >
        <div class="notif-icon-box">
            <Icon 
                src={nCount > 0 ? NotifiactionAvaliable : NotificationIcon} 
                size={{ width: 20, height: 20 }} 
                varColor={nCount > 0 ? "--accent-primary" : "--main-text-color"} 
            />
            {#if nCount > 0}
                <span class="notif-badge">{nCount > 99 ? '99+' : nCount}</span>
            {/if}
        </div>
    </button>
</div>

<style>
    .left-menu-profile-row {
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: flex-start;
        height: 48px;
        width: calc(100% - 16px);
        margin: 6px 8px 12px 8px;
        background: transparent;
        border: none;
        box-sizing: border-box;
        flex-shrink: 0;
        gap: 4px;
    }

    .profile-main-btn {
        flex: 1 1 auto;
        min-width: 0;
        height: 100%;
        display: flex;
        flex-direction: row;
        align-items: center;
        justify-content: flex-start;
        padding: 0 8px;
        border-radius: 12px;
        background: transparent;
        border: none;
        cursor: pointer;
        outline: none;
        overflow: hidden;
        transition: background-color 0.2s ease;
    }

    .profile-main-btn:hover {
        background-color: rgba(255, 255, 255, 0.06);
    }

    .avatar-icon-box {
        width: 38px;
        height: 38px;
        flex-shrink: 0;
    }

    .avatar-icon-box img {
        width: 38px;
        height: 38px;
        border-radius: 50%;
        object-fit: cover;
        display: block;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
    }

    .profile-main-btn:hover img {
        transform: scale(1.06);
        box-shadow: 0 0 10px rgba(255, 255, 255, 0.25);
    }

    .profile-text {
        margin-left: 12px;
        font-size: 14px;
        font-weight: 600;
        color: var(--text-primary, #ffffff);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        opacity: 1;
        transform: translateX(0);
        transition: opacity 0.25s cubic-bezier(0.16, 1, 0.3, 1), transform 0.32s cubic-bezier(0.16, 1, 0.3, 1);
        pointer-events: none;
        text-align: left;
    }

    .profile-notif-btn {
        width: 40px;
        min-width: 40px;
        height: 40px;
        background: transparent;
        border: none;
        border-radius: 10px;
        cursor: pointer;
        padding: 0;
        margin: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        outline: none;
        opacity: 0.7;
        will-change: opacity, transform;
        transition: background-color 0.2s ease, opacity 0.2s ease, transform 0.15s ease;
    }

    .profile-notif-btn:hover {
        background-color: rgba(255, 255, 255, 0.06);
        opacity: 1;
    }

    .profile-notif-btn:active {
        transform: scale(0.94);
    }

    .profile-notif-btn:hover :global(svg) {
        transform: scale(1.08);
        transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }

    .notif-icon-box {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
    }

    .notif-badge {
        position: absolute;
        top: -3px;
        right: -5px;
        min-width: 14px;
        height: 14px;
        padding: 0 3px;
        border-radius: 7px;
        background: var(--accent-primary, #ff6b4a);
        color: #ffffff;
        font-size: 9px;
        font-weight: 700;
        line-height: 14px;
        text-align: center;
        box-shadow: 0 0 6px var(--accent-glow, rgba(255, 107, 74, 0.6));
        pointer-events: none;
    }

    :global(.left-menu.settings-open) .profile-text {
        opacity: 0;
        transform: translateX(-10px);
        width: 0;
        margin: 0;
    }

    :global(.left-menu.settings-open) .profile-notif-btn {
        width: 0;
        min-width: 0;
        opacity: 0;
        pointer-events: none;
        overflow: hidden;
    }

    :global(.left-menu.settings-open) .profile-main-btn {
        justify-content: center;
        padding: 0;
    }

    :global(.left-menu.settings-open) .left-menu-profile-row.notif-active {
        justify-content: center;
    }

    :global(.left-menu.settings-open) .left-menu-profile-row.notif-active .profile-main-btn {
        display: none;
    }

    :global(.left-menu.settings-open) .left-menu-profile-row.notif-active .profile-notif-btn {
        width: 44px;
        min-width: 44px;
        height: 44px;
        opacity: 1;
        pointer-events: auto;
        overflow: visible;
        background: rgba(255, 107, 74, 0.18);
        border: 1px solid rgba(255, 107, 74, 0.35);
        border-radius: 12px;
        box-shadow: 0 0 10px rgba(255, 107, 74, 0.25);
    }

    :global(.left-menu.settings-open) .left-menu-profile-row.notif-active .profile-notif-btn:hover {
        background: rgba(255, 107, 74, 0.28);
        border-color: rgba(255, 107, 74, 0.5);
    }
</style>