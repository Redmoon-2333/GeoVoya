<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { bands } from '../curriculum'

const props = defineProps<{ stop: string; initialBand: number }>()
const emit = defineEmits<{ focus: [position: number] }>()
const position = ref(props.stop === '05A' ? props.initialBand : 0)
const rain = ref(0)
const profiles = [
  { x: 45, y: 137, altitude: 600 }, { x: 180, y: 101, altitude: 950 },
  { x: 303, y: 69, altitude: 1250 }, { x: 432, y: 34, altitude: 1450 },
]
const marked = computed(() => profiles[position.value] ?? profiles[0]!)
const band = computed(() => bands[position.value] ?? bands[0]!)
const layers = ['树冠', '主干', '树基']
const water = [
  { path: 'M78,44 Q91,53 107,68 T144,92 Q170,112 199,123 T247,138 Q270,150 298,153 T347,153', x: 78, y: 44 },
  { path: 'M203,117 Q224,131 247,138 T294,152 Q321,155 347,153', x: 203, y: 117 },
]
const drop = computed(() => water[position.value] ?? water[0]!)
watch(() => props.stop, () => { position.value = 0; rain.value = 0 })
function adjust(value: number) {
  position.value = value
  emit('focus', props.stop === '09' ? Math.round(value / 25) : value)
}
function rainAt(index: number) {
  adjust(index)
  rain.value++
}
</script>

