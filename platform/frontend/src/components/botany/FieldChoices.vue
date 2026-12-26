<script setup lang="ts">
import { computed } from 'vue'
import { Check, ChevronDown } from 'lucide-vue-next'
import { evidenceOptions, requiredEvidence, type Option, type Response, type Step } from '../../course/botany/model'
import { plants } from '../../course/botany/plants'
const props = defineProps<{ step:Step; locked:boolean; response:Response; review:string[] }>()
const emit = defineEmits<{ change:[] }>()
const need = computed(() => props.response.choice.includes('unknown'))
const lines = computed(() => evidenceOptions(props.step,props.response))
const fields = computed(() => [
  {key:'choice' as const,items:props.step.options!,count:props.step.correct?.length || 1,
    label:props.step.type==='identify' ? '我的判断' : props.step.correct?.length===1 ? '单选' : '多选'},
  ...((props.step.type==='identify' && (!props.step.need || props.response.choice.length)) ? [
    {key:'evidence' as const,items:lines.value,count:requiredEvidence(props.step,props.response).length,
      label:need.value?'优先补充的材料':'支持判断的依据'},
  ] : []),
])
function choose(key:'choice'|'evidence',option:Option,count:number) {
  if (props.locked) return
  const answer = props.response
  const list = answer[key]
  const wasUncertain = need.value
  if (count===1) answer[key]=[option.id]
  else if (list.includes(option.id)) answer[key] = list.filter(x => x!==option.id)
  else if (list.length < count) answer[key]=[...list,option.id]
  else return
  if (wasUncertain!==need.value) answer.evidence=[]
  emit('change')
}
function place(id:string,value:string) {
  if (props.locked) return
  props.response.pairs = {...props.response.pairs,[id]:value}
  emit('change')
}
</script>
<template>
  <div class="record-options">
    <div v-if="step.type==='matrix'" class="leaf-matrix">
      <div class="matrix-heading"><span>样本</span><span>整体质地</span><span>表面特征</span></div>
      <div v-for="sample in ['A','B','C']" :key="sample">
        <strong>{{sample}}</strong>
        <div v-for="column of [1,2]" :key="column" :class="{revisit:review.includes(sample+column)}">
          <label v-for="item in step.targets?.slice((column-1)*2,column*2)" :key="item.id">
            <input type="radio" :name="sample+column" :value="item.id" :disabled="locked"
              :aria-label="sample+' '+item.text" :checked="response.pairs[sample+column]===item.id"
              @change="place(sample+column,item.id)">{{item.text}}
          </label>
        </div>
      </div>
    </div>
    <template v-else>
      <details v-if="step.candidates" class="reference-notes" open>
        <summary>对照候选资料 <ChevronDown :size="17"/></summary>
        <dl>
          <template v-for="id of step.candidates" :key="id">
            <dt>{{plants[id]!.name}}</dt><dd>{{plants[id]!.traits}}</dd>
          </template>
        </dl>
      </details>
      <fieldset v-for="field in fields" :key="field.key" :class="field.key">
        <legend><span class="answer-label">{{field.label}}</span>
          <span v-if="field.count>1">选 {{field.count}} 项</span>
          <span class="answer-count" aria-live="polite">已选 {{response[field.key].length}} / {{field.count}}</span>
        </legend>
        <div class="option-grid" :class="{short:field.items.every(o=>o.text.length<=9),named:field.items.some(o=>/^(记录|样本)\s*[A-D甲乙丙丁]/.test(o.text))}">
          <button v-for="(option,i) of field.items" :key="option.id" type="button" class="decision"
            :aria-label="option.text" :data-choice="option.id" :aria-pressed="response[field.key].includes(option.id)"
            :disabled="locked || (field.count>1 && response[field.key].length>=field.count && !response[field.key].includes(option.id))"
            @click="choose(field.key,option,field.count)">
            <span class="choice-letter" aria-hidden="true">{{String.fromCharCode(65+i)}}</span>
            <span>{{option.text}}</span>
            <span class="choice-symbol" :class="{round:field.count===1}" aria-hidden="true">
              <Check v-if="response[field.key].includes(option.id)" :size="16" :stroke-width="3"/>
            </span>
          </button>
        </div>
        <small v-if="!locked && step.type==='identify' && field.count>1 && response[field.key].length===field.count">点已选项可取消。</small>
      </fieldset>
      <p v-if="step.need && !response.choice.length">选好判断后，再选两条依据或要补查的材料。</p>
    </template>
  </div>
