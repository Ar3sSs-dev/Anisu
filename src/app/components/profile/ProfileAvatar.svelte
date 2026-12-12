<script>
    export let src, alt;
    export let size = {
        width: 100,
        height: 100
    };
    export let skeletonZIndex = 0;
    export let isOnline = false;
    export let outlineWidth = 4;

    let isLoaded = false;
</script>

<div class="profile-avatar" class:avatar-online={isOnline} style="--outline-width: {outlineWidth}px; --width: {size.width}px; --height: {size.height}px; --z-index: {skeletonZIndex}">
    <div class="avatar-skeleton" class:hide={isLoaded}></div>
    <img src="{src}" alt="{alt ?? "Avatar"}" onload={() => (isLoaded = true)} width="{size.width}px" height="{size.height}px" />
</div>

<style>
    .profile-avatar img {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        display: block;
    }

    .avatar-online {
        outline: var(--outline-width) solid var(--good-reputation-color);
        border-radius: 50%;
    }

    .profile-avatar {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        width: var(--width);
        height: var(--height);
        max-width: var(--width);
        max-height: var(--height);
        border-radius: 50%;
        overflow: hidden;
        flex-shrink: 0;
    }

    .avatar-skeleton {
        width: 100%;
        height: 100%;
        position: absolute;
        border-radius: 50%;
        background-color: var(--skeleton-background-color);
        animation: skeletonAnimation 3s ease-in-out 100ms infinite forwards;
    }
</style>