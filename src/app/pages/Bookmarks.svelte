<script>
    import AnimeColumnCard from "../components/elements/AnimeColumnCard.svelte";
    import MetaInfo from "../components/gui/MetaInfo.svelte";
    import Preloader from "../components/gui/Preloader.svelte";
    import AuthPlaceholder from "./AuthPlaceholder.svelte";
    import DropdownButton from "../components/buttons/DropdownButton.svelte"
    import BaseMainButton from "../components/buttons/BaseMainButton.svelte";
    import utils from "../utils";
    import { pageCache } from "../components/stores/pageCache.js";
    import { bookmarksType, bookmarksSort, bookmarksTotalCount } from "../components/stores/contextMenuStore.js";
    import { get } from "svelte/store";
    import { onDestroy } from "svelte";

    export let args = {};

    if (!args || typeof args !== 'object') args = {};
    $: if (!args || typeof args !== 'object') args = {};

    let page = 0;
    let total_count = null;
    let firstData_count = null;
    let allData = [];
    let firstDataResolved = null;
    let firstData;

    if (args.typeBookmark === undefined) args.typeBookmark = (!args?.isModal && $bookmarksType !== undefined) ? $bookmarksType : 0;
    if (args.sort === undefined) args.sort = (!args?.isModal && $bookmarksSort !== undefined) ? $bookmarksSort : 1;

    // Синхронизация с контекстным селектором сайдбара
    $: if (!args?.isModal && $bookmarksType !== undefined && $bookmarksType !== args.typeBookmark) {
        setReleasesType($bookmarksType);
    }

    // Синхронизация с селектором сортировки сайдбара
    $: if (!args?.isModal && $bookmarksSort !== undefined && $bookmarksSort !== args.sort) {
        setSortType($bookmarksSort);
    }

    function saveCache() {
        if (firstDataResolved) {
            pageCache.update(cache => {
                const key = `Bookmarks_${args.typeBookmark}_${args?.id ?? 'my'}_${args.sort}`;
                cache[key] = {
                    page,
                    total_count,
                    firstData_count,
                    allData,
                    firstDataResolved
                };
                return cache;
            });
        }
    }

    function loadFromCache() {
        const key = `Bookmarks_${args.typeBookmark}_${args?.id ?? 'my'}_${args.sort}`;
        const cached = get(pageCache)[key];
        if (cached) {
            page = cached.page;
            total_count = cached.total_count;
            firstData_count = cached.firstData_count;
            allData = cached.allData;
            firstData = Promise.resolve(cached.firstDataResolved);
            firstDataResolved = cached.firstDataResolved;
            if (!args?.isModal) {
                $bookmarksTotalCount = total_count;
            }
            return true;
        }
        return false;
    }

    if (!loadFromCache()) {
        firstData = args?.id || args.typeBookmark != 0
            ? anixApi.profile.getBookmarks({
                  type: args.typeBookmark,
                  id: args?.id ?? null,
                  sort: args.sort,
                  page,
              })
            : anixApi.profile.getFavorites({
                  page: 0,
                  sort: args.sort,
                  filter_announce: 0,
              });
    }

    $: if (firstData && typeof firstData.then === 'function') {
        firstData.then(data => {
            firstDataResolved = data;
        });
    } else if (firstData) {
        firstDataResolved = firstData;
    }

    import { bookmarkUpdateStore } from "../components/stores/bookmarkUpdateStore.js";
    import { updateCachedReleaseStatus, clearPageCache } from "../components/stores/pageCache.js";

    const unsubscribeBookmark = bookmarkUpdateStore.subscribe(evt => {
        if (!evt) return;
        updateCachedReleaseStatus(evt.releaseId, evt.status, evt.isFavorite);
        const updateItem = (item) => {
            if (!item) return item;
            if (item.id === evt.releaseId || item.release?.id === evt.releaseId) {
                const target = item.release || item;
                if (evt.status !== null && evt.status !== undefined) target.profile_list_status = evt.status;
                if (evt.isFavorite !== null && evt.isFavorite !== undefined) target.is_favorite = evt.isFavorite;
            }
            return item;
        };
        if (Array.isArray(allData)) allData = allData.map(updateItem);
        if (firstDataResolved && Array.isArray(firstDataResolved.content)) {
            firstDataResolved.content = firstDataResolved.content.map(updateItem);
            firstDataResolved = { ...firstDataResolved };
        }
    });

    onDestroy(() => {
        saveCache();
        unsubscribeBookmark();
        if (!args?.isModal) {
            $bookmarksTotalCount = null;
        }
    });

    let updateInfo = false;

    async function getMainPage() {
        let data;

        if (args.typeBookmark == 0) {
            data = await anixApi.profile.getFavorites({
                page,
                sort: args.sort,
                filter_announce: 0,
            });
        } else {
            data = await anixApi.profile.getBookmarks({
                type: args.typeBookmark,
                id: args?.id ?? null,
                sort: args.sort,
                page,
            });
        }

        allData = allData.concat(data.content);
        updateInfo = false;
    }

    function setTotalCount(count) {
        total_count = count;
        if (!args?.isModal) {
            $bookmarksTotalCount = count;
        }
    }

    function setFirstDataCount(count) {
        firstData_count = count;
    }

    function setReleasesType(type) {
        if (args.typeBookmark === type) return;
        let viewport = document.getElementById("viewport");

        saveCache();

        args.typeBookmark = type;
        page = 0;
        allData = [];
        total_count = null;
        if (!args?.isModal) {
            $bookmarksTotalCount = null;
        }
        if (!loadFromCache()) {
            switch (type) {
                case 0:
                    firstData = anixApi.profile.getFavorites({
                        page: 0,
                        sort: args.sort,
                        filter_announce: 0,
                    });
                    break;

                case 1:
                case 2:
                case 3:
                case 4:
                case 5:
                    firstData = anixApi.profile.getBookmarks({
                        type: args.typeBookmark,
                        id: args?.id ?? null,
                        sort: args.sort,
                        page,
                    });
                    break;
            }
        }

        viewport.scrollTop = 0;
    }

    function setSortType(sortVal) {
        if (args.sort === sortVal) return;
        let viewport = document.getElementById("viewport");
        saveCache();
        args.sort = sortVal;
        page = 0;
        allData = [];
        total_count = null;
        if (!args?.isModal) {
            $bookmarksTotalCount = null;
        }
        if (!loadFromCache()) {
            if (args.typeBookmark == 0) {
                firstData = anixApi.profile.getFavorites({
                    page: 0,
                    sort: args.sort,
                    filter_announce: 0,
                });
            } else {
                firstData = anixApi.profile.getBookmarks({
                    type: args.typeBookmark,
                    id: args?.id ?? null,
                    sort: args.sort,
                    page,
                });
            }
        }
        if (viewport) viewport.scrollTop = 0;
    }

    const scrollEvent = async (e) => {
        if (
            e.target.scrollTop >= e.target.scrollHeight - 2000 &&
            !updateInfo &&
            total_count > allData.length + firstData_count
        ) {
            updateInfo = true;
            page++;
            await getMainPage();
        }
    };

    if (args?.isModal) {
        waitForElm(".releases-container.modal-content").then((elem) => {
            elem.addEventListener("scroll", scrollEvent);
        });
    } else {
        setViewportScrollEvent(scrollEvent);
    }
