<script>
    import LeftReleaseBaseButton from "../components/buttons/LeftReleaseBaseButton.svelte";
    import Preloader from "../components/gui/Preloader.svelte";
    import RatingGraph from "../components/release/RatingGraph.svelte";
    import BookmarkTypes from "../components/elements/BookmarkTypes.svelte";
    import CommentItem from "../components/elements/CommentItem.svelte";
    import AgeRate from "../components/release/AgeRate.svelte";
    import Slider from "../components/elements/Slider.svelte";
    import RelatedReleases from "../components/release/RelatedReleases.svelte";
    import AnimePoster from "../components/release/AnimePoster.svelte";
    import BaseModal from "../components/modal/BaseModal.svelte";
    import { episodesPanelStore } from "../components/stores/episodesPanelStore.js";
    import ViewAllButton from "../components/buttons/ViewAllButton.svelte";
    import CommentsModal from "../components/release/CommentsModal.svelte";
    import RelatedReleasesModal from "../components/release/RelatedReleasesModal.svelte";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import NotFound from "./NotFound.svelte";
    import Icon from "../components/elements/Icon.svelte";
    import FavoriteIcon from "../icons/favorite.svg";
    import PlayIcon from "../icons/play.svg";
    import BookmarkStatsInfo from "../components/profile/BookmarkStatsInfo.svelte";
    import AuthPlaceholder from "./AuthPlaceholder.svelte";
    import NotAvaliable from "./NotAvaliable.svelte";
    import UserRating from "../components/release/UserRating.svelte";
    import utils from "../utils.js";
    import { onDestroy } from "svelte";

    export let args;
    let release = anixApi.release.info(args?.id, true);

    function updateDiscordRpc(data) {
        if (!data?.release) return;
        discordRPC.setActivity({
            type: 3,
            state: "На странице релиза",
            details: (data.release.title_ru || data.release.title || "").slice(0, 127),
            largeImageKey: "anidesk-transparent",
            largeImageText: "Anisu - Anixart Client",
            instance: true,
            buttons: [
                {
                    label: "Ссылка на релиз",
                    url: `https://anixart.app/release/${data.release.id}`,
                },
                { label: "GitHub проекта", url: "https://github.com/Ar3sSs-dev/re-AniDesk" },
            ],
        });
    }

    release.then(updateDiscordRpc).catch(() => {});

    function retryLoadRelease() {
        if (args?.id) {
            release = anixApi.release.info(args.id, true);
            release.then(updateDiscordRpc).catch(() => {});
        }
    }

    let showSelectEpisodeModal = false,
        showCommentsModal = false,
        showRelatedReleasesModal = false,
        showAuthModal = false,
        showNotAvaliableModal = false;
    let modalSubTitle = null;

    function toggleEpisodesPanel(releaseData) {
        episodesPanelStore.toggle(releaseData);
    }

    $: if (args?.id) {
        showSelectEpisodeModal = false;
        showCommentsModal = false;
        showRelatedReleasesModal = false;
        showAuthModal = false;
        showNotAvaliableModal = false;
        modalSubTitle = null;
    }

    import { tick } from "svelte";

    let releaseNewComments = [];
    let releaseCommentText = "";
    let releaseIsSpoiler = false;
    let isSubmittingComment = false;
    let releaseCommentError = "";
    let releaseReplyTarget = null;
    let commentInputElem = null;

    async function handleReplyOnRelease(target) {
        releaseReplyTarget = target;
        await tick();
        if (commentInputElem) {
            commentInputElem.scrollIntoView({ behavior: "smooth", block: "center" });
            commentInputElem.focus();
        }
    }

    function cancelReleaseReply() {
        releaseReplyTarget = null;
    }

    async function submitReleaseComment(releaseId) {
        const text = releaseCommentText.trim();
        if (!text || isSubmittingComment) return;

        if (!anixApi?.client?.token) {
            showAuthModal = true;
            return;
        }

        isSubmittingComment = true;
        releaseCommentError = "";

        try {
            const payload = {
                message: text,
                isSpoiler: releaseIsSpoiler,
                parentCommentId: releaseReplyTarget ? releaseReplyTarget.commentId : null,
                replyToProfileId: releaseReplyTarget ? releaseReplyTarget.authorId : null,
            };

            const res = await anixApi.release.addComment(releaseId, payload);
            if (res && (res.code === 0 || res.comment)) {
                if (!releaseReplyTarget && res.comment) {
                    releaseNewComments = [res.comment, ...releaseNewComments];
                }
                releaseCommentText = "";
                releaseReplyTarget = null;
                releaseIsSpoiler = false;
            } else {
                releaseCommentError = res?.message || "Не удалось отправить комментарий";
                setTimeout(() => (releaseCommentError = ""), 4000);
            }
        } catch (err) {
            console.error("Error submitting comment on release:", err);
            releaseCommentError = err?.message || "Ошибка отправки";
            setTimeout(() => (releaseCommentError = ""), 4000);
        } finally {
            isSubmittingComment = false;
        }
    }

    let isFavorite = false;
    let favoriteCount = 0;

    import { notifyBookmarkChange } from "../components/stores/bookmarkUpdateStore.js";

    async function setFavorite(i) {
        isFavorite
            ? anixApi.release.removeFavorite(args.id)
            : anixApi.release.addFavorite(args.id);

        changeFavorite(i);
        setFavoriteCount(i ? favoriteCount + 1 : favoriteCount - 1);
        notifyBookmarkChange(args.id, null, i);
    }

    function setFavoriteCount(i) {
        favoriteCount = i;
    }

    function changeFavorite(i) {
        isFavorite = i;
    }

    function returnSoonText(release) {
        if (release.aired_on_date != 0) {
            const d = new Date(release.aired_on_date * 1000);
            return `${d.getDate()} ${d.toLocaleDateString("ru-RU", { month: "short" })}. ${d.getFullYear()} г.`;
        }

        if (release.year)
            return `${utils.seasons[release.season] !== null ? `${utils.seasons[release.season]}, ` : ""}${release.year} г.`;

        return "Скоро";
    }

    function openGenreSearch(genre) {
        if (typeof window.updateViewportComponent === "function") {
            window.updateViewportComponent(5, { query: genre });
        }
    }