<template>
  <div class="transect">
    <template v-if="stop === '05A'">
      <svg viewBox="0 0 480 190" role="img" :aria-label="'山地带谱示意，当前海拔 ' + marked.altitude + ' 米'">
        <path fill="#cdd2bb" d="M0 148 55 121 100 130 166 83 202 94 244 61 282 75 363 38 415 54 480 18V190H0Z"/>
        <path fill="#66836f" d="M0 150 45 137 75 128 108 133 139 109 180 101 218 104 256 91 303 69 330 78 372 51 405 57 432 34 462 42 480 33V190H0Z"/>
        <g stroke="#c8d4be" stroke-width="1" fill="none" opacity=".6">
          <path d="M0 169Q77 124 142 142T300 106T480 75"/><path d="M0 181Q107 152 155 158T329 121T480 93"/>
          <path d="M75 190Q142 169 207 170T346 140T480 115"/>
        </g>
        <line :x1="marked.x" y1="15" :x2="marked.x" y2="180" stroke="#ab4e35" stroke-dasharray="3 4"/>
        <circle :cx="marked.x" :cy="marked.y" r="5" fill="#fff4d7" stroke="#ab4e35" stroke-width="3"/>
        <text x="15" y="23" fill="#415449" font-size="12">植被垂直带示意</text>
      </svg>
      <label class="range-caption" for="atlas-altitude"><span>沿坡取样</span><strong>{{ marked.altitude }} m</strong></label>
      <input id="atlas-altitude" type="range" min="0" max="3" step="1" :value="position" :aria-valuetext="marked.altitude + '米，' + band.title" @input="adjust(Number(($event.target as HTMLInputElement).value))"/>
      <p aria-live="polite"><b>{{ band.title }}</b> · {{ band.note }}</p>
    </template>
    <template v-else-if="stop === '06'">
      <svg viewBox="0 0 480 188" role="img" aria-label="茶坡径流实验示意">
        <defs>
          <g id="atlas-tea-hedge"><path d="M-14 1q-4-6 1-9q1-5 8-4q6-6 9-1q9-3 10 3q6 2 4 8q-8 3-14 0z" fill="#718268" stroke="#445c47" stroke-width="1.3"/><path d="M-5-7l4 3 5-5m0 8-2-3m6-1 3-2" fill="none" stroke="#ced3a4" stroke-width="1"/></g>
        </defs>
        <path d="M0 48Q44 39 90 56T170 60Q197 45 239 54T320 42Q375 22 444 43L480 46V117H0Z" fill="#d2d6bf"/>
        <path d="M0 65L69 61 128 80 175 73 237 90 292 77 344 80 404 62 480 67V140H0Z" fill="#b6c0a4"/>
        <path d="M0 37Q50 21 78 44T144 92Q170 112 199 123T247 138Q270 150 298 153T347 153Q397 141 480 93V188H0Z" fill="#90785a"/>
        <path d="M0 37Q50 21 78 44T144 92Q170 112 199 123T247 138Q270 150 298 153T347 153Q397 141 480 93" fill="none" stroke="#527154" stroke-width="6"/>
        <g fill="none" stroke="#c6ab80" stroke-width="2"><path d="M0 66Q49 51 93 84T194 144T278 172"/><path d="M0 99Q50 77 96 110T193 168"/><path d="M0 132Q41 110 88 138T163 184"/></g>
        <g><use href="#atlas-tea-hedge" transform="translate(28 32) rotate(3)"/><use href="#atlas-tea-hedge" transform="translate(59 35) rotate(13)"/><use href="#atlas-tea-hedge" transform="translate(110 68) rotate(27)"/><use href="#atlas-tea-hedge" transform="translate(145 92) rotate(24)"/><use href="#atlas-tea-hedge" transform="translate(175 111) rotate(18)"/></g>
        <g stroke="#75836d" stroke-width="1" fill="none"><path d="M125 51l8-20h22"/><path d="M324 140l13-25h24"/></g>
        <g font-size="11" fill="#344d41"><text x="158" y="34">坡面茶垄</text><text x="363" y="118">坡脚</text></g>
        <g v-if="rain" :key="rain" fill="#337887">
          <circle v-for="delay in [0, .17, .35]" :key="delay" :cx="0" :cy="0" r="4" opacity=".9"><animateMotion :path="drop.path" :begin="delay+'s'" dur="1.3s" repeatCount="2" fill="freeze"/></circle>
          <ellipse cx="332" cy="152" rx="25" ry="2.8"/>
        </g>
        <circle :cx="drop.x" :cy="drop.y" r="5" fill="#bb5235" stroke="#fff9e1" stroke-width="2"/>
        <text x="381" y="24" fill="#415449" font-size="12">地表径流示意</text>
      </svg>
      <div class="tool-switch"><button type="button" @click="rainAt(0)">在坡肩落雨</button><button type="button" @click="rainAt(1)">在坡脚落雨</button></div>
      <p aria-live="polite">{{ rain ? (position ? '坡脚易汇水。要判断茶根是否积水，还需测土壤排水。' : '地表水沿坡降向低处。请比较同场降雨后的坡脚。') : '在剖面上选一个位置落雨，追踪水滴去向。' }}</p>
    </template>
    <template v-else-if="stop === '09'">
      <svg viewBox="0 0 480 188" role="img" :aria-label="'竹林土层剖面，已揭开 ' + position + '%'">
        <path fill="#b79a75" d="M0 85Q105 75 214 86T480 79V188H0Z"/>
        <g fill="none" stroke="#587047" stroke-width="6"><path d="M55 82L51 8M95 81L107 16M150 81L147 3M195 84L205 17"/><path stroke-width="2" d="M54 38 31 24M100 44 125 34M149 26 167 11M200 53 226 36"/></g>
        <path d="M354 85q5-15 11-21l5 20" fill="#927348"/>
        <g fill="none" stroke="#715332"><path stroke-width="6" d="M0 118Q57 117 102 115T195 122Q244 136 290 118T366 110"/><path stroke-width="3" d="M55 118Q42 102 55 82M101 115Q100 98 95 82M150 117Q143 97 150 82M190 122Q187 101 195 82M357 110Q376 104 365 82"/></g>
        <rect :x="4.8*position" y="88" :width="480-4.8*position" height="100" fill="#a38b68"/>
        <path d="M208 16V183" fill="none" stroke="#ad4c37" stroke-dasharray="3 4"/>
        <text x="221" y="29" fill="#7f4534" font-size="12">可见林缘</text>
      </svg>
      <label for="atlas-soil" class="range-caption"><span>揭开表土</span><strong>{{ position }}%</strong></label>
      <input id="atlas-soil" type="range" min="0" max="100" step="1" :value="position" @input="adjust(Number(($event.target as HTMLInputElement).value))"/>
      <p aria-live="polite">{{ position > 76 ? '地下竹鞭与界外的新笋相连。判断林界是否逐年移动，还要比较多期边界记录。' : '拖动剖面，沿竹鞭找出界外新笋与竹林的联系。' }}</p>
    </template>
    <template v-else>
      <svg viewBox="0 0 480 195" role="img" aria-label="银杏主干与基部萌枝示意">
        <path d="M0 164Q100 151 208 164T480 160V195H0Z" fill="#9e987c"/>
        <path d="M185 167Q212 124 212 65L200 19 219 50 228 11 234 62Q228 103 240 158L262 169 228 166 202 172Z" fill="#6d5d48"/>
        <g fill="none" stroke="#775f45" stroke-linecap="round"><path stroke-width="6" d="M233 151Q264 148 275 119L295 88M267 133 263 108"/><path stroke-width="4" d="M220 74 179 49M226 65 268 36"/></g>
        <g fill="#9ea65c"><path d="M170 42q4-21 25-18l-9 22zM255 32q12-20 32-14l-16 19zM287 86q6-14 20-13l-6 13zM256 104q-8-10-2-16l9 13z"/></g>
        <circle :cx="[222,220,243][position]" :cy="[38,92,153][position]" r="25" stroke="#ad5239" fill="none" stroke-width="2.5"/>
        <text x="17" y="25" fill="#415449" font-size="12">银杏萌枝结构示意</text>
      </svg>
      <div class="tool-switch"><button v-for="(layer,i) in layers" :key="layer" type="button" :aria-pressed="position===i" @click="adjust(i)">{{ layer }}</button></div>
      <p aria-live="polite">{{ ['观察冠层后，向下追踪新枝的着生点。','沿主干观察分叉。判断新枝的来源，还需要看到枝条与树基连接处。','示意中的新枝与母树相连，是基部萌枝。调查种群更新还需寻找能独立生长的幼苗。'][position] }}</p>
    </template>
  </div>
</template>
