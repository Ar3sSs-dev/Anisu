<script>
    import AuthPlaceholder from "../../pages/AuthPlaceholder.svelte";
    import CommentItem from "../elements/CommentItem.svelte";
    import Preloader from "../gui/Preloader.svelte";
    import { createEventDispatcher, tick } from "svelte";

    const dispatch = createEventDispatcher();

    export let args;
    export let showed;
    dispatch("setTitle", "Комментарии");

    let page = 0;
    let allData = [];
    let newComments = [];
    let firstData = anixApi.release.getComments({ id: args.id, page, sort: 0 });
    let updateInfo = false;

    // Comment input state
    let commentText = "";
    let isSpoiler = false;
    let isSubmitting = false;
    let submitError = "";
    let replyTarget = null;
    let textareaRef = null;

    async function getCommentPage() {
        try {
            const data = await anixApi.release.getComments({ id: args.id, page, sort: 0 });
            if (data && data.content) {
                allData = allData.concat(data.content);
            }
        } catch (e) {
            console.error("Error loading comments page:", e);
        } finally {
            updateInfo = false;
        }
    }

    async function scrollEvent(e) {
        if (e.target.scrollTop >= e.target.scrollHeight - 2000 && !updateInfo) {
            updateInfo = true;
            page++;
            await getCommentPage();
        }
    }

    async function handleReply(target) {
        replyTarget = target;
        await tick();
        if (textareaRef) {
            textareaRef.focus();
        }
    }

    function cancelReply() {
        replyTarget = null;
    }

    async function submitComment() {
        const text = commentText.trim();
        if (!text || isSubmitting) return;

        if (!anixApi?.client?.token) {
            dispatch("updateComponent", AuthPlaceholder);
            return;
        }

        isSubmitting = true;
        submitError = "";

        try {
            const payload = {
                message: text,
                isSpoiler: isSpoiler,
                parentCommentId: replyTarget ? replyTarget.commentId : null,
                replyToProfileId: replyTarget ? replyTarget.authorId : null,
            };

            const res = await anixApi.release.addComment(args.id, payload);
            if (res && (res.code === 0 || res.comment)) {
                if (!replyTarget && res.comment) {
                    newComments = [res.comment, ...newComments];
                }
                commentText = "";
                replyTarget = null;
                isSpoiler = false;
            } else {
                submitError = res?.message || "Не удалось отправить комментарий";
                setTimeout(() => (submitError = ""), 4000);
            }
        } catch (err) {
            console.error("Error submitting comment:", err);
            submitError = err?.message || "Ошибка отправки комментария";
            setTimeout(() => (submitError = ""), 4000);
        } finally {
            isSubmitting = false;
        }
    }
</script>

