<script>
    import { localStorageWritable } from "@babichjacob/svelte-localstorage";
    import { DefaultResult, LoginResult } from "anixartjs";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import BaseMainButton from "../components/buttons/BaseMainButton.svelte";
    import { fade } from "svelte/transition";
    let u;

    const user = localStorageWritable("user_token", null);
    user.subscribe((value) => (u = value));

    let lastError = null;
    let waitLogin = false;
    let errorTimeout = null;

    let loginValue = localStorage.getItem("saved_login") || "";
    let rememberLogin = localStorage.getItem("remember_login") === "true";

    function clearSavedLogin() {
        loginValue = "";
        localStorage.removeItem("saved_login");
        localStorage.removeItem("remember_login");
        rememberLogin = false;
    }

    function setError(error) {
        lastError = error;

        if (errorTimeout) clearTimeout(errorTimeout);

        errorTimeout = setTimeout(() => {
            lastError = null;
        }, 5000);
    }

    async function login() {
        waitLogin = true;
        lastError = null;

        const login = document.getElementById("login").value;
        const password = document.getElementById("password").value;

        if (rememberLogin) {
            localStorage.setItem("saved_login", login);
            localStorage.setItem("remember_login", "true");
        } else {
            localStorage.removeItem("saved_login");
            localStorage.removeItem("remember_login");
        }

        if (login.toLowerCase() === "token") {
            user.set(JSON.stringify({ id: 1, token: password }));
            location.reload();
            return;
        }

        try {
            const res = await anixApi.auth.signIn({
                login: login,
                password: password,
            });

            switch (res?.code) {
                case DefaultResult.Ok:
                    user.set(
                        JSON.stringify({
                            id: res.profile.id,
                            token: res.profileToken.token,
                        }),
                    );
                    location.reload();
                    analytics.trackEvent("new_login");
                    break;
                case LoginResult.InvalidLogin:
                    setError("Неверный логин!");
                    break;

                case LoginResult.InvalidPassword:
                    setError("Неверный пароль!");
                    break;

                default:
                    setError(
                        "Авторизация временно недоступна из-за ограничений API Anixart. Просмотр каталога доступен в гостевом режиме.",
                    );
                    break;
            }
        } catch (err) {
            console.error("Login failed:", err);
            setError(
                "Авторизация временно недоступна из-за ограничений API Anixart. Просмотр каталога доступен в гостевом режиме.",
            );
        } finally {
            waitLogin = false;
        }
    }
</script>

<MetaInfo subTitle="Вход в аккаунт" />

<div class="login-page">
    {#if lastError}
        <div
            class="login-error"
            in:fade={{ duration: 200 }}
            out:fade={{ duration: 300 }}
        >
            {lastError}
        </div>
    {/if}
    <div class="login-form">
        <div class="login-form-title">Вход в аккаунт</div>
        <div class="login-form-input">
            <div class="login-form-input-label flex-row justify-between align-center">
                <span>Логин</span>
                {#if loginValue}
                    <button type="button" class="clear-login-btn" onclick={clearSavedLogin} title="Очистить сохранённый логин">
                        Очистить ✕
                    </button>
                {/if}
            </div>
            <input type="text" id="login" bind:value={loginValue} />
        </div>
        <div class="login-form-input">
            <div class="login-form-input-label">Пароль</div>
            <input type="password" id="password" />
        </div>
        <div class="login-remember flex-row align-center">
            <label class="remember-checkbox-label flex-row align-center">
                <input type="checkbox" bind:checked={rememberLogin} />
                <span>Запомнить логин</span>
            </label>
        </div>
        <div class="login-form-button">
            <BaseMainButton
                style="primary"
                width="100%"
                borderRadius={6}
                height={30}
                isLoading={waitLogin}
                onClickCallback={async () => await login()}
                >Войти</BaseMainButton
            >
        </div>
        <div class="login-register-link flex-row align-center justify-center">
            <span>Ещё нет аккаунта?</span>
            <button type="button" class="register-btn" onclick={() => winApi.openLink('https://anixart.tv/')}>
                Зарегистрируйтесь
            </button>
        </div>
    </div>
</div>

<style>
    .login-page {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
    }

    .login-form {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        width: 35%;
        border-radius: 10px;
        padding-left: 20px;
        padding-right: 20px;
    }

    .login-error {
        position: absolute;
        top: 50px;
        margin-bottom: 10px;
        width: 35%;
        background-color: var(--danger-color);
        color: var(--main-text-color);
        text-align: center;
        padding: 10px;
        border-radius: 6px;
    }

    .login-form-input {
        display: flex;
        flex-direction: column;
        margin-top: 10px;
        margin-bottom: 10px;
        width: 100%;
    }

    .login-form-input-label {
        font-size: 16px;
        color: var(--secondary-text-color);
        margin-bottom: 5px;
    }

    .login-form-input input[type="text"],
    .login-form-input input[type="password"] {
        width: 100%;
        height: 40px;
        border-radius: 6px;
        border: 1px solid var(--rate-back-color);
        background-color: var(--alt-background-color);
        color: var(--main-text-color);
        padding: 0 10px;
        box-sizing: border-box;
    }

    .login-form-title {
        font-size: 24px;
        font-weight: bold;
    }

    .login-form-button {
        margin: 10px 0;
        width: 100%;
    }

    .clear-login-btn {
        background: none;
        border: none;
        color: var(--secondary-text-color);
        font-size: 12px;
        cursor: pointer;
        padding: 2px 6px;
        border-radius: 4px;
        transition: color 0.15s, background-color 0.15s;
    }

    .clear-login-btn:hover {
        color: var(--danger-color, #ff4d4f);
        background-color: rgba(255, 77, 79, 0.1);
    }

    .login-remember {
        width: 100%;
        margin-top: 4px;
        margin-bottom: 12px;
    }

    .remember-checkbox-label {
        font-size: 14px;
        color: var(--secondary-text-color);
        cursor: pointer;
        user-select: none;
        gap: 8px;
    }

    .remember-checkbox-label input[type="checkbox"] {
        accent-color: var(--accent-primary, #ff6b4a);
        cursor: pointer;
        width: 16px;
        height: 16px;
    }

    .login-register-link {
        margin-top: 16px;
        font-size: 14px;
        color: var(--secondary-text-color);
        gap: 6px;
    }

    .register-btn {
        background: none;
        border: none;
        color: var(--accent-primary, #ff6b4a);
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        padding: 0;
        text-decoration: underline;
        text-underline-offset: 3px;
        transition: opacity 0.15s;
    }

    .register-btn:hover {
        opacity: 0.8;
    }
</style>