</script>

{#await release}
    <Preloader />
{:then r}
    {#if r.release == null || r.code == 2}
        <NotFound />
    {:else}
        {setFavoriteCount(r.release.favorites_count)}
        {changeFavorite(r.release.is_favorite)}
        {#key modalSubTitle}
            <MetaInfo
                subTitle={modalSubTitle === null
                    ? r.release.title_ru
                    : `${modalSubTitle} | ${r.release.title_ru}`}
            />
        {/key}

        <div class="release-page-container flex-column" tabindex="-1">
            <!-- 1. HERO SECTION (Шапка с постером, метаданными и кнопками) -->
            <div class="hero-section flex-row">
                <!-- Ambient Backdrop: физически изолирован строго в пределах карточки тайтла -->
                <div class="hero-ambient-container" aria-hidden="true">
                    <div
                        class="hero-ambient-backdrop"
                        style="background-image: url('{r.release.image}');"
                    ></div>
                </div>

                <!-- Постер и полоска закладок под ним -->
                <div class="hero-poster-col flex-column">
                    <AnimePoster
                        size={{ width: 270, height: 395 }}
                        posterInfo={{
                            poster: r.release.image,
                            title: r.release.title_ru,
                        }}
                        shadow={true}
                        borderRadius={16}
                    />
                    <div class="poster-bookmark-bar">
                        <BookmarkTypes
                            types={{
                                watching: r.release.watching_count,
                                plan: r.release.plan_count,
                                completed: r.release.completed_count,
                                hold_on: r.release.hold_on_count,
                                dropped: r.release.dropped_count,
                            }}
                        />
                    </div>
                    <BookmarkStatsInfo item={r.release} size={11} type="grid" />
                </div>

                <!-- Главная карточка Hero -->
                <div class="hero-info-col flex-column">
                    <!-- Заголовок и бейджи -->
                    <div class="title-block flex-column">
                        <h1 class="hero-title">{r.release.title_ru}</h1>
                        <div class="hero-subtitle flex-row">
                            {#if r.release.title_original}
                                <span class="original-title">{r.release.title_original}</span>
                            {/if}
                            <AgeRate ageRate={r.release.age_rating} />
                            {#if r.release.status?.name}
                                <span class="meta-dot">•</span>
                                <span class="status-badge" class:ongoing={r.release.status.id === 1}>
                                    {r.release.status.name}
                                </span>
                            {/if}
                        </div>
                    </div>

                    <!-- Чипы жанров -->
                    {#if r.release.genres}
                        <div class="genre-chips-row flex-row">
                            {#each r.release.genres.split(',').map(g => g.trim()).filter(Boolean) as genre}
                                <button
                                    type="button"
                                    class="genre-chip"
                                    onclick={() => openGenreSearch(genre)}
                                    title="Искать аниме в жанре «{genre}»"
                                >
                                    {genre}
                                </button>
                            {/each}
                        </div>
                    {/if}

                    <!-- Ключевые факты -->
                    <div class="quick-facts-grid">
                        {#if r.release.country}
                            <div class="fact-item flex-row">
                                <span class="fact-label">Страна / Год:</span>
                                <span class="fact-value">{r.release.country}{!r.release.year ? "" : `, ${r.release.year} г.`}</span>
                            </div>
                        {/if}
                        <div class="fact-item flex-row">
                            <span class="fact-label">Эпизоды:</span>
                            <span class="fact-value">{utils.returnEpisodeString(r.release)} эп. {#if r.release.duration}по ~{r.release.duration} мин.{/if}</span>
                        </div>
                        {#if r.release.studio}
                            <div class="fact-item flex-row">
                                <span class="fact-label">Студия:</span>
                                <span class="fact-value studio-highlight">{r.release.studio}</span>
                            </div>
                        {/if}
                        {#if r.release.director}
                            <div class="fact-item flex-row">
                                <span class="fact-label">Режиссёр:</span>
                                <span class="fact-value">{r.release.director}</span>
                            </div>
                        {/if}
                        {#if r.release.author}
                            <div class="fact-item flex-row">
                                <span class="fact-label">Автор оригинала:</span>
                                <span class="fact-value">{r.release.author}</span>
                            </div>
                        {/if}
                    </div>

                    <!-- ПАНЕЛЬ ГЛАВНЫХ ДЕЙСТВИЙ В ОДИН РЯД -->
                    <div class="hero-actions-bar flex-row">
                        <div class="main-cta-wrapper">
                            {#if r.release.is_view_blocked}
                                <LeftReleaseBaseButton text="Недоступно" btnType="blocked" />
                            {:else if !r.release.episodes_released}
                                <LeftReleaseBaseButton text={returnSoonText(r.release)} btnType="soon" />
                            {:else}
                                <LeftReleaseBaseButton
                                    text={$episodesPanelStore.isOpen && $episodesPanelStore.release?.id === r.release.id ? "Закрыть серии" : "Смотреть онлайн"}
                                    onClickCallback={() => toggleEpisodesPanel(r.release)}
                                    btnType="play"
                                >
                                    <Icon src={PlayIcon} size={{ width: 20, height: 20 }} varColor="#ffffff" />
                                </LeftReleaseBaseButton>
                            {/if}
                        </div>

                        <div class="bookmark-action-wrapper">
                            <LeftReleaseBaseButton
                                bookmarkType={r.release.profile_list_status ?? 0}
                                btnType="bookmark"
                                release={r.release}
                                on:showAuthModal={() => (showAuthModal = true)}
                            />
                        </div>

                        <div class="fav-action-wrapper">
                            <LeftReleaseBaseButton
                                text={favoriteCount}
                                onClickCallback={() => {
                                    if (anixApi.client.token) {
                                        isFavorite ? setFavorite(false) : setFavorite(true);
                                    } else {
                                        showAuthModal = true;
                                    }
                                }}
                                btnType="favorite"
                                favorite={isFavorite}
                            >
                                <Icon
                                    src={FavoriteIcon}
                                    varColor={isFavorite ? "#ff6b4a" : "var(--main-text-color)"}
                                    size={{ width: 18, height: 18 }}
                                />
                            </LeftReleaseBaseButton>
                        </div>

                        <div class="rate-action-wrapper">
                            <UserRating
                                release={r.release}
                                onshowAuthModal={() => (showAuthModal = true)}
                                on:showAuthModal={() => (showAuthModal = true)}
                            />
                        </div>
                    </div>

                    <!-- Рейтинг -->
                    {#if r.release.status?.id !== 3 && r.release.grade !== undefined}
                        <div class="hero-rating-card flex-row">
                            <div class="grade-summary flex-row">
                                <span class="grade-number">{r.release.grade.toFixed(2)}</span>
                                <div class="grade-sub flex-column">
                                    <span class="stars-gold">★★★★★</span>
                                    <span class="votes-counter">{r.release.vote_count.toLocaleString("ru-RU")} оценок</span>
                                </div>
                            </div>
                            <div class="rating-graph-wrapper">
                                <RatingGraph release={r.release} />
                            </div>
                        </div>
                    {/if}
                </div>
            </div>

            <!-- 2. СЕКЦИИ НИЖЕ ШАПКИ (Во всю ширину страницы) -->
            <div class="main-body-content flex-column">
                <!-- Примечание -->
                {#if r.release.note}
                    <div class="release-note flex-column">
                        {@html r.release.note}
                    </div>
                {/if}



                <!-- Синопсис -->
                {#if r.release.description}
                    <div class="body-section synopsis-block flex-column">
                        <h2 class="section-title">О тайтле</h2>
                        <p class="synopsis-paragraph">{r.release.description}</p>
                    </div>
                {/if}

                <!-- Кадры из аниме (Адаптивный сочный слайдер во всю ширину) -->
                {#if r.release.screenshot_images?.length > 0}
                    <div class="body-section screenshots-block flex-column">
                        <h2 class="section-title">Кадры из аниме</h2>
                        <div class="fullwidth-slider-container">
                            <Slider
                                images={r.release.screenshot_images}
                                params={{
                                    id: "release-images-slider",
                                }}
                            />
                        </div>
                    </div>
                {/if}

                <!-- Хронология франшизы -->
                {#if r.release.related_releases?.length > 0}
                    <div class="body-section related-block flex-column">
                        <RelatedReleases
                            release={r.release}
                            on:viewAllCalled={() => (showRelatedReleasesModal = true)}
                        />
                    </div>
                {/if}

                <!-- Комментарии -->
                <div class="body-section comments-block flex-column">
                    <div class="comments-title flex-row">
                        <div class="flex-column">
                            <h2 class="section-title">Комментарии</h2>
                            <span class="minText">Популярные и актуальные обсуждения</span>
                        </div>
                    </div>

                    <!-- Форма написания комментария к релизу -->
                    <div class="release-comment-form flex-column">
                        {#if releaseReplyTarget}
                            <div class="reply-target-pill flex-row align-center justify-between">
                                <div class="reply-target-text flex-row align-center">
                                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                                        <polyline points="9 17 4 12 9 7" />
                                        <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
                                    </svg>
                                    <span>Ответ пользователю <b>@{releaseReplyTarget.authorLogin}</b></span>
                                </div>
                                <button type="button" class="reply-cancel-cross" onclick={cancelReleaseReply} title="Отменить ответ">✕</button>
                            </div>
                        {/if}

                        {#if releaseCommentError}
                            <div class="comment-error-toast">{releaseCommentError}</div>
                        {/if}

                        {#if anixApi?.client?.token}
                            <div class="release-comment-input-row flex-row align-center">
                                <textarea
                                    bind:this={commentInputElem}
                                    bind:value={releaseCommentText}
                                    class="release-comment-textarea"
                                    placeholder={releaseReplyTarget ? `Ответить @${releaseReplyTarget.authorLogin}...` : "Поделитесь впечатлениями о релизе..."}
                                    rows="1"
                                    onkeydown={(e) => {
                                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                                            submitReleaseComment(r.release.id);
                                        }
                                    }}
                                ></textarea>

                                <div class="release-comment-actions flex-row align-center">
                                    <button
                                        type="button"
                                        class="spoiler-toggle-btn"
                                        class:active={releaseIsSpoiler}
                                        title={releaseIsSpoiler ? "Спойлер включен" : "Пометить как спойлер"}
                                        onclick={() => (releaseIsSpoiler = !releaseIsSpoiler)}
                                    >
                                        👁️
                                    </button>

                                    <button
                                        type="button"
                                        class="send-comment-action-btn flex-row align-center justify-center"
                                        disabled={!releaseCommentText.trim() || isSubmittingComment}
                                        title="Отправить комментарий (Ctrl+Enter)"
                                        onclick={() => submitReleaseComment(r.release.id)}
                                    >
                                        {#if isSubmittingComment}
                                            <span class="btn-spinner"></span>
                                        {:else}
                                            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                                            </svg>
                                        {/if}
                                    </button>
                                </div>
                            </div>
                        {:else}
                            <div class="guest-comment-banner flex-row justify-between align-center">
                                <span>Войдите в аккаунт, чтобы оставить комментарий или ответить</span>
                                <button class="guest-comment-login-btn" onclick={() => (showAuthModal = true)}>
                                    Войти
                                </button>
                            </div>
                        {/if}
                    </div>

                    <!-- Новые комментарии текущей сессии -->
                    {#each releaseNewComments as comment (comment.id)}
                        <CommentItem
                            {comment}
                            on:showAuthModal={() => (showAuthModal = true)}
                            on:replyToComment={(e) => handleReplyOnRelease(e.detail)}
                        />
                    {/each}

                    <!-- Список комментариев релиза -->
                    {#each r.release.comments as comment (comment.id)}
                        <CommentItem
                            {comment}
                            on:showAuthModal={() => (showAuthModal = true)}
                            on:replyToComment={(e) => handleReplyOnRelease(e.detail)}
                        />
                    {/each}
                    <ViewAllButton
                        marginLeft={"0"}
                        width={"100%"}
                        onClickCallback={() => (showCommentsModal = true)}
                    />
                </div>
            </div>
        </div>

        <BaseModal
            modalComponent={CommentsModal}
            modalSize={{ width: "75%", height: "80%" }}
            showed={showCommentsModal}
            modalArgs={r.release}
            bind:modalTitle={modalSubTitle}
            on:closeModal={() => (showCommentsModal = false)}
        />
        <BaseModal
            modalComponent={RelatedReleasesModal}
            modalArgs={r.release.related}
            showed={showRelatedReleasesModal}
            bind:modalTitle={modalSubTitle}
            on:closeModal={() => (showRelatedReleasesModal = false)}
        />

        <BaseModal
            modalComponent={AuthPlaceholder}
            showed={showAuthModal}
            bind:modalTitle={modalSubTitle}
            modalSize={{ width: "70%", height: "90%" }}
            on:closeModal={() => (showAuthModal = false)}
        />

        <BaseModal
            modalComponent={NotAvaliable}
            showed={showNotAvaliableModal}
            bind:modalTitle={modalSubTitle}
            modalSize={{ width: "60%", height: "70%" }}
            on:closeModal={() => (showNotAvaliableModal = false)}
        />
    {/if}
{:catch error}
    <div class="release-error-container flex-column align-center justify-center">
        <div class="error-icon">⚠️</div>
        <div class="error-title">Не удалось загрузить релиз</div>
        <div class="error-message">Проверьте подключение к сети или попробуйте снова.</div>
        <button class="retry-btn" type="button" onclick={retryLoadRelease}>
            <span>Повторить попытку</span>
        </button>
    </div>
{/await}

<style>
    .release-page-container {
        position: relative;
        width: 100%;
        height: 100%;
        overflow-y: auto;
        overflow-x: hidden;
        box-sizing: border-box;
    }

    /* Hero Ambient Backdrop (изоляция и локализация) */
    .hero-ambient-container {
        position: absolute;
        top: 12px;
        left: 28px;
        right: 28px;
        height: 480px;
        overflow: hidden;
        border-radius: 20px;
        pointer-events: none;
        z-index: 0;
    }

    .hero-ambient-backdrop {
        position: absolute;
        inset: -24px;
        background-size: cover;
        background-position: center 25%;
        filter: blur(52px) saturate(1.4);
        opacity: 0.22;
        pointer-events: none;
        mask-image: radial-gradient(ellipse 75% 65% at 26% 38%, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.7) 50%, transparent 95%);
        -webkit-mask-image: radial-gradient(ellipse 75% 65% at 26% 38%, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.7) 50%, transparent 95%);
        z-index: 0;
    }

    /* HERO SECTION */
    .hero-section {
        position: relative;
        z-index: 1;
        gap: 32px;
        padding: 12px 36px 20px 32px;
        box-sizing: border-box;
        align-items: flex-start;
        width: 100%;
    }

    .hero-poster-col {
        position: relative;
        z-index: 1;
        width: 270px;
        min-width: 270px;
        flex-shrink: 0;
        gap: 12px;
    }

    .poster-bookmark-bar {
        width: 100%;
        margin-top: 4px;
    }

    .hero-info-col {
        position: relative;
        z-index: 1;
        flex: 1;
        min-width: 0;
        gap: 14px;
    }

    .title-block {
        gap: 6px;
    }

    .hero-title {
        font-size: 32px;
        font-weight: 800;
        color: #ffffff;
        line-height: 1.2;
        letter-spacing: -0.4px;
        margin: 0;
    }

    .hero-subtitle {
        align-items: center;
        gap: 10px;
        flex-wrap: wrap;
    }

    .original-title {
        font-size: 16px;
        font-weight: 500;
        color: var(--secondary-text-color, #a8a29e);
    }

    .meta-dot {
        color: #78716c;
        font-size: 14px;
    }

    .status-badge {
        font-size: 13px;
        font-weight: 600;
        color: var(--secondary-text-color, #a8a29e);
    }

    .status-badge.ongoing {
        color: #4ade80;
    }

    /* Чипы жанров */
    .genre-chips-row {
        gap: 8px;
        flex-wrap: wrap;
    }

    .genre-chip {
        background-color: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.08);
        color: #e5e5e5;
        font-size: 12px;
        font-weight: 500;
        padding: 5px 12px;
        border-radius: 8px;
        cursor: pointer;
        transition: all 0.15s ease;
    }

    .genre-chip:hover {
        background-color: rgba(255, 107, 74, 0.15);
        border-color: rgba(255, 107, 74, 0.4);
        color: #ff8566;
        transform: translateY(-1px);
    }

    /* Сетка фактов */
    .quick-facts-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 24px;
        padding: 12px 16px;
        background-color: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 12px;
        box-sizing: border-box;
    }

    .fact-item {
        align-items: center;
        gap: 6px;
        font-size: 13px;
    }

    .fact-label {
        color: var(--secondary-text-color, #a8a29e);
    }

    .fact-value {
        color: var(--main-text-color, #f5f5f4);
        font-weight: 500;
    }

    .studio-highlight {
        color: #ffffff;
        font-weight: 600;
    }

    /* ПАНЕЛЬ ДЕЙСТВИЙ */
    .hero-actions-bar {
        align-items: center;
        gap: 12px;
        flex-wrap: wrap;
        margin-top: 4px;
    }

    .main-cta-wrapper {
        min-width: 190px;
    }

    .bookmark-action-wrapper {
        min-width: 170px;
    }

    .fav-action-wrapper {
        min-width: 90px;
    }

    .rate-action-wrapper {
        min-width: 125px;
    }

    /* Рейтинг полоска */
    .hero-rating-card {
        background-color: #181818;
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 12px;
        padding: 12px 18px;
        align-items: center;
        gap: 24px;
        width: fit-content;
        min-width: 320px;
        max-width: 440px;
    }

    .grade-summary {
        align-items: center;
        gap: 12px;
        min-width: 110px;
    }

    .grade-number {
        font-size: 32px;
        font-weight: 800;
        color: #ffb300;
        line-height: 1;
        letter-spacing: -0.5px;
    }

    .grade-sub {
        gap: 2px;
    }

    .stars-gold {
        font-size: 13px;
        color: #ffb300;
        letter-spacing: 1px;
    }

    .votes-counter {
        font-size: 11px;
        color: var(--secondary-text-color, #a8a29e);
        font-weight: 500;
    }

    .rating-graph-wrapper {
        flex: 1;
        min-width: 160px;
    }

    /* СЕКЦИИ НИЖЕ ШАПКИ */
    .main-body-content {
        position: relative;
        z-index: 1;
        padding: 12px 36px 48px 32px;
        gap: 26px;
        width: 100%;
        box-sizing: border-box;
    }

    .body-section {
        gap: 12px;
        width: 100%;
        max-width: 1080px;
    }

    .section-title {
        font-size: 18px;
        font-weight: 700;
        color: var(--main-text-color, #ffffff);
        letter-spacing: -0.2px;
        text-transform: none;
        margin: 0;
    }

    .synopsis-paragraph {
        font-size: 15px;
        line-height: 1.7;
        color: #d6d3d1;
        white-space: pre-line;
        word-break: break-word;
        max-width: 1080px;
        margin: 0;
    }

    .release-note {
        font-size: 13px;
        color: var(--main-text-color);
        background-color: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-left: 3px solid var(--accent-primary, #ff6b4a);
        padding: 12px 18px;
        border-radius: 10px;
        line-height: 22px;
        max-width: 1080px;
        box-sizing: border-box;
    }

    .fullwidth-slider-container {
        width: 100%;
        max-width: 1080px;
        position: relative;
    }

    :global(.related-releases) {
        width: 100%;
        max-width: 1080px;
    }

    .comments-block {
        margin-top: 4px;
        max-width: 1080px;
    }

    .release-comment-form {
        background: rgba(255, 255, 255, 0.03);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 12px;
        padding: 10px 14px;
        margin-bottom: 16px;
        margin-top: 10px;
        gap: 8px;
    }

    .reply-target-pill {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 8px;
        padding: 5px 10px;
        font-size: 13px;
        color: var(--secondary-text-color);
    }

    .reply-target-text {
        gap: 6px;
    }

    .reply-target-text b {
        color: var(--main-text-color);
    }

    .reply-cancel-cross {
        background: transparent;
        border: none;
        color: var(--secondary-text-color);
        cursor: pointer;
        font-size: 13px;
        padding: 2px 6px;
        border-radius: 4px;

        &:hover {
            color: var(--main-text-color);
            background: rgba(255, 255, 255, 0.08);
        }
    }

    .comment-error-toast {
        color: var(--bad-reputation-color);
        font-size: 13px;
        padding: 2px 4px;
    }

    .release-comment-input-row {
        gap: 8px;
        width: 100%;
    }

    .release-comment-textarea {
        flex: 1;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        padding: 8px 12px;
        color: var(--main-text-color);
        font-family: inherit;
        font-size: 13.5px;
        resize: none;
        outline: none;
        min-height: 38px;
        line-height: 1.4;
        transition: border-color 0.15s ease;

        &:focus {
            border-color: rgba(255, 255, 255, 0.25);
        }
    }

    .release-comment-actions {
        gap: 6px;
        flex-shrink: 0;
    }

    .spoiler-toggle-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        height: 38px;
        width: 38px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: 14px;
        opacity: 0.6;
        transition: all 0.15s ease;

        &.active {
            background: rgba(255, 100, 100, 0.2);
            border-color: rgba(255, 100, 100, 0.4);
            opacity: 1;
        }

        &:hover {
            opacity: 1;
        }
    }

    .send-comment-action-btn {
        background: var(--main-text-color);
        color: var(--background-color);
        border: none;
        border-radius: 8px;
        height: 38px;
        width: 38px;
        cursor: pointer;
        transition: opacity 0.15s ease, transform 0.1s ease;

        &:hover:not(:disabled) {
            transform: scale(1.05);
        }

        &:disabled {
            opacity: 0.35;
            cursor: not-allowed;
        }
    }

    .guest-comment-banner {
        padding: 8px 10px;
        font-size: 13px;
        color: var(--secondary-text-color);
    }

    .guest-comment-login-btn {
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: var(--main-text-color);
        border-radius: 6px;
        padding: 5px 14px;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        transition: background 0.15s ease;

        &:hover {
            background: rgba(255, 255, 255, 0.15);
        }
    }

    .comments-title {
        align-items: center;
        margin-bottom: 6px;
    }

    .minText {
        font-size: 13px;
        font-weight: normal;
        color: var(--secondary-text-color, #a8a29e);
        margin-top: 2px;
    }

    /* Ошибки */
    .release-error-container {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 60vh;
        gap: 12px;
        text-align: center;
    }

    .error-icon {
        font-size: 40px;
    }

    .error-title {
        font-size: 20px;
        font-weight: 700;
        color: var(--main-text-color);
    }

    .error-message {
        font-size: 14px;
        color: var(--secondary-text-color, #a8a29e);
        max-width: 400px;
    }

    .retry-btn {
        margin-top: 8px;
        padding: 10px 22px;
        background: var(--accent-primary, #ff6b4a);
        color: #ffffff;
        border: none;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .retry-btn:hover {
        opacity: 0.9;
        transform: translateY(-1px);
    }
</style>
