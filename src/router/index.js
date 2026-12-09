import { createRouter, createWebHashHistory } from 'vue-router'

import DashboardView from '../views/DashboardView.vue'
import EnvironmentView from '../views/EnvironmentView.vue'
import IrrigationView from '../views/IrrigationView.vue'
import GrowthView from '../views/GrowthView.vue'
import GrowthSimulationView from '../views/GrowthSimulationView.vue'

// 五个页面的路由配置
const routes = [
  { path: '/login', name: 'Login', component: () => import('../views/LoginView.vue') },
  { path: '/simulation', component: GrowthSimulationView },
  {
    path: '/',
    redirect: '/overview'
  },
  {
    path: '/overview',
    name: 'Overview',
    component: DashboardView
  },
  {
    path: '/environment',
    name: 'Environment',
    component: EnvironmentView
  },
  {
    path: '/irrigation',
    name: 'Irrigation',
    component: IrrigationView
  },
  {
    path: '/growth',
    name: 'Growth',
    component: GrowthView
  },
  {
    path: '/analytics',
    name: 'Analytics',
    redirect: '/simulation'
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/overview'
  }
]

// 创建路由实例
const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes
})

export default router


