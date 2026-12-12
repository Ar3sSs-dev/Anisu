<script>
    export let comment;
    export let release;
    import { Lottie } from "lottie-svelte";
    import Icon from "./Icon.svelte";
    import upVoteIcon from "../../icons/upVote.svg";
    import downVoteIcon from "../../icons/downVote.svg";
    import { createEventDispatcher } from "svelte";

    const dispatch = createEventDispatcher();

    async function setVote(vote, e) {
        if (e) e.stopPropagation();
        if (!anixApi?.client?.token) {
            updateViewportComponent(10);
            return;
        }

        const prevVote = comment.vote || 0;
        const prevLikes = comment.likes_count || 0;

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

<div
    class="comment flex-column"
    role="button"
    tabindex="0"
    onclick={() =>
        updateViewportComponent(8, {
            id: release != null ? release?.id : comment.release?.id,
        })}
    onkeydown={(e) => {
        if (e.key === "Enter") {
            updateViewportComponent(8, {
                id: release != null ? release?.id : comment.release?.id,
            });
        }
    }}
>
    <div class="comment-author flex-row" onclick={(e) => e.stopPropagation()}>
        <div
            class="comment-author-image"
            onclick={() => updateViewportComponent(9, comment.profile.id)}
        >
            <img
                height="40"
                width="40"
                src={comment.profile.avatar}
                alt={comment.profile.login}
            />
        </div>
        <div class="comment-author-info flex-row">
            <div class="flex-column">
                <div class="comment-author-name flex-row">
                    <div
                        class="comment-author-username flex-row"
                        onclick={() =>
                            updateViewportComponent(9, comment.profile.id)}
                    >
                        {comment.profile.login}
                        {#if comment.profile.badge_url}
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
                        {#if comment.profile.is_verified}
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
                    <span class="rel rel-text">к релизу</span>
                </div>
                <div class="title-name">
                    <span>
                        {release != null
                            ? release?.title_ru
                            : comment.release?.title_ru}
                    </span>
                </div>
            </div>
        </div>
    </div>
    <div class="comment-message flex-column">
        {comment.message}
        <div class="footer-comment flex-row">
            <div class="comment-author-date flex-row">
                {utils.returnTimeString(comment.timestamp * 1000)}
            </div>
            <div class="comment-vote-controls flex-row" onclick={(e) => e.stopPropagation()}>
                <button
                    type="button"
                    class="vote-btn upvote"
                    class:active={comment.vote == 2}
                    title="Нравится"
                    onclick={(e) => setVote(2, e)}
                >
                    <Icon
                        src={upVoteIcon}
                        size={{ width: 14, height: 10 }}
                        varColor={comment.vote == 2 ? "--good-reputation-color" : "--gray-btn"}
                    />
                </button>
                <span
                    class="vote-count"
                    class:like-positive={comment.likes_count > 0}
                    class:like-negative={comment.likes_count < 0}
                >
                    {comment.likes_count}
                </span>
                <button
                    type="button"
                    class="vote-btn downvote"
                    class:active={comment.vote == 1}
                    title="Не нравится"
                    onclick={(e) => setVote(1, e)}
                >
                    <Icon
                        src={downVoteIcon}
                        size={{ width: 14, height: 10 }}
                        varColor={comment.vote == 1 ? "--bad-reputation-color" : "--gray-btn"}
                    />
                </button>
            </div>
        </div>
    </div>
</div>

<style>
    .verified {
        display: flex;
        align-content: center;
        margin-right: 5px;
    }

    .footer-comment {
        margin-top: 8px;
        align-items: center;
        width: 100%;
    }

    .comment-author-image img {
        object-fit: cover;
    }

    .comment-author-name {
        align-items: center;
    }

    .rel {
        color: var(--secondary-text-color);
        font-size: 12px;
    }

    .title-name {
        color: var(--secondary-text-color);
        font-size: 12px;
        margin-bottom: 5px;
        text-align: left;
        margin-top: 4px;
    }

    .comment-vote-controls {
        margin-left: auto;
        display: flex;
        align-items: center;
        gap: 2px;
        background: rgba(255, 255, 255, 0.04);
        padding: 2px 6px;
        border-radius: 8px;
        border: 1px solid rgba(255, 255, 255, 0.06);
    }

    .vote-btn {
        background: transparent;
        border: none;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 4px;
        border-radius: 4px;
        transition: transform 0.15s ease, background 0.15s ease;
    }

    .vote-btn:hover {
        background: rgba(255, 255, 255, 0.08);
        transform: scale(1.15);
    }

    .vote-count {
        padding: 0 4px;
        font-size: 12px;
        font-weight: 600;
        min-width: 16px;
        text-align: center;
        color: var(--secondary-text-color);
    }

    .rel-text {
        margin-left: 5px;
    }

    .comment {
        margin-top: 10px;
        margin-bottom: 10px;
        background-color: var(--alt-background-color);
        border-radius: 10px;
        padding: 15px 20px;
        width: 100%;
        text-align: left;
        border: 1px solid transparent;
        cursor: pointer;
        box-sizing: border-box;
        transition: border-color 0.15s ease, background-color 0.15s ease;
    }

    .comment:hover {
        background-color: rgba(255, 255, 255, 0.06);
        border-color: rgba(255, 255, 255, 0.08);
    }

    .comment-author-info {
        align-items: center;
    }

    .comment-author {
        object-fit: cover;
        width: fit-content;
    }

    .comment-author-image img {
        margin-right: 10px;
        border-radius: 100%;
        cursor: pointer;
    }

    .comment-message {
        font-size: 14px;
        color: var(--main-text-color);
        font-weight: 400;
        width: 100%;
        text-align: left;
        margin-top: 5px;
        line-height: 1.45;
    }

    .like-positive {
        color: var(--good-reputation-color) !important;
    }

    .like-negative {
        color: var(--bad-reputation-color) !important;
    }

    .comment-author-username {
        align-items: center;
        font-size: 16px;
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
    }
</style>
