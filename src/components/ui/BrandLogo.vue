<script setup>
// Logotipo oficial só com o texto (derivado de public/agendaspro_com_texto.png, sem o ícone).
// `light` = versão branca para fundos escuros. Onde não há texto, usa-se o ícone (favicon, manifest).
// O link que envolve o logo já traz aria-label; por isso alt vazio (evita anunciar o nome duas vezes).
defineProps({ light: Boolean })
</script>

<template>
  <img
    :src="light ? '/logo-agendaspro-branco.png' : '/logo-agendaspro.png'"
    alt=""
    width="223"
    height="32"
    class="h-8 w-auto max-w-none"
    decoding="async"
  />
</template>
