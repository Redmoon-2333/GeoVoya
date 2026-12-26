<script setup lang="ts">
import { Check, ChevronDown } from 'lucide-vue-next'
import type { Material } from '../../course/botany/model'
defineProps<{ data: Material; visited:string[]; assist:boolean }>()
const emit = defineEmits<{ visit:[key:string] }>()
</script>
<template>
  <section class="record-page" :class="{ assist }" aria-label="观察资料">
    <div class="record-title"><strong>{{data.title}}</strong><small v-if="data.simulated">教学模拟 · 非野外实测</small></div>
    <p v-if="data.note">{{data.note}}</p>
    <template v-if="data.kind==='fold'">
      <details v-for="(row,i) of data.rows" :key="row.label" :open="assist || visited.includes('card-'+i)"
        @toggle="($event.target as HTMLDetailsElement).open && emit('visit','card-'+i)">
        <summary>
          {{row.label}}
          <span v-if="visited.includes('card-'+i)"><Check :size="15"/>已读</span>
          <span v-else>展开</span>
          <ChevronDown :size="18"/>
        </summary>
        <p>{{row.detail}}</p>
      </details>
    </template>
    <template v-else-if="data.kind==='comparison'">
      <div class="compare-drawings">
        <div v-for="(row,i) of data.rows" :key="row.label">
          <strong>{{row.label}}</strong>
          <svg viewBox="0 0 200 99" role="img" :aria-label="row.detail+'形态示意'">
            <path d="M108 94L100 47 91 4" fill="none" stroke="#cfa777" stroke-width="3"/>
            <g v-for="(x,j) in [-1,1]" :key="j" :transform="'translate('+(i===1?101:j===0?96:105)+' '+(i===1?51:j===0?33:72)+') scale('+x+' 1) rotate(-15)'">
              <path d="M0 0H20" stroke="#cfa777" stroke-width="2"/>
              <path d="M17 0 Q40 -32 83 0Q40 32 17 0Z" fill="#416f4e" stroke="#b4d5a3"/>
              <g stroke="#dcecb4" stroke-width="1.5" fill="none">
                <path d="M18 0H81"/>
                <path v-if="i!==1" d="M24 0Q40 -19 72 -3M24 0Q40 19 72 3"/>
                <path v-else d="M29 0L42 -14M29 0L42 14M43 0L56 -14M43 0L56 14M57 0L67 -9M57 0L67 9"/>
              </g>
            </g>
          </svg>
          <span>{{row.detail}}</span>
          <b>{{row.result}}</b>
        </div>
      </div>
      <small>叶序和叶脉示意，依照模拟档案绘制。</small>
    </template>
    <dl v-else>
      <div v-for="row of data.rows" :key="row.label" :class="{ paired:row.result }">
        <dt>{{row.label}}</dt><dd>{{row.detail}}</dd><dd v-if="row.result">{{row.result}}</dd>
      </div>
    </dl>
  </section>
</template>
<style scoped>
.record-page{min-width:0;color:var(--ink);font-size:15px;line-height:1.7;padding:12px 16px;background:var(--field);border:1px solid var(--hairline);border-radius:6px}
.record-title{display:flex;align-items:baseline;justify-content:space-between;gap:6px 10px;flex-wrap:wrap}
.record-title strong{font:500 18px/1.5 var(--display)}
.record-page small,.record-page details span{font-size:13px;color:var(--marker)}
.record-page p{margin:.6em 0;color:var(--muted)}
.record-page details{margin-top:8px;border:1px solid var(--line);background:#33574961;border-radius:7px}
.record-page summary{display:flex;gap:8px;align-items:center;cursor:pointer;color:var(--bot-text);padding:11px 13px;min-height:48px}
.record-page summary span{margin-left:auto;display:inline-flex;align-items:center;gap:4px}
.record-page details[open] summary>svg{transform:rotate(180deg)}
.record-page details:hover{border-color:var(--bot-gold)}
.record-page details p{margin:0;padding:0 14px 13px}
.record-page details span:has(svg){color:var(--bot-mint)}
.record-page dl{margin:8px 0 0}
.record-page dl div{padding:10px 0;display:grid;grid-template-columns:minmax(28px,auto) 1fr;gap:6px 14px;border-top:1px solid var(--hairline);align-items:center}
.record-page dl .paired{grid-template-columns:26px 1fr 1fr}
.record-page dt{color:var(--marker);font-weight:600}
.record-page dd{margin:0}
.record-page.assist dl:not(:has(.paired)) div:nth-child(odd),.record-page.assist .compare-drawings b,.assist details[open]{background:var(--pale)}
.record-page.assist .paired dd:first-of-type{background:var(--pale);padding:4px;color:var(--ink)}
.record-page.assist .paired dd+dd{color:var(--marker)}
.record-page.assist .compare-drawings svg{outline:1px dashed var(--accent);outline-offset:2px}
.compare-drawings{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-block:10px}
.compare-drawings>div{display:grid;grid-template-rows:auto auto 1fr auto;text-align:center;padding:8px;border-inline-start:1px solid var(--line)}
.compare-drawings svg{display:block;width:100%;max-width:300px;margin:auto}
.compare-drawings b,.compare-drawings strong{color:var(--accent);font-weight:500}
@container(max-width:560px){
  .record-page{padding:10px;font-size:14px}
  .record-page dl .paired{grid-template-columns:20px 1fr;gap:0 8px}
  .record-page .paired dd+dd{grid-column:2;color:var(--muted)}
  .compare-drawings{grid-template-columns:1fr}
  .compare-drawings>div{grid-template-columns:18px 32% 1fr;grid-template-rows:auto auto;align-items:center;text-align:left;gap:2px 5px;border-inline:0;border-top:1px solid var(--line);padding:5px 0}
  .compare-drawings svg,.compare-drawings strong{grid-row:span 2}
}
</style>
