<script>
    export let comment;
    import { Lottie } from "lottie-svelte";
    import Icon from "./Icon.svelte";
    import upVoteIcon from "../../icons/upVote.svg";
    import downVoteIcon from "../../icons/downVote.svg";
    import ProfileAvatar from "../profile/ProfileAvatar.svelte";
    import { createEventDispatcher } from "svelte";

    const dispatch = createEventDispatcher();

    let showedReply = false;
    let spoilerView = false;
    let replies = [];
    let repliesPage = 0;
    let totalRepliesPages = 1;
    let isLoadingReplies = false;

    $: hasMoreReplies = repliesPage < totalRepliesPages && replies.length < (comment.reply_count || 9999);

    async function loadMoreReplies(reset = false) {
        if (isLoadingReplies) return;
        if (reset) {
            repliesPage = 0;
            replies = [];
        }
        isLoadingReplies = true;
        try {
            const pageData = await anixApi.release.getCommentReplies({
                id: comment.id,
                page: repliesPage,
                sort: 0,
            });
            if (pageData && pageData.content) {
                totalRepliesPages = pageData.total_page_count || 1;
                replies = reset ? pageData.content : [...replies, ...pageData.content];
                repliesPage++;
            }
        } catch (err) {
            console.error("Error loading replies:", err);
        } finally {
            isLoadingReplies = false;
        }
    }

    async function toggleReplies() {
        if (showedReply) {
            showedReply = false;
            replies = [];
            repliesPage = 0;
        } else {
            showedReply = true;
            await loadMoreReplies(true);
        }
    }

    async function setVote(vote) {
        const prevVote = comment.vote;
        const prevLikes = comment.likes_count;

        comment.likes_count =
            comment.likes_count +
            (comment.vote == 0
                ? vote == 2
                    ? 1
                    : -1
                : comment.vote != vote && vote == 2
                  ? 2
                  : comment.vote == vote
                    ? vote == 2
                        ? -1
                        : 1
                    : -2);
        comment.vote = comment.vote == vote ? 0 : vote;

        try {
            const request = await anixApi.release.voteComment(comment.id, vote);
            if (request && request.code !== 0) {
                comment.vote = prevVote;
                comment.likes_count = prevLikes;
            }
        } catch (_) {
            comment.vote = prevVote;
            comment.likes_count = prevLikes;
        }
    }
</script>