</template>
<style scoped>
.record-options{container-type:inline-size;min-width:0}
.record-options fieldset{margin:0;padding:0;border:none;min-width:0}
.record-options fieldset+fieldset{margin-top:14px}
.record-options legend{width:100%;padding:0;margin:0 0 10px;font-size:14px;color:var(--bot-muted);line-height:25px}
.answer-label{font-weight:600;color:var(--bot-gold);margin-right:10px}
.answer-count{float:right;font-size:13px;font-variant-numeric:tabular-nums}
.option-grid{display:grid;gap:9px;grid-template-columns:minmax(0,1fr)}
.decision{
  display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:13px;
  border:1px solid #aacdb765;border-radius:8px;padding:10px 15px;
  color:var(--bot-text);text-align:left;background:#2d5043aa;min-height:54px;cursor:pointer;
  font:500 16px/1.55 "Microsoft YaHei","PingFang SC",sans-serif;
  transition:background .15s,border-color .15s;
}
/* 对照资料已用字母编号，避免在「记录 A 与 D」前再标一组 A、B、C、D。 */
.named .decision {grid-template-columns:minmax(0,1fr) auto}
.named .choice-letter {display:none}
.decision:hover:enabled{border-color:var(--bot-gold);background:#415f4fe8}
.decision:disabled{opacity:1;cursor:default;color:#acc4b5;border-color:#aecdb528;background:#102b225e}
.choice-letter{display:grid;place-items:center;width:27px;height:27px;border-radius:5px;background:#a6c8a822;color:var(--bot-mint);font:600 16px Georgia,serif}
.choice-symbol{display:grid;place-items:center;height:20px;width:20px;border:1.5px solid #c7d9c4;border-radius:5px}
.choice-symbol.round{border-radius:50%}
.decision[aria-pressed=true]{border-color:var(--bot-gold);color:#fff3cc;background:#dcbe702b;box-shadow:inset 3px 0 var(--bot-gold)}
.decision[aria-pressed=true] .choice-letter {color:var(--bot-gold);background:transparent}
.decision[aria-pressed=true] .choice-symbol{border-color:var(--bot-gold);background:var(--bot-gold);color:var(--bot-ink)}
.decision:enabled:active{background:#a38e4d55}
.reference-notes summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;color:var(--bot-gold);padding-block:10px}
.reference-notes[open] svg{transform:rotate(180deg)}
.record-options :is(small,p){display:block;margin:6px 0 0;font-size:13px;line-height:1.6;color:var(--muted)}
.reference-notes{margin-bottom:14px;padding:0 0 5px;border-bottom:1px solid var(--hairline)}

.reference-notes dl{display:grid;grid-template-columns:auto 1fr;gap:7px 15px;font-size:14px;margin:6px 0}
.reference-notes dt{color:var(--accent)}
.reference-notes dd{margin:0}
.leaf-matrix>div{display:grid;grid-template-columns:34px repeat(2,minmax(0,1fr));gap:5px;align-items:center;text-align:center;border-top:1px solid var(--hairline);font-size:14px;padding:7px 0}
.leaf-matrix .matrix-heading{color:var(--marker);border-top:0}
.leaf-matrix label{display:flex;align-items:center;gap:6px;flex:1;min-height:44px;cursor:pointer;padding:7px 8px;text-align:left;border-radius:6px;border:1px solid var(--line);background:#34504475;margin-block:4px}
.record-options .leaf-matrix label input[type=radio]{width:16px;max-width:16px;padding:0;min-height:16px;min-width:16px;height:16px;accent-color:var(--accent);margin:0;cursor:pointer}
.leaf-matrix label:has(:checked){background:#e4ba621e;color:#ffdfa3;border-color:var(--accent)}
.leaf-matrix label:hover{border-color:var(--accent)}
.leaf-matrix .revisit{outline:1px dashed var(--warning)}
@container(min-width:400px){.option-grid.short{grid-template-columns:1fr 1fr}}
@container(min-width:540px){.leaf-matrix>div>div{display:flex;gap:6px}}
@container(min-width:720px){.option-grid{grid-template-columns:1fr 1fr}}
@container(max-width:395px){.decision{font-size:14px;padding:9px;gap:9px;min-height:49px}.leaf-matrix>div{font-size:13px;grid-template-columns:29px repeat(2,minmax(0,1fr))}.leaf-matrix label{gap:4px;padding:5px 3px}.reference-notes dl{display:block}}

/* 多图核验时把树种特征留在左边，右边依次选树种和依据。 */
@container botany (min-width:960px) {
  .plant-question:not(.split) .record-options:has(.reference-notes){
    display:grid;grid-template-columns:minmax(0, .86fr) minmax(0, 1.14fr);column-gap:24px;align-items:start
  }
  .plant-question:not(.split) .reference-notes{grid-area:1 / 1 / 4 / 2;margin:0}
  .plant-question:not(.split) .record-options:has(.reference-notes) > :is(fieldset,p){grid-column:2}
}
</style>
