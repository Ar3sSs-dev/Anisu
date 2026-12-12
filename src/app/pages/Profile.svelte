<script>
    export let args;

    import Preloader from "../components/gui/Preloader.svelte";
    import BookmarkTypes from "../components/elements/BookmarkTypes.svelte";
    import WatchDynamic from "../components/profile/WatchDynamic.svelte";
    import ViewAllButton from "../components/buttons/ViewAllButton.svelte";
    import BookmarkStatsInfo from "../components/profile/BookmarkStatsInfo.svelte";
    import FriendList from "../components/profile/FriendList.svelte";
    import AnimeCardRow from "../components/profile/AnimeCardRow.svelte";
    import MainProfileInfo from "../components/profile/MainProfileInfo.svelte";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import BaseModal from "../components/modal/BaseModal.svelte";
    import FriendsModal from "../components/profile/FriendsModal.svelte";
    import VotedReleasesModal from "../components/profile/VotedReleasesModal.svelte";
    import Bookmarks from "./Bookmarks.svelte";
    import BaseAltButton from "../components/buttons/BaseAltButton.svelte";
    import NetworkErrorPlaceholder from "../components/gui/NetworkErrorPlaceholder.svelte";

    let showFriendsModal, showBookmarksModal, showVotesReleasesModal = false;
    let modalSubTitle = null;

    import { optimisticVotes } from "../stores.js";
    import { get } from "svelte/store";

    function resolveProfileId() {
        if (typeof args === 'number' || typeof args === 'string') return args;
        if (args && typeof args === 'object' && args.id) return args.id;
        try {
            const raw = localStorage.getItem("user_token");
            if (raw && raw !== "null") {
                const parsed = JSON.parse(raw);
                if (parsed?.id) return parsed.id;
            }
        } catch (_) {}
        return args;
    }

    async function getProfile() {
        const profileId = resolveProfileId();
        const profileInfo = await anixApi.profile.info(profileId);
        
        // Apply optimistic updates
        if (profileInfo && profileInfo.profile && profileInfo.profile.votes) {
            const overrides = get(optimisticVotes);
            let mergedVotes = [...profileInfo.profile.votes];
            
            for (const [idStr, update] of Object.entries(overrides)) {
                const id = parseInt(idStr);
                const existingIndex = mergedVotes.findIndex(v => v.id === id);
                
                if (update.vote === 0) {
                    if (existingIndex !== -1) mergedVotes.splice(existingIndex, 1);
                } else {
                    if (existingIndex !== -1) {
                        mergedVotes[existingIndex].my_vote = update.vote;
                        // To force reactivity, we update the reference
                        mergedVotes[existingIndex] = { ...mergedVotes[existingIndex] };
                    } else if (update.releaseData) {
                        // It's a new vote for a release that wasn't in the cached list
                        mergedVotes.unshift({
                            id: id,
                            title: update.releaseData.title_ru,
                            title_ru: update.releaseData.title_ru,
                            my_vote: update.vote,
                            image: update.releaseData.image,
                            voted_at: update.timestamp
                        });
                    }
                }
            }
            
            // Re-sort by voted_at descending
            mergedVotes.sort((a, b) => b.voted_at - a.voted_at);
            profileInfo.profile.votes = mergedVotes;
        }

        return {
            profileInfo: profileInfo,
            blogInfo: await anixApi.channel.getBlog(profileId).catch(() => null),
            friendsInfo: await anixApi.profile.getFriends({id: profileId, page: 0}).catch(() => null),
        }
    }

    let profile = getProfile();

    profile.then((data) => {
        if (!data || !data.profileInfo || !data.profileInfo.profile) return;
        discordRPC.setActivity({
            type: 3,
            state: `Смотрит профиль ${data.profileInfo.profile.login}`,
            details: "Anisu",
            largeImageKey: `anidesk-transparent`,
            largeImageText: 'Anisu - Anixart Client',
            instance: true,
            buttons: [
                { label: "Ссылка на профиль", url: `https://anixart.tv/profile/${data.profileInfo.profile.id}` },
                { label: "GitHub проекта", url: "https://github.com/Ar3sSs-dev/re-AniDesk" },
            ],
        });
    }).catch(() => {});
    
</script>