<div class="comment flex-column">
    <div class="comment-author flex-row">
        <div
            class="comment-author-image"
            onclick={() => updateViewportComponent(9, comment.profile?.id)}
        >
            <ProfileAvatar
                src={comment.profile?.avatar}
                alt={comment.profile?.login}
                size={{ width: 40, height: 40 }}
            />
        </div>
        <div class="comment-author-info flex-row">
            <div
                class="comment-author-username flex-row"
                onclick={() => updateViewportComponent(9, comment.profile?.id)}
            >
                {comment.profile?.login}
                {#if comment.profile?.badge_url}
                    {#if comment.profile.badge_url.endsWith(".json")}
                        <Lottie
                            src={comment.profile.badge_url}
                            height="20"
                            width="20"
                        />
                    {:else}
                        <img
                            height="20"
                            width="20"
                            src={comment.profile.badge_url}
                            alt={comment.profile.badge_name}
                        />
                    {/if}
                {/if}
                {#if comment.profile?.is_verified}
                    <div class="verified">
                        <img
                            height="20"
                            width="20"
                            src="./assets/icons/verified.svg"
                            alt="verified"
                        />
                    </div>
                {/if}
            </div>
            <div class="comment-author-date flex-row">
                {utils.returnTimeString(comment.timestamp * 1000)}
            </div>

            <button
                type="button"
                class="comment-reply-action-btn flex-row"
                title="Ответить на комментарий"
                onclick={(e) => {
                    e.stopPropagation();
                    if (!anixApi?.client?.token) {
                        dispatch("showAuthModal");
                        return;
                    }
                    dispatch("replyToComment", {
                        commentId: comment.id,
                        authorLogin: comment.profile?.login || "пользователю",
                        authorId: comment.profile?.id
                    });
                }}
            >
                <span>Ответить</span>
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="9 17 4 12 9 7" />
                    <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
                </svg>
            </button>
        </div>
    </div>
    <div class="comment-message flex-row">
        <div class="comment-like-count flex-column">
            <button
                class="upvote"
                title="Нравится"
                onclick={async () => {
                    if (anixApi?.client?.token) {
                        await setVote(2);
                    } else {
                        dispatch("showAuthModal");
                    }
                }}
            >
                <Icon
                    src={upVoteIcon}
                    size={{ width: 20, heigth: 12 }}
                    varColor={comment.vote == 2
                        ? "--good-reputation-color"
                        : "--gray-btn"}
                />
            </button>
            <span
                class:like-positive={comment.likes_count > 0}
                class:like-negative={comment.likes_count < 0}
                >{comment.likes_count}</span
            >
            <button
                class="downvote"
                title="Не нравится"
                onclick={async () => {
                    if (anixApi?.client?.token) {
                        await setVote(1);
                    } else {
                        dispatch("showAuthModal");
                    }
                }}
            >
                <Icon
                    src={downVoteIcon}
                    size={{ width: 20, heigth: 12 }}
                    varColor={comment.vote == 1
                        ? "--bad-reputation-color"
                        : "--gray-btn"}
                />
            </button>
        </div>
        <div class="comment-msg flex-column">
            <div class="comment-text flex-row">
                {#if comment.is_spoiler && !spoilerView}
                    <button
                        class="comment-spoiler flex-column"
                        onclick={() => (spoilerView = !spoilerView)}
                    >
                        <div class="spoiler-text flex-column">
                            <span>Данный комментарий содержит спойлер</span>
                            <span class="spoiler-subtitle"
                                >Для того чтобы посмотреть комментарий, нажмите
                                здесь</span
                            >
                        </div>
                    </button>
                {/if}
                <span
                    class="message-text"
                    class:spoiler-blur={comment.is_spoiler && !spoilerView}
                    >{comment.message}</span
                >
            </div>
            {#if comment.reply_count > 0}
                <button
                    class="comment-reply-count"
                    onclick={toggleReplies}
                >
                    <img src="assets/icons/doubleReply.svg" alt="reply" />
                    {showedReply ? "Скрыть" : "Показать"}
                    {comment.reply_count}
                    {utils.getNumericWord(comment.reply_count, [
                        "ответ",
                        "ответа",
                        "ответов",
                    ])}
                </button>
            {/if}
            {#if showedReply && replies.length > 0}
                <div class="comment-replies flex-column">
                    {#each replies as reply (reply.id)}
                        <svelte:self
                            comment={reply}
                            on:replyToComment={(e) => dispatch("replyToComment", e.detail)}
                            on:showAuthModal={() => dispatch("showAuthModal")}
                        />
                    {/each}

                    {#if hasMoreReplies}
                        <div class="replies-pagination-bar flex-row">
                            <button
                                type="button"
                                class="replies-more-btn flex-row"
                                disabled={isLoadingReplies}
                                onclick={() => loadMoreReplies(false)}
                            >
                                {#if isLoadingReplies}
                                    <span class="replies-spinner"></span>
                                    <span>Загрузка...</span>
                                {:else}
                                    <span>Показать ещё ответы</span>
                                {/if}
                            </button>
                            <button
                                type="button"
                                class="replies-hide-btn"
                                onclick={toggleReplies}
                            >
                                Скрыть ответы
                            </button>
                        </div>
                    {/if}
                </div>
            {/if}
        </div>
    </div>
</div>

<style>
    .verified {
        display: flex;
        align-content: center;
    }

    .comment-spoiler {
        position: absolute;
        left: -15px;
        top: -10px;
        background-color: var(--comment-spoiler-color);
        width: 102%;
        justify-content: center;
        align-items: center;
        border-radius: 15px;
        min-height: 40px;
        z-index: 2;
        height: calc(100% + 20px);
    }

    .comment-text {
        position: relative;
        color: var(--main-text-color);
    }

    .message-text {
        white-space: break-spaces;
    }

    .spoiler-blur {
        filter: blur(8px);
    }

    .comment-replies {
        margin-top: 8px;
        padding-left: 8px;
        border-left: 2px solid rgba(255, 255, 255, 0.08);
    }

    .replies-pagination-bar {
        display: flex;
        align-items: center;
        gap: 12px;
        margin-top: 10px;
        margin-bottom: 6px;
    }

    .replies-more-btn {
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: var(--main-text-color);
        border-radius: 8px;
        padding: 6px 14px;
        font-size: 13px;
        font-weight: 500;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 6px;
        transition: background 0.15s ease, border-color 0.15s ease;
    }

    .replies-more-btn:hover {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.2);
    }

    .replies-more-btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
    }

    .replies-hide-btn {
        background: transparent;
        border: none;
        color: var(--secondary-text-color);
        font-size: 13px;
        cursor: pointer;
        padding: 6px 10px;
        border-radius: 8px;
        transition: color 0.15s ease;
    }

    .replies-hide-btn:hover {
        color: var(--main-text-color);
    }

    .replies-spinner {
        width: 12px;
        height: 12px;
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-top-color: var(--main-text-color);
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
    }

    @keyframes spin {
        to { transform: rotate(360deg); }
    }

    .spoiler-subtitle {
        color: var(--secondary-text-color);
    }

    .comment-msg {
        width: 100%;
    }

    .comment-reply-action-btn {
        margin-left: 14px;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 6px;
        padding: 3px 8px;
        color: var(--secondary-text-color);
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 5px;
        transition: all 0.15s ease;
    }

    .comment-reply-action-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.16);
        color: var(--main-text-color);
    }

    .comment-reply-action-btn svg {
        opacity: 0.8;
    }

    .comment-reply-count {
        display: flex;
        margin-top: 12px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        color: var(--secondary-text-color);
        align-items: center;
        background: transparent;
        border: none;
        padding: 4px 0;
        transition: color 0.15s ease;
    }

    .comment-reply-count:hover {
        color: var(--main-text-color);
    }

    .comment-reply-count img {
        margin-right: 6px;
    }

    .comment {
        margin-top: 10px;
        margin-bottom: 10px;
    }

    .comment-author-info {
        align-items: center;
    }

    .comment-author {
        object-fit: cover;
    }

    .comment-author-image {
        margin-right: 10px;
        margin-bottom: 8px;
        cursor: pointer;
    }

    .comment-message {
        font-size: 14px;
        color: var(--main-text-color);
        font-weight: 400;
    }

    .comment-like-count {
        width: 40px;
        min-width: 40px;
        margin-right: 15px;
        align-items: center;
        display: flex;
        flex-direction: column;
    }

    .upvote, .downvote {
        background: transparent;
        border: none;
        cursor: pointer;
        padding: 4px;
        border-radius: 4px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 0.15s ease;
    }

    .upvote:hover, .downvote:hover {
        transform: scale(1.15);
    }

    .upvote {
        margin-bottom: 5px;
    }

    .downvote {
        margin-top: 5px;
    }

    .like-positive {
        color: var(--good-reputation-color);
    }

    .like-negative {
        color: var(--bad-reputation-color);
    }

    .comment-author-username {
        align-items: center;
        font-size: 15px;
        font-weight: bold;
        color: var(--main-text-color);
        cursor: pointer;
    }

    .comment-author-username img {
        margin-left: 5px;
        margin-right: 2px;
    }

    .comment-author-date {
        align-items: center;
        font-size: 12px;
        color: var(--secondary-text-color);
        margin-left: 10px;
    }
</style>
