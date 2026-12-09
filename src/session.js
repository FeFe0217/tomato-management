import { readonly, ref } from 'vue'

const key = 'tomato.demo.username'
const currentUsername = ref('')
try {
  currentUsername.value = sessionStorage.getItem(key) ?? ''
} catch {
  // The form reports a storage error if a session cannot be saved.
}

export const username = readonly(currentUsername)

export function loginDemo(name, password) {
  const trimmed = name.trim()
  if (!trimmed || !password.trim()) return false
  sessionStorage.setItem(key, trimmed)
  currentUsername.value = trimmed
  return true
}

export function logout() {
  sessionStorage.removeItem(key)
  currentUsername.value = ''
}