{#if showed}
    <div class="comments-modal-container flex-column">
        <div class="modal-title">Комментарии</div>

        <div class="comments-scroll-area" onscroll={scrollEvent}>
            {#await firstData}
                <div class="center">
                    <Preloader />
                </div>
            {:then i}
                <div class="comments-list flex-column">
                    <!-- Новые локально отправленные комментарии -->
                    {#each newComments as d (d.id)}
                        <CommentItem
                            comment={d}
                            on:showAuthModal={() => dispatch("updateComponent", AuthPlaceholder)}
                            on:replyToComment={(e) => handleReply(e.detail)}
                        />
                    {/each}

                    <!-- Первая страница с сервера -->
                    {#each i.content as d (d.id)}
                        {#if d.parent_comment_id === null}
                            <CommentItem
                                comment={d}
                                on:showAuthModal={() => dispatch("updateComponent", AuthPlaceholder)}
                                on:replyToComment={(e) => handleReply(e.detail)}
                            />
                        {/if}
                    {/each}

                    <!-- Последующие страницы с сервера -->
                    {#each allData as d (d.id)}
                        {#if d.parent_comment_id === null}
                            <CommentItem
                                comment={d}
                                on:showAuthModal={() => dispatch("updateComponent", AuthPlaceholder)}
                                on:replyToComment={(e) => handleReply(e.detail)}
                            />
                        {/if}
                    {/each}

                    {#if i.content.length === 0 && newComments.length === 0}
                        <div class="empty-comments">
                            <span>К этому релизу пока нет комментариев. Будьте первым!</span>
                        </div>
                    {/if}
                </div>
            {:catch err}
                <div class="center error-state">
                    <span>Не удалось загрузить комментарии</span>
                </div>
            {/await}
        </div>

        <!-- Нижняя панель отправки комментария -->
        <div class="comments-footer-panel flex-column">
            {#if replyTarget}
                <div class="reply-target-bar flex-row">
                    <div class="reply-target-info flex-row">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="9 17 4 12 9 7" />
                            <path d="M20 18v-2a4 4 0 0 0-4-4H4" />
                        </svg>
                        <span>Ответ пользователю <b>@{replyTarget.authorLogin}</b></span>
                    </div>
                    <button class="reply-cancel-btn" title="Отменить ответ" onclick={cancelReply}>✕</button>
                </div>
            {/if}

            {#if submitError}
                <div class="comment-error-bar">{submitError}</div>
            {/if}

            {#if anixApi?.client?.token}
                <div class="comment-input-row flex-row">
                    <textarea
                        bind:this={textareaRef}
                        bind:value={commentText}
                        class="comment-textarea"
                        placeholder={replyTarget ? `Ответить @${replyTarget.authorLogin}...` : "Написать комментарий..."}
                        rows="1"
                        onkeydown={(e) => {
                            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                                submitComment();
                            }
                        }}
                    ></textarea>

                    <div class="input-actions flex-row">
                        <button
                            type="button"
                            class="spoiler-btn"
                            class:active={isSpoiler}
                            title={isSpoiler ? "Помечено как спойлер" : "Пометить как спойлер"}
                            onclick={() => (isSpoiler = !isSpoiler)}
                        >
                            👁️
                        </button>

                        <button
                            type="button"
                            class="submit-comment-btn"
                            disabled={!commentText.trim() || isSubmitting}
                            title="Отправить комментарий (Ctrl+Enter)"
                            onclick={submitComment}
                        >
                            {#if isSubmitting}
                                <span class="submit-spinner"></span>
                            {:else}
                                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                                    <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                                </svg>
                            {/if}
                        </button>
                    </div>
                </div>
            {:else}
                <div class="guest-auth-prompt flex-row">
                    <span>Авторизуйтесь, чтобы оставлять комментарии и отвечать</span>
                    <button class="guest-login-btn" onclick={() => dispatch("updateComponent", AuthPlaceholder)}>
                        Войти
                    </button>
                </div>
            {/if}
        </div>
    </div>
{/if}

<style>
    .comments-modal-container {
        height: 100%;
        max-height: 80vh;
        width: 100%;
        display: flex;
        flex-direction: column;
        position: relative;
    }

    .modal-title {
        font-size: 20px;
        font-weight: 600;
        color: var(--main-text-color);
        padding-bottom: 14px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .comments-scroll-area {
        flex: 1;
        overflow-y: auto;
        padding-right: 6px;
        margin-top: 12px;
        margin-bottom: 12px;
    }

    .comments-list {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .center {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        min-height: 200px;
    }

    .empty-comments {
        text-align: center;
        color: var(--secondary-text-color);
        padding: 40px 10px;
        font-size: 14px;
    }

    .error-state {
        color: var(--bad-reputation-color);
        font-size: 14px;
    }

    /* Нижняя панель */
    .comments-footer-panel {
        background: rgba(26, 26, 26, 0.95);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 12px;
        padding: 8px 12px;
        margin-top: auto;
        box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.3);
    }

    .reply-target-bar {
        align-items: center;
        justify-content: space-between;
        padding: 4px 8px 8px 8px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        margin-bottom: 6px;
        font-size: 13px;
        color: var(--secondary-text-color);
    }

    .reply-target-info {
        align-items: center;
        gap: 6px;
    }

    .reply-target-info b {
        color: var(--main-text-color);
    }

    .reply-cancel-btn {
        background: transparent;
        border: none;
        color: var(--secondary-text-color);
        cursor: pointer;
        font-size: 13px;
        padding: 2px 6px;
        border-radius: 4px;
    }

    .reply-cancel-btn:hover {
        color: var(--main-text-color);
        background: rgba(255, 255, 255, 0.08);
    }

    .comment-error-bar {
        color: var(--bad-reputation-color);
        font-size: 12px;
        padding: 4px 8px;
    }

    .comment-input-row {
        align-items: center;
        gap: 8px;
        width: 100%;
    }

    .comment-textarea {
        flex: 1;
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        padding: 8px 12px;
        color: var(--main-text-color);
        font-family: inherit;
        font-size: 13px;
        resize: none;
        outline: none;
        min-height: 36px;
        line-height: 1.4;
        transition: border-color 0.15s ease;
    }

    .comment-textarea:focus {
        border-color: rgba(255, 255, 255, 0.25);
    }

    .input-actions {
        align-items: center;
        gap: 6px;
    }

    .spoiler-btn {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        height: 36px;
        width: 36px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        font-size: 14px;
        opacity: 0.6;
        transition: all 0.15s ease;
    }

    .spoiler-btn.active {
        background: rgba(255, 100, 100, 0.2);
        border-color: rgba(255, 100, 100, 0.4);
        opacity: 1;
    }

    .spoiler-btn:hover {
        opacity: 1;
    }

    .submit-comment-btn {
        background: var(--main-text-color);
        color: var(--background-color);
        border: none;
        border-radius: 8px;
        height: 36px;
        width: 36px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: opacity 0.15s ease, transform 0.1s ease;
    }

    .submit-comment-btn:hover:not(:disabled) {
        transform: scale(1.05);
    }

    .submit-comment-btn:disabled {
        opacity: 0.35;
        cursor: not-allowed;
    }

    .submit-spinner {
        width: 14px;
        height: 14px;
        border: 2px solid rgba(0, 0, 0, 0.2);
        border-top-color: var(--background-color);
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
    }

    @keyframes spin {
        to { transform: rotate(360deg); }
    }

    .guest-auth-prompt {
        align-items: center;
        justify-content: space-between;
        padding: 6px 8px;
        font-size: 13px;
        color: var(--secondary-text-color);
    }

    .guest-login-btn {
        background: rgba(255, 255, 255, 0.1);
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: var(--main-text-color);
        border-radius: 6px;
        padding: 5px 14px;
        font-size: 12px;
        font-weight: 500;
        cursor: pointer;
        transition: background 0.15s ease;
    }

    .guest-login-btn:hover {
        background: rgba(255, 255, 255, 0.18);
    }
</style>