</script>

<MetaInfo subTitle="Закладки" />

{#if !anixApi.client.token && !args?.isModal}
    <AuthPlaceholder />
{:else}
    {#if args?.isModal}
        <div
            class="releases-type flex-row modal-title"
            tabindex="-1"
        >
            <button
                class="releases-type-title flex-column"
                class:selected={args.typeBookmark == 1}
                onclick={() => setReleasesType(1)}
            >
                Смотрю
            </button>
            <button
                class="releases-type-title flex-column"
                class:selected={args.typeBookmark == 2}
                onclick={() => setReleasesType(2)}
            >
                В планах
            </button>
            <button
                class="releases-type-title flex-column"
                class:selected={args.typeBookmark == 3}
                onclick={() => setReleasesType(3)}
            >
                Просмотрено
            </button>
            <button
                class="releases-type-title flex-column"
                class:selected={args.typeBookmark == 4}
                onclick={() => setReleasesType(4)}
            >
                Отложено
            </button>
            <button
                class="releases-type-title flex-column"
                class:selected={args.typeBookmark == 5}
                onclick={() => setReleasesType(5)}
            >
                Брошено
            </button>
        </div>
    {/if}
    <div
        tabindex="-1"
        class="releases-container flex-column"
        class:modal-content={args?.isModal}
        id:modal-bookmark={args?.isModal}
    >
        {#if args?.isModal}
            <div class="flex-row releases-title">
                <span>Всего {total_count}</span>
                <DropdownButton values={utils.bookmarkSortValues} value={args.sort} width={300} onChange={(e, v) => {
                    setSortType(v);
                }}/>
            </div>
        {/if}
        {#await firstData}
            <Preloader />
        {:then Releases}
            {setTotalCount(Releases?.total_count ?? 0)}
            {setFirstDataCount(Releases?.content?.length ?? 0)}
            {#if (!Releases?.content || Releases.content.length === 0) && allData.length === 0}
                <div class="empty-placeholder flex-column align-center justify-center">
                    <span class="empty-title">Здесь пока ничего нет</span>
                    <span class="empty-desc">Добавьте аниме в закладки, чтобы они отображались здесь</span>
                </div>
            {:else}
                <div class="cards-grid">
                    {#if Releases?.content}
                        {#each Releases.content as Release}
                            <AnimeColumnCard anime={Release} />
                        {/each}
                    {/if}
                    {#each allData as Release}
                        <AnimeColumnCard anime={Release} />
                    {/each}
                </div>
            {/if}
        {:catch error}
            <div class="empty-placeholder flex-column align-center justify-center">
                <span class="empty-title">Ошибка загрузки закладок</span>
                <span class="empty-desc">{error?.message === 'Timeout' ? 'Превышено время ожидания ответа от сервера (Timeout)' : (error?.message || 'Не удалось получить данные')}</span>
                <BaseMainButton style="primary" width="160px" height="38" onClickCallback={() => {
                    page = 0;
                    allData = [];
                    firstData = args?.id || args?.typeBookmark != 0
                        ? anixApi.profile.getBookmarks({
                              type: args?.typeBookmark ?? 0,
                              id: args?.id ?? null,
                              sort: args?.sort ?? 1,
                              page,
                          })
                        : anixApi.profile.getFavorites({
                              page: 0,
                              sort: args?.sort ?? 1,
                              filter_announce: 0,
                          });
                }}>Повторить</BaseMainButton>
            </div>
        {/await}
    </div>
{/if}

<style>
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

    .cards-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
        gap: 20px;
        padding: 20px;
    }

    .releases-container {
        width: 100%;
        height: 100%;
    }

    .releases-title {
        margin-top: var(--margin-title, 16px);
        margin-left: 23px;
        margin-right: 23px;
        justify-content: space-between;
    }

    .releases-container.modal-content {
        width: 100% !important;
        height: 94.3% !important;
        margin-top: 0 !important;
    }

    .releases-type.modal-title {
        padding: 0 !important;
        margin: 0 !important;
        flex-direction: row !important;
    }

    .releases-type {
        width: 100%;
        height: 50px;
        justify-content: center;
        align-items: center;
        position: sticky;
        top: 0;
        background-color: var(--background-color);
        z-index: 1;
    }

    .releases-type-title {
        margin-right: auto;
        height: 100%;
        padding-left: 20px;
        padding-right: 20px;
        font-size: 16px !important;
        display: flex;
        justify-content: center;
        align-items: center;
        color: var(--third-text-color);
        transition: all 0.3s ease;
        font-weight: 400;
        position: relative;
    }

    .releases-type-title:hover {
        cursor: pointer;
        background-color: var(--alt-background-color);
    }

    .releases-type-title:last-child {
        margin-right: 80px;
    }

    .releases-type-title:first-child {
        margin-left: 80px;
    }

    .selected {
        font-weight: bold;
        color: var(--main-text-color);
    }

    .selected:hover {
        background-color: var(--background-color);
        cursor: default;
    }

    .selected::after {
        content: "";
        position: absolute;
        bottom: 0;
        left: 0;
        width: 100%;
        height: 2px;
        background-color: var(--main-text-color);
        transform-origin: center;
        will-change: transform;
        animation: line-grow 0.5s cubic-bezier(0.55, 0, 0.1, 1) forwards;
    }

    @keyframes line-grow {
        0% {
            transform: scaleX(0);
            opacity: 0;
        }
        100% {
            transform: scaleX(1);
            opacity: 1;
        }
    }
</style>

