<script>
    export let item;
    import BookmarkStatsDot from "../elements/BookmarkStatsDot.svelte";
    export let size = 16;
    export let type = "flex";
</script>

<div class="stats-info stats-{type}">
    <BookmarkStatsDot
        color="--watching-color"
        name="Смотрю"
        count={item.watching_count}
        {size}
    />
    <BookmarkStatsDot
        color="--plan-color"
        name="В планах"
        count={item.plan_count}
        {size}
    />
    <BookmarkStatsDot
        color="--completed-color"
        name="Просмотрено"
        count={item.completed_count}
        {size}
    />
    <BookmarkStatsDot
        color="--hold-on-color"
        name="Отложено"
        count={item.hold_on_count}
        {size}
    />
    <BookmarkStatsDot
        color="--dropped-color"
        name="Брошено"
        count={item.dropped_count}
        {size}
    />
</div>

<style>
    .stats-info {
        margin-top: 15px;
        width: 100%;
        max-width: 387px;
        box-sizing: border-box;
    }

    .stats-flex {
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        gap: 15px;
    }

    .stats-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px 12px;
        width: 100%;
        box-sizing: border-box;
    }
</style>