<script>
    import { createEventDispatcher } from "svelte";
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";

    const dispatch = createEventDispatcher();

    let utoken;

    const user_token = localStorageWritable("user_token", null);
    user_token.subscribe((value) => (utoken = JSON.parse(value)));

    export let showed;
    dispatch("setTitle", "Смена пароля");

    let isSaving = false;

    let unsavedParams = {
        currentPassword: "",
        newPassword: "",
        repeatPassword: ""
    };

    let warn = null;

    async function changePassword() {
        if (!unsavedParams.currentPassword || !unsavedParams.newPassword || !unsavedParams.repeatPassword) {
            warn = "Заполните все поля";
            return;
        }

        if (unsavedParams.newPassword !== unsavedParams.repeatPassword) {
            warn = "Пароли не совпадают";
            return;
        }

        if (unsavedParams.newPassword.length < 6) {
            warn = "Пароль должен быть не менее 6 символов";
            return;
        }

        isSaving = true;
        warn = null;

        try {
            const res = await anixApi.settings.changePassword(unsavedParams.currentPassword, unsavedParams.newPassword);
            if (res && res.code == 0) {
                if (utoken && res.token) {
                    utoken.token = res.token;
                    user_token.set(JSON.stringify(utoken));
                }
                if (res.token) anixApi.client.token = res.token;
                dispatch("closeModal");
            } else {
                warn = res?.message || "Не удалось сменить пароль";
                isSaving = false;
            }
        } catch (err) {
            warn = err?.message || "Ошибка соединения с сервером";
            isSaving = false;
        }
    }
</script>

{#if showed}
    <div class="modal-header">
        <div class="modal-title">Смена пароля</div>
        <p class="modal-subtitle">Введите текущий пароль и укажите новый</p>
    </div>

    <div class="modal-content">
        <div class="modal-form">
            {#if warn}
                <div class="modal-warn">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="12" y1="8" x2="12" y2="12"></line>
                        <line x1="12" y1="16" x2="12.01" y2="16"></line>
                    </svg>
                    <span>{warn}</span>
                </div>
            {/if}

            <form class="form-body" onsubmit={(e) => { e.preventDefault(); changePassword(); }}>
                <div class="input-group">
                    <label class="input-label" for="pwd-cur">Текущий пароль</label>
                    <input
                        id="pwd-cur"
                        type="password"
                        class="custom-input"
                        placeholder="Текущий пароль"
                        bind:value={unsavedParams.currentPassword}
                        disabled={isSaving}
                        required
                    />
                </div>
                <div class="input-group">
                    <label class="input-label" for="pwd-new">Новый пароль</label>
                    <input
                        id="pwd-new"
                        type="password"
                        class="custom-input"
                        placeholder="Не менее 6 символов"
                        bind:value={unsavedParams.newPassword}
                        disabled={isSaving}
                        required
                    />
                </div>
                <div class="input-group">
                    <label class="input-label" for="pwd-rep">Повторите пароль</label>
                    <input
                        id="pwd-rep"
                        type="password"
                        class="custom-input"
                        placeholder="Повторите новый пароль"
                        bind:value={unsavedParams.repeatPassword}
                        disabled={isSaving}
                        required
                    />
                </div>
                <button class="submit-btn" type="submit" disabled={isSaving}>
                    {#if isSaving}
                        <span class="spinner"></span>
                    {/if}
                    <span>{isSaving ? "Сохранение..." : "Изменить пароль"}</span>
                </button>
            </form>
        </div>
    </div>
{/if}

<style>
    .modal-header {
        padding: 24px 28px 4px 28px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        flex-shrink: 0;
    }

    .modal-title {
        font-size: 20px;
        font-weight: 700;
        color: var(--main-text-color, #ffffff);
        margin: 0;
        padding: 0;
        letter-spacing: -0.01em;
    }

    .modal-subtitle {
        font-size: 13px;
        color: rgba(255, 255, 255, 0.5);
        margin: 0;
        line-height: 1.4;
    }

    .modal-content {
        padding: 16px 28px 26px 28px;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        width: 100%;
    }

    .modal-form {
        display: flex;
        flex-direction: column;
        gap: 14px;
        width: 100%;
    }

    .modal-warn {
        display: flex;
        align-items: center;
        gap: 8px;
        background: rgba(255, 75, 75, 0.12);
        border: 1px solid rgba(255, 75, 75, 0.25);
        color: #ff6b6b;
        padding: 10px 14px;
        border-radius: 10px;
        font-size: 13px;
        font-weight: 500;
    }

    .form-body {
        display: flex;
        flex-direction: column;
        gap: 14px;
        width: 100%;
    }

    .input-group {
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: 100%;
    }

    .input-label {
        font-size: 12.5px;
        font-weight: 600;
        color: rgba(255, 255, 255, 0.75);
    }

    .custom-input {
        width: 100%;
        height: 40px;
        background: #111113;
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 10px;
        padding: 0 14px;
        font-size: 14px;
        color: #ffffff;
        outline: none;
        box-sizing: border-box;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }

    .custom-input:focus {
        border-color: var(--accent-primary, #ff6b4a);
        box-shadow: 0 0 0 2px rgba(255, 107, 74, 0.2);
    }

    .custom-input:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .submit-btn {
        margin-top: 6px;
        height: 42px;
        width: 100%;
        background: var(--accent-primary, #ff6b4a);
        color: #ffffff;
        border: none;
        border-radius: 10px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        outline: none;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        transition: opacity 0.2s ease, transform 0.15s ease;
    }

    .submit-btn:hover:not(:disabled) {
        opacity: 0.9;
        transform: translateY(-1px);
    }

    .submit-btn:active:not(:disabled) {
        transform: translateY(0);
    }

    .submit-btn:disabled {
        opacity: 0.6;
        cursor: not-allowed;
    }

    .spinner {
        width: 16px;
        height: 16px;
        border: 2px solid rgba(255, 255, 255, 0.3);
        border-top-color: #ffffff;
        border-radius: 50%;
        animation: spin 0.7s linear infinite;
    }

    @keyframes spin {
        to { transform: rotate(360deg); }
    }
</style>
