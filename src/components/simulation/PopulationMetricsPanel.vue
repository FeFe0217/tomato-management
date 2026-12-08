<script setup>defineProps(['metrics']);const fields={plantCount:'植株总数',averageHeightCm:'平均株高 cm',averageLeafAreaCm2:'平均叶面积 cm²',totalFruitCount:'果实总数',estimatedYieldKg:'预计产量 kg'}</script>
<template><section><h3>群体指标</h3><p v-for="(label,key) in fields" :key="key">{{label}}：{{metrics?.[key] ?? '—'}}</p></section></template>
