<script>
    import CollectionFullRowCard from "../components/elements/CollectionFullRowCard.svelte";
    import Preloader from "../components/gui/Preloader.svelte";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import AuthPlaceholder from "./AuthPlaceholder.svelte";
    import BaseMainButton from "../components/buttons/BaseMainButton.svelte";
    import { collectionsSort } from "../components/stores/contextMenuStore.js";

    export let args = {};

    let page = 0;
    let sort = $collectionsSort;
    let allData = [];
    let firstData =
        sort == 0
            ? anixApi.collection.getCollectionFavorites(page)
            : anixApi.collection.all(page, sort);

    let updateInfo = false;

    $: if (sort !== $collectionsSort) {
        sort = $collectionsSort;
        page = 0;
        allData = [];
        firstData =
            sort == 0
                ? anixApi.collection.getCollectionFavorites(page)
                : anixApi.collection.all(page, sort);
    }

    async function getCollectionPage() {
        const data =
            sort == 0
                ? await anixApi.collection.getCollectionFavorites(page)
                : await anixApi.collection.all(page, sort);
        allData = allData.concat(data.content);
        updateInfo = false;
    }

    setViewportScrollEvent(async (e) => {
        if (
            e.target.scrollTop >= e.target.scrollHeight - 2000 &&
            !updateInfo
        ) {
            updateInfo = true;
            page++;
            await getCollectionPage();
        }
    });
</script>

<MetaInfo subTitle="Коллекции" />

<div class="collections-list">
    {#if sort == 0 && !anixApi.client.token}
        <AuthPlaceholder />
    {:else}
        {#await firstData}
            <Preloader />
        {:then data}
            {#if (!data?.content || data.content.length === 0) && allData.length === 0}
                <div class="empty-placeholder flex-column align-center justify-center">
                    <span class="empty-title">Коллекции не найдены</span>
                    <span class="empty-desc">В этой категории пока нет доступных коллекций</span>
                </div>
            {:else}
                {#if data?.content}
                    {#each data.content as collection (collection.id)}
                        <CollectionFullRowCard {collection} />
                    {/each}
                {/if}
                {#each allData as collection (collection.id)}
                    <CollectionFullRowCard {collection} />
                {/each}
            {/if}
        {:catch error}
            <div class="empty-placeholder flex-column align-center justify-center">
                <span class="empty-title">Ошибка загрузки коллекций</span>
                <span class="empty-desc">{error?.message === 'Timeout' ? 'Превышено время ожидания ответа от сервера (Timeout)' : (error?.message || 'Не удалось получить данные')}</span>
                <BaseMainButton style="primary" width="160px" height="38" onClickCallback={() => {
                    page = 0;
                    allData = [];
                    firstData =
                        sort == 0
                            ? anixApi.collection.getCollectionFavorites(page)
                            : anixApi.collection.all(page, sort);
                }}>Повторить</BaseMainButton>
            </div>
        {/await}
    {/if}
</div>

<style>
    .collections-list {
        padding: 16px 28px 40px;
        max-width: 1100px;
        margin: 0 auto;
        width: 100%;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        gap: 12px;
    }

    .empty-placeholder {
        margin-top: 80px;
        text-align: center;
        gap: 12px;
        width: 100%;
        color: var(--secondary-text-color);
    }

    .empty-title {
        font-size: 18px;
        font-weight: 600;
        color: var(--main-text-color);
    }

    .empty-desc {
        font-size: 14px;
        color: var(--secondary-text-color);
        max-width: 400px;
    }
</style>

