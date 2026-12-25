<script setup lang="ts">
import { useId } from 'vue'

defineProps<{index:number; plant?:boolean}>()
// 同一份图版会出现在桌面和背包里，每份都用自己的颜料和叶形。
const id = useId()
const paint = (name:string) => 'url(#' + id + name + ')'
const leaf = '#' + id + 'leaf'
const sprig = '#' + id + 'sprig'
</script>
<template>
  <svg viewBox="0 0 220 166" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <linearGradient :id="id+'green'" x2=".75" y2="1">
        <stop stop-color="#a1b663"/><stop offset=".5" stop-color="#567a3b"/><stop offset="1" stop-color="#204e34"/>
      </linearGradient>
      <linearGradient :id="id+'shoot'" x2=".8" y2=".2">
        <stop stop-color="#77512c"/><stop offset=".4" stop-color="#e4ba6a"/><stop offset=".68" stop-color="#f3d894"/><stop offset="1" stop-color="#af7737"/>
      </linearGradient>
      <radialGradient :id="id+'flesh'" cx=".38" cy=".26" r=".78">
        <stop stop-color="#ffb16c"/><stop offset=".36" stop-color="#ce4935"/><stop offset="1" stop-color="#802421"/>
      </radialGradient>
      <radialGradient :id="id+'nut'" cx=".32" cy=".28" r=".75">
        <stop stop-color="#f2c588"/><stop offset=".53" stop-color="#be7c40"/><stop offset="1" stop-color="#754827"/>
      </radialGradient>
      <radialGradient :id="id+'seed'" cx=".34" cy=".28" r=".75">
        <stop stop-color="#fffce9"/><stop offset=".68" stop-color="#f5deac"/><stop offset="1" stop-color="#bd8d50"/>
      </radialGradient>
      <g :id="id+'leaf'" stroke="#375e36" stroke-width="1.1">
        <path d="M0 0C-31 -25 -16 -57 1 -85C15 -57 31 -21 0 0Z" :fill="paint('green')"/>
        <path d="M0 0Q-4 -35 1 -81" stroke="#ced981" stroke-width="1.4"/>
        <path v-for="n in 5" :key="n" :d="'M-1 '+(-n*11+1)+'q-8 -6 -12 -14m12 14q9 -4 14 -14'" stroke="#d9dc8b" opacity=".56"/>
      </g>
      <g :id="id+'sprig'">
        <use :href="leaf" transform="rotate(-58) scale(.87 .91)"/>
        <use :href="leaf" transform="rotate(54) scale(.92 .83)"/>
        <use :href="leaf" transform="translate(0 -6) rotate(-9) scale(.8 1.03)"/>
      </g>
    </defs>
    <ellipse cx="110" cy="148" rx="70" ry="6" fill="#796034" opacity=".095"/>
    <!-- 茶枝与炒制后的条索 -->
    <g v-if="index===0">
      <g v-if="plant">
        <path d="M78 149Q119 103 127 28" stroke="#695431" stroke-width="5"/>
        <path d="M79 148Q117 104 126 28" stroke="#afb452" stroke-width="2"/>
        <use :href="leaf" transform="translate(100 119) rotate(-75) scale(1.08 .98)"/>
        <use :href="leaf" transform="translate(103 111) rotate(79) scale(1.15 1.12)"/>
        <use :href="leaf" transform="translate(115 80) rotate(-47) scale(1.12 1.05)"/>
        <use :href="leaf" transform="translate(120 66) rotate(48) scale(.88 .89)"/>
        <path d="M123 59Q98 29 111 9Q131 30 123 59ZM124 51Q122 24 144 8Q146 28 124 51Z" fill="#adbc57" stroke="#6b873d" stroke-width="1.4"/>
        <path d="M124 51L139 19M121 49L113 19" stroke="#e2e7a3"/>
      </g>
      <g v-else>
        <use :href="sprig" transform="translate(95 102) rotate(-20) scale(.78)"/>
        <path v-for="n in 26" :key="n" :transform="'translate('+(92 + n*17%76)+' '+(84+n*13%44)+') rotate('+(n*97%150-70)+')'" d="M-4 18Q-10 13 1 1T4 -26Q11 -13 6 -3T-4 18Z" :fill="n%2 ? '#608250' : '#325e41'" stroke="#254832" stroke-width=".8"/>
      </g>
    </g>
    <!-- 笋箨叠在笋身外，笋干保留纵向纤维 -->
    <g v-if="index===1">
      <g v-if="plant" stroke="#644823">
        <path d="M43 148Q67 141 85 120T159 124Q174 130 199 128" stroke="#98814c" stroke-width="5"/>
        <path d="M120 129L174 14M144 81Q181 54 212 66M151 59L135 25" stroke="#698244" stroke-width="2"/>
        <path d="M143 83Q184 57 203 109Q174 76 143 83M161 42Q188 17 211 18Q180 27 161 42M143 45Q145 9 116 5Q141 29 143 45" fill="#678048" stroke="#4f763d"/>
        <g transform="rotate(10 97 92)" stroke-width="1.4">
          <path d="M57 136Q61 80 100 9Q116 45 133 136Q97 162 57 136" :fill="paint('shoot')"/>
          <path d="M72 89Q105 69 116 43L122 72Q93 95 72 89M66 102Q107 95 124 70L132 105Q98 132 66 102M57 136Q85 140 132 103L133 136Q96 163 57 136Z" :fill="paint('shoot')"/>
          <path d="M61 121L51 70Q92 107 114 114Q85 133 61 121M76 76L72 39Q98 72 116 77Q91 86 76 76M84 47L85 14L105 35L110 6L112 39L91 53Z" fill="#9f7138"/>
          <path v-for="i in 8" :key="i" :d="'M'+(69+7*i)+' 140l-1 -16'" stroke="#634126" opacity=".45"/>
        </g>
      </g>
      <g v-else v-for="n in [1,2,3,4]" :key="n" :transform="'translate('+(37*n+15)+' 83) rotate('+(35-n*14)+')'">
        <path d="M-18 55Q-17 3 -6 -37L-2 -52L0 -31L7 -58L12 -19L19 52Q2 69 -18 55Z" :fill="paint('shoot')" stroke="#8e5c30"/>
        <path v-for="j in 7" :key="j" :d="'M'+(-15+j*3.8)+' 51Q'+(-16+j*4)+' 0 '+(j-2)+' -32'" stroke="#945732" opacity=".48"/>
      </g>
    </g>
    <g v-if="index===2">
      <g v-if="plant">
        <path d="M47 134Q107 98 133 16M100 84L159 51" stroke="#604226" stroke-width="4"/>
        <use :href="leaf" transform="translate(81 105) rotate(-48) scale(1.2 .98)"/>
        <use :href="leaf" transform="translate(109 66) rotate(-54) scale(1.05 .96)"/>
        <use :href="leaf" transform="translate(112 57) rotate(-19) scale(.77 .64)"/>
        <use :href="leaf" transform="translate(123 49) rotate(61) scale(1 .9)"/>
        <circle cx="152" cy="91" r="34" :fill="paint('green')" stroke="#365633"/>
        <path d="M145 62Q133 97 160 123" stroke="#c2cd8c" stroke-width="2"/>
      </g>
      <g v-for="n in plant?[1]:[0,1]" :key="n" :transform="plant?'translate(108 117) scale(.84)':n?'translate(137 99) rotate(21) scale(1.1)':'translate(77 83) rotate(-23) scale(1.28)'">
        <path d="M0 -39C22 -33 38 -22 36 6C33 47 -31 50 -36 7Q-37 -28 0 -39Z" :fill="paint('nut')" stroke="#714224" stroke-width="1.5"/>
        <path d="M0 -37C-9 -17 3 2 0 34M-7 -31Q-30 0 -10 28M7 -32Q28 -8 13 29M18 -23Q38 -9 25 20M-23 -20Q-36 -11 -24 18" stroke="#673a21" stroke-width="2.6"/>
        <path v-for="j in 7" :key="j" :d="'M-26 '+(j*7-30)+'q5 -5 9 0m8 2q6 6 10 0m9 -2q6 -7 12 0'" stroke="#f1bc78" opacity=".57" stroke-width="1.7"/>
      </g>
    </g>
    <!-- 银杏叶脉呈扇状，种子外有肉质外种皮 -->
    <g v-if="index===3">
      <g v-if="plant">
        <path d="M48 141Q106 107 137 32M104 91L152 65M108 82L75 46" stroke="#7f653a" stroke-width="4"/>
        <g v-for="(pose, n) in ['translate(98 99) rotate(-52) scale(.92)','translate(137 81) rotate(44) scale(.87)','translate(116 85) rotate(3) scale(.96)']" :key="n" :transform="pose">
          <path d="M0 19L0 -13" stroke="#867532" stroke-width="2"/>
          <path d="M0 -10Q-42 -30 -52 -57Q-47 -69 -27 -70Q-17 -80 -5 -78L1 -57L7 -79Q23 -72 30 -76Q53 -65 54 -55Q33 -27 0 -10Z" :fill="n===2?'#e3bd4e':'#9ca746'" stroke="#81762e"/>
          <path v-for="j in 18" :key="j" :d="'M0 -10 Q'+(j-9)*4+' -38 '+(j-9)*5.2+' '+(-67+Math.abs(9-j))" stroke="#786528" opacity=".55" stroke-width=".85"/>
        </g>
      </g>
      <g v-for="n in 3" :key="n" :transform="'translate('+(20+n*45)+' '+(plant ? 121+(n%2)*7:83+(n%2)*22)+') rotate('+(n*65-130)+') scale('+(plant ? .78 : 1.25)+')'">
        <path d="M0 -34C11 -22 25 -13 23 11C20 39 -16 42 -22 12Q-27 -11 0 -34Z" :fill="plant && n!==2?'#e3a348':paint('seed')" stroke="#947136" stroke-width="1.6"/>
        <path d="M0 -29Q-10 -3 -6 26" stroke="#fff3c8" stroke-width="2.5"/>
        <path d="M1 -27Q13 -10 10 22" opacity=".65" stroke="#ac8045"/>
      </g>
    </g>
    <g v-if="index===4">
      <g v-if="plant">
        <path d="M163 145Q128 91 104 68L62 25M126 100Q126 43 186 13" stroke="#775334" stroke-width="4"/>
        <use :href="leaf" transform="translate(105 74) rotate(-66) scale(1.35 .96)"/>
        <use :href="leaf" transform="translate(115 81) rotate(-8) scale(1.23 .89)"/>
        <use :href="leaf" transform="translate(135 73) rotate(73) scale(1.29 .91)"/>
      </g>
      <g v-for="(pt,i) in [[60,116],[106,127],[134,100],[79,93],[151,126],[91,119],[118,96],[49,88],[76,63]]" :key="i"
        :transform="'translate('+pt[0]+' '+(pt[1]!-(plant?0:10))+') rotate('+(i*47%104-51)+')'">
        <path v-if="plant" d="M0 -15q8 -16 24 -18" stroke="#584831" stroke-width="1.6"/>
        <path d="M-10 -13C-3 -29 10 -24 14 -6C20 27 -11 31 -14 8Q-16 -3 -10 -13Z" :fill="paint('flesh')" stroke="#882928" stroke-width="1.5"/>
        <path d="M-6 -13L-9 -6" stroke="#ffc79a" stroke-width="3.5"/>
        <path d="M-4 19L0 16L3 19" stroke="#54271b" stroke-width="2"/>
      </g>
    </g>
    <g v-if="index===5">
      <g v-if="plant">
        <path d="M17 62Q44 37 93 53T201 23M78 52L68 84M156 46L142 83" stroke="#754723" stroke-width="4"/>
        <g transform="translate(80 49) rotate(75)">
          <path d="M0 0C-39 23 -43 -48 0 -76C41 -55 51 9 0 0Z" :fill="paint('green')" stroke="#426330"/>
          <path d="M0 0L0 -70M0 0L-23 -32M0 0L25 -35M0 -25L-21 -45M0 -25L23 -47" stroke="#c5cb80"/>
        </g>
        <use :href="leaf" transform="translate(163 43) rotate(138) scale(1.35 .84)"/>
      </g>
      <g :transform="plant?'translate(78 100) rotate(15)':'translate(80 91) rotate(-36) scale(1.2)'">
        <ellipse rx="40" ry="50" :fill="paint('nut')" stroke="#805329" stroke-width="2"/>
        <path v-for="n in 50" :key="n" :d="'M'+(n*17%64-32)+' '+(n*19%70-34)+'l-2 4'" stroke="#674021" opacity=".65"/>
        <ellipse cy="-47" rx="7" ry="3.5" fill="#533b24"/>
      </g>
      <g :transform="plant?'translate(143 110) rotate(16) scale(.82)':'translate(146 95) rotate(20)'">
        <ellipse rx="48" ry="53" fill="#976339" stroke="#774929" stroke-width="1.4"/>
        <ellipse rx="45" ry="50" fill="#91aa45" stroke="#d7cb7c" stroke-width="2"/>
        <path v-for="i in 32" :key="i" :transform="'rotate('+i*11.25+')'" d="M0 -9L-3 -39L2 -28Z" fill="#c9d77a"/>
        <ellipse v-for="i in 25" :key="i" :transform="'rotate('+i*14.4+')'" :cy="-20-(i%3)*3" rx="1.5" ry="3.5" fill="#282f1d"/>
        <ellipse rx="12" ry="17" fill="#f7ebbb"/>
      </g>
    </g>
  </svg>
</template>
