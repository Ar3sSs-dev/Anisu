<script>
    export let title;
</script>

<span class="text-title">{title}</span>

<style>
    .text-title {
        font-size: 20px;
        font-weight: bold;
        color: var(--main-text-color);
        width: 80%;
        max-width: 760px;
        margin: 20px auto 10px auto;
        display: block;
        transition: opacity 0.1s ease-in-out;
    }
</style>