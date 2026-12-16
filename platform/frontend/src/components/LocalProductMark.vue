<script setup lang="ts">
defineProps<{index:number}>()
const outlines=[
  'M12 40Q10 13 48 6Q49 39 12 40ZM12 40L39 16',
  'M11 43L24 12L29 6L40 43ZM15 35L35 33M20 26L31 24',
  'M26 9C4 8 4 42 23 45C46 51 54 15 32 9L27 7ZM27 12Q19 29 26 43',
  'M26 5Q49 22 36 41Q23 53 14 39Q7 26 26 5ZM26 11Q18 27 21 39',
  'M16 23Q12 7 29 11Q45 5 43 21Q43 40 27 43Q11 42 16 23ZM28 11L35 3',
  'M8 34Q2 20 17 11Q38 0 46 16Q57 33 38 42Q18 51 8 34ZM15 30Q12 20 23 15Q38 9 41 22Q43 33 30 37Q19 40 15 30Z',
]
const colors=['#688953','#bea269','#936440','#dfce9e','#a65044','#90a759']
</script>
<template>
  <svg viewBox="0 0 54 52" aria-hidden="true"><path :d="outlines[index]" :fill="colors[index]" stroke="#634e32" stroke-width="1.6"/></svg>
</template>
