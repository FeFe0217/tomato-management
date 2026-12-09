<script setup>
import { onMounted, onUnmounted, ref, watch } from "vue"
import { RouterLink, useRoute } from "vue-router"
import { logout, username } from "../session.js"

const beijingFormatter = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
})

function readBeijingClock() {
  const parts = Object.fromEntries(beijingFormatter.formatToParts(new Date()).map(
    ({ type, value }) => [type, value]
  ))
  return {
    date: [parts.year, parts.month, parts.day].join('-'),
    time: [parts.hour, parts.minute, parts.second].join(':'),
    weekday: parts.weekday
  }
}

const clock = ref(readBeijingClock())
let clockTimer
onMounted(() => {
  clockTimer = setInterval(() => { clock.value = readBeijingClock() }, 1000)
})
onUnmounted(() => clearInterval(clockTimer))

const route = useRoute()
const account = ref(null)
const accountError = ref('')
watch(() => route.fullPath, closeAccount)

function closeAccount() {
  if (account.value) account.value.open = false
  accountError.value = ''
}

function signOut() {
  try {
    logout()
    closeAccount()
  } catch {
    accountError.value = '无法清除会话，请检查浏览器设置。'
  }
}

const navItems = [
  { label: "综合总览", path: "/overview" },
  { label: "环境监测", path: "/environment" },
  { label: "水肥管理", path: "/irrigation" },
  { label: "生长监测", path: "/growth" },
  { label: "三维生长模拟", path: "/simulation" }
]
</script>

<template>
  <header class="top-header">
    <div class="header-inner">

      <div class="brand">
        <div class="brand-logo">🍅</div>

        <div class="brand-info">
          <h1>设施番茄种植管理平台</h1>
          <p>Greenhouse Tomato Cultivation Management System</p>
        </div>
      </div>

      <nav class="top-nav">
        <RouterLink
          v-for="item in navItems"
          :key="item.path"
          :to="item.path"
          class="nav-item"
          exact-active-class="nav-active"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="header-right">

        <div class="date-time">
          <span class="clock-icon">◷</span>
          <div class="date-lines">
            <strong>{{ clock.date }}</strong>
            <strong>{{ clock.time }}</strong>
            <small>{{ clock.weekday }}</small>
          </div>
        </div>

        <div class="header-status">
          <i></i>
          <span>系统运行中</span>
        </div>

        <details ref="account" class="account" @keydown.esc.prevent="closeAccount">
          <summary class="account-trigger" aria-label="账户">
            <span v-if="username" class="account-label" :title="username">
              <strong>{{ username }}</strong>
              <small>已登录 · 演示</small>
            </span>
            <span class="user-avatar" aria-hidden="true">♟</span>
          </summary>
          <div class="account-popover">
            <template v-if="username">
              <button type="button" @click="signOut">退出登录</button>
              <p v-if="accountError" role="alert">{{ accountError }}</p>
            </template>
            <RouterLink v-else
              :to="{ name: 'Login', query: route.name === 'Login' ? route.query : { redirect: route.fullPath } }"
              @click="closeAccount">登录</RouterLink>
          </div>
        </details>

      </div>

    </div>
  </header>
</template>

<style scoped>
.account { position:relative; flex-shrink:0; }
.account-trigger { display:flex; align-items:center; gap:7px; list-style:none; cursor:pointer; }
.account-trigger::-webkit-details-marker { display:none; }
.account-label { display:grid; min-width:0; max-width:72px; text-align:right; }
.account-label strong { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:12px; }
.account-label small { color:#91daed; white-space:nowrap; font-size:10px; }
.account-popover { position:absolute; top:calc(100% + 7px); right:0; min-width:128px; padding:6px; background:#0b263f; border:1px solid #216486; border-radius:9px; box-shadow:0 8px 24px #0008; }
.account-popover :is(a, button) { display:block; width:100%; padding:8px 10px; text-align:left; background:none; border:0; border-radius:5px; color:#e5f2fc; font:inherit; font-size:14px; text-decoration:none; cursor:pointer; }
.account-popover :is(a, button):hover { background:#103c59; }
.account-popover p { font-size:12px; color:#ffb6ad; margin:6px; }
@media (max-width:1280px) {
  .top-header { position:sticky; left:0; width:100vw; height:106px; }
  .header-inner { grid-template-columns:minmax(0,1fr) auto; grid-template-rows:54px 44px; gap:4px 8px; padding:0 10px; }
  .brand { gap:6px; }
  .brand-logo { width:32px; height:32px; font-size:25px; }
  .brand-info h1 { white-space:normal; font-size:clamp(13px, 3.4vw, 18px); letter-spacing:0; }
  .brand-info p, .date-time, .header-status { display:none; }
  .header-right { grid-column:2; grid-row:1; }
  .top-nav { grid-row:2; grid-column:1/-1; justify-content:flex-start; overflow:auto; gap:6px; }
  .nav-item { min-width:auto; padding:8px; font-size:12px; }
  .account-popover { top:calc(100% + 56px); }
}
</style>
