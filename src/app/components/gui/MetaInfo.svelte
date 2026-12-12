<script>
    export let subTitle;
    export let title = "Anisu";
</script>

<svelte:head>
    <title>{subTitle ? `${subTitle} - ${title}` : title}</title>
</svelte:head>