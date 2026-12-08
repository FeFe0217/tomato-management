import { computed, ref, shallowRef } from 'vue'

export function useSimulationTimeline(first, days) {
  const totalDays = ref(days)
  const completedDays = ref(0)
  const selectedDay = ref(0)
  const history = shallowRef([first])
  const snapshot = computed(() => history.value[selectedDay.value])
  const latest = computed(() => history.value[completedDays.value])
  const progress = computed(() => (totalDays.value ? completedDays.value / totalDays.value * 100 : 0).toFixed(1))

  function acceptSnapshot(next) {
    history.value = next.dayIndex === 0 ? [next] : [...history.value, next]
    completedDays.value = next.dayIndex
    selectedDay.value = next.dayIndex
  }

  function initialize(initialSnapshot, dayCount) {
    totalDays.value = dayCount
    acceptSnapshot(initialSnapshot)
  }

  function selectDay(day) {
    if (Number.isInteger(day)) selectedDay.value = Math.min(completedDays.value, Math.max(0, day))
  }

  return { totalDays, completedDays, selectedDay, history, snapshot, latest, progress, initialize, acceptSnapshot, selectDay }
}
