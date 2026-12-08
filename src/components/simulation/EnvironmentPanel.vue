<script setup>defineProps(['date','environment'])</script>
<template><section><h3>环境信息</h3><p>{{date}}</p><template v-if="environment"><p>温度 {{environment.meanTempC ?? '—'}} ℃</p><p>DLI {{environment.dliMolM2Day ?? '—'}} mol·m⁻²·day⁻¹</p></template><p v-else>未开始采集 / 初始状态</p></section></template>
