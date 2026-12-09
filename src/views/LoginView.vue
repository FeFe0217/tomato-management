<script setup>
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { loginDemo } from '../session.js'

const route = useRoute()
const router = useRouter()
const name = ref('')
const password = ref('')
const error = ref('')

async function submit() {
  error.value = ''
  if (!name.value.trim()) { error.value = '请输入用户名'; return }
  if (!password.value.trim()) { error.value = '请输入密码'; return }
  try {
    loginDemo(name.value, password.value)
  } catch {
    error.value = '无法保存登录状态，请检查浏览器的会话存储设置。'
    return
  }
  password.value = ''
  const source = route.query.redirect
  const target = typeof source === 'string' && /^\/(?![\/\\])/.test(source)
    ? router.resolve(source) : null
  const businessRoutes = ['/overview', '/environment', '/irrigation', '/growth', '/simulation']
  await router.replace(target && businessRoutes.includes(target.path) ? target.fullPath : '/overview')
}
</script>

<template>
  <section class="login-page">
    <form class="login-card" novalidate @submit.prevent="submit">
      <h1>设施番茄种植管理平台</h1>
      <p>查看温室环境、种植管理与三维生长模拟。</p>
      <p id="demo-login-note" class="demo-note">前端演示登录。请输入任意非空用户名和演示密码。</p>
      <label for="login-name">用户名</label>
      <input id="login-name" v-model="name" autocomplete="username" maxlength="64" required>
      <label for="login-password">密码</label>
      <input id="login-password" v-model="password" type="password" autocomplete="off" required>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button type="submit" aria-describedby="demo-login-note">登录</button>
    </form>
  </section>
</template>

<style scoped>
.login-page { display:grid; place-items:center; min-height:calc(100dvh - 88px); padding:24px 16px; }
.login-card { width:min(100%, 430px); padding:clamp(20px, 5vw, 36px); background:#0b223a; border:1px solid #175677; border-radius:14px; box-shadow:0 12px 44px #00101c88; }
h1 { margin:0 0 8px; font-size:clamp(20px, 5vw, 24px); }
p { color:#afc9db; line-height:1.6; font-size:14px; margin:0 0 16px; }
.demo-note { padding:10px 12px; background:#10314c; border-radius:8px; color:#a5e4fa; }
label { display:block; margin:16px 0 6px; }
input, button { width:100%; border-radius:8px; padding:10px 12px; color:#e5f2fc; font:inherit; }
input { background:#061b30; border:1px solid #286081; }
button { margin-top:20px; background:linear-gradient(#0b91c5,#07517f); border:1px solid #12cfff; cursor:pointer; }
input:focus-visible, button:focus-visible { outline:2px solid #6be1ff; outline-offset:2px; }
.error { color:#ffb6ad; margin:10px 0 0; }
@media (max-width: 1280px) {
  .login-page { min-height:calc(100dvh - 106px); }
}
</style>