{#await profile}
    <Preloader />
{:then p}
    {#if p && p.profileInfo && p.profileInfo.profile}
        {#key modalSubTitle}
        <MetaInfo subTitle={`${modalSubTitle ? `${modalSubTitle} | ` : ``}Профиль ${p.profileInfo.profile.login}`} />
        {/key}
        <div class="profile-container">
            {#if p.blogInfo?.channel?.cover}
    <div class="profile-cover">
        <img height="400" src={p.blogInfo.channel.cover} alt={p.profileInfo.profile.login} />
    </div>
    {/if}
    <div class="profile" class:cover-margin={p.blogInfo?.channel?.cover} class:minify-margin={!p.blogInfo?.channel?.cover}>
        <MainProfileInfo profile={p.profileInfo.profile} isMyProfile={p.profileInfo.is_my_profile} hasCover={Boolean(p.blogInfo?.channel?.cover)} on:updateProfile={async () => profile = await getProfile()}/>
        {#if p.profileInfo.profile.is_counts_hidden || p.profileInfo.profile.is_stats_hidden || p.profileInfo.profile.is_social_hidden}
        <div class="profile-info-hidden">
            У пользователя установлены настройки приватности. Некоторая информация может быть для вас недоступна.
        </div>
        {/if}
        <div class="profile-stats-dynamics-row flex-row">
            {#if !p.profileInfo.profile.is_stats_hidden}    
            <div class="profile-info-stats">
                <div class="stats-title"><span class=stats-text>Статистика</span> <ViewAllButton onClickCallback={() => {
                    if (p.profileInfo.is_my_profile) updateViewportComponent(1, {typeBookmark: 0, sort: 1});
                    else showBookmarksModal = true;
                }}/></div>
                <BookmarkTypes --bookmark-radius="10px" --bookmark-height="28px" types={{
                    watching: p.profileInfo.profile.watching_count, 
                    plan: p.profileInfo.profile.plan_count, 
                    completed: p.profileInfo.profile.completed_count, 
                    hold_on: p.profileInfo.profile.hold_on_count, 
                    dropped: p.profileInfo.profile.dropped_count}} 
                    />

                <BookmarkStatsInfo item={p.profileInfo.profile} />
                <div class="stats-watch">
                    <div>Просмотрено серий: <span>{p.profileInfo.profile.watched_episode_count}</span></div>
                    <div>Время просмотра: <span>~ {utils.returnFullStringTime(p.profileInfo.profile.watched_time)}</span></div> 
                </div>
            </div>
            {/if}

            {#if p.profileInfo.profile.watch_dynamics.length > 0 && !p.profileInfo.profile.is_counts_hidden}
            <div class="profile-dynamic-watch">
                <div class="stats-title"><span class="stats-text">Динамика просмотра</span></div>
                <WatchDynamic src={p.profileInfo.profile.watch_dynamics} />
            </div>
            {/if}
        </div>

        {#if (p.profileInfo.is_my_profile && p.friendsInfo?.content?.length > 0) || (p.profileInfo.profile.friend_status == 2 && p.friendsInfo?.content?.length > 0) || (!p.profileInfo.profile.is_private && p.friendsInfo?.content?.length > 0)}
        <div class="container">
            <div class="profile-friends">
                <div class="profile-friends-header">
                    <span>Друзья</span>
                    {#if p.profileInfo.profile.friend_count > 5}
                        <ViewAllButton onClickCallback={() => showFriendsModal = true}/>
                    {/if}
                </div>
                <FriendList friendsInfo={p.friendsInfo} />
            </div>
        </div>
        {/if}
        {#if p.profileInfo.profile.votes.length > 0}
        <div class="container">
            <div class="release-rates">
                <div class="release-rates-header">
                    Оценка релизов
                    {#if p.profileInfo.profile.votes.length >= 5}
                        <ViewAllButton onClickCallback={() => showVotesReleasesModal = true}/>
                    {/if}
                </div>
                <AnimeCardRow releases={p.profileInfo.profile.votes} type="rate" />
            </div>
        </div>
        {/if}

        {#if p.profileInfo.profile.history.length > 0 && !p.profileInfo.profile.is_counts_hidden}
        <div class="container">
            <div class="watch-history">
                <div class="watch-history-header">
                    История просмотра
                </div>
                <AnimeCardRow releases={p.profileInfo.profile.history} type="watched" />
            </div>
        </div>
        {/if}
    </div>
    <BaseModal modalComponent={FriendsModal} showed={showFriendsModal} modalArgs={p.profileInfo.profile} bind:modalTitle={modalSubTitle} on:closeModal={() => showFriendsModal = false} />
    <BaseModal modalComponent={Bookmarks} showed={showBookmarksModal} modalArgs={{ id: p.profileInfo.profile.id, isModal: true, typeBookmark: 1, sort: 1 }} modalSize={{width: "80%", height: "90%"}} bind:modalTitle={modalSubTitle} on:closeModal={() => showBookmarksModal = false} />
    <BaseModal modalComponent={VotedReleasesModal} showed={showVotesReleasesModal} modalArgs={{ id: p.profileInfo.profile.id }} bind:modalTitle={modalSubTitle} modalSize={{width: "80%", height: "70%"}} />
        </div>
    {:else}
        <div class="notify-center">
            <span class="third-text">Профиль не найден или недоступен</span>
        </div>
    {/if}
{:catch error}
    <NetworkErrorPlaceholder
        title="Ошибка при загрузке профиля"
        message={error?.message || "Не удалось связаться с сервером. Проверьте подключение к интернету."}
        onRetry={() => { profile = getProfile(); }}
    />
{/await}

<style>
    .watch-history-header {
        font-size: 24px;
        color: var(--main-text-color);
        margin-bottom: 20px;
        margin-top: 10px;
        font-weight: 500;
    }


    .watch-history {
        display: flex;
        flex-direction: column;
        width: 100%;
    }

    .stats-title {
        display: flex;
        flex-direction: row;
        align-items: center;
    }

    .release-rates {
        display: flex;
        flex-direction: column;
        width: 100%;
        margin-top: 15px;
    }

    .release-rates-header {
        font-size: 24px;
        color: var(--main-text-color);
        margin-bottom: 20px;
        font-weight: 500;
        display: flex;
        flex-direction: row;
        align-items: center;
    }

    .profile-friends-header {
        display: flex;
        flex-direction: row;
        align-items: center;
    }

    .profile-container {
        display: flex;
        flex-direction: column;
        align-items: center;
        width: 100%;
        height: max-content;
        position: relative;
        padding-bottom: 50px;
    }

    .profile-cover {
        width: 100%;
        height: 400px;
        overflow: hidden;
        -webkit-box-shadow: 0px 9px 8px 0px rgba(0, 0, 0, 0.2);
        -moz-box-shadow: 0px 9px 8px 0px rgba(0, 0, 0, 0.2);
        box-shadow: 0px 9px 8px 0px rgba(0, 0, 0, 0.2);
        position: absolute;
    }

    .profile-cover img {
        width: 100%;
        object-fit: cover;
        object-position: center;
    }
    
    .profile {
        z-index: 1;
        width: 100%;
        max-width: 1200px;
        min-width: 860px;
        margin: 0 auto;
        padding: 0 32px 48px 32px;
        box-sizing: border-box;
    }

    .profile.cover-margin {
        margin-top: 312px;
    }

    .profile.minify-margin {
        margin-top: 32px;
    }

    .profile-stats-dynamics-row {
        display: flex;
        flex-direction: row;
        width: 100%;
        gap: 32px;
        margin-top: 24px;
        align-items: flex-start;
    }

    .profile-info-stats {
        flex: 1.1;
        display: flex;
        flex-direction: column;
        justify-content: flex-start;
    }

    .profile-info-stats span {
        font-size: 24px;
        font-weight: 500;
        margin-bottom: 10px;
    }

    .stats-watch {
        display: flex;
        flex-direction: row;
        align-items: center;
        margin-top: 8px;
        color: var(--third-text-color);
        font-size: 16px;
    }

    .stats-watch div {
        margin-right: 15px;
    }

    .stats-watch span {
        font-size: 16px;
        font-weight: 500;
        color: var(--main-text-color);
    }

    .container {
        display: flex;
        flex-direction: row;
        width: 100%;
    }

    .profile-info-hidden {
        display: flex;
        flex-direction: row;
        font-size: 14px;
        color: var(--secondary-text-color);
        font-weight: 500;
        margin-top: 15px;
        box-shadow: inset 0 0 0 2px var(--secondary-text-color);
        border-radius: 10px;
        width: 100%;
        padding: 15px;
    }

    .profile-dynamic-watch {
        flex: 0.9;
        display: flex;
        flex-direction: column;
        font-size: 24px;
        color: var(--main-text-color);
        font-weight: 500;
    }

    .profile-friends {
        display: flex;
        flex-direction: column;
        font-size: 24px;
        color: var(--main-text-color);
        font-weight: 500;
        margin-top: 24px;
        width: 100%;
    }
    .notify-center {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 40px 20px;
        text-align: center;
        width: 100%;
        max-width: 480px;
        margin: 40px auto;
        box-sizing: border-box;
    }

    .third-text {
        font-size: 16px;
        color: var(--third-text-color, #777);
    }
</style>