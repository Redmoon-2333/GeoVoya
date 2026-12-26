<script setup lang="ts">
import { computed } from 'vue'
import { Check } from 'lucide-vue-next'
import { evidenceOptions, requiredEvidence, type Option, type Response, type Step } from '../../course/botany/model'
import { plants } from '../../course/botany/plants'
const props = defineProps<{ step:Step; locked:boolean; response:Response; review:string[] }>()
const emit = defineEmits<{ change:[] }>()
const need = computed(() => props.response.choice.includes('unknown'))
const lines = computed(() => evidenceOptions(props.step,props.response))
const fields = computed(() => [
  {key:'choice' as const,items:props.step.options!,count:props.step.correct?.length || 1,
    label:props.step.type==='identify' ? '我的判断' : '选择记录'},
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
        <summary>对照候选资料</summary>
        <dl>
          <template v-for="id of step.candidates" :key="id">
            <dt>{{plants[id]!.name}}</dt><dd>{{plants[id]!.traits}}</dd>
          </template>
        </dl>
      </details>
      <fieldset v-for="field in fields" :key="field.key" :class="field.key">
        <legend>{{field.label}} · {{field.count===1?'单选':'选 '+field.count+' 项'}}
          <span v-if="field.count>1" aria-live="polite">{{response[field.key].length}} / {{field.count}}</span>
        </legend>
        <div class="option-grid" :class="{short:field.items.every(o=>o.text.length<=9)}">
          <button v-for="option of field.items" :key="option.id" type="button" class="decision"
            :data-choice="option.id" :aria-pressed="response[field.key].includes(option.id)"
            :disabled="locked || (field.count>1 && response[field.key].length>=field.count && !response[field.key].includes(option.id))"
            @click="choose(field.key,option,field.count)">
            <span class="choice-symbol" :class="{round:field.count===1}"><Check v-if="response[field.key].includes(option.id)" :size="15"/></span>
            <span>{{option.text}}</span>
          </button>
        </div>
        <small v-if="!locked && field.count>1 && response[field.key].length===field.count">已选满。要换一项，先点已选的记录取消。</small>
      </fieldset>
      <p v-if="step.need && !response.choice.length">选好判断后，再选两条依据或要补查的材料。</p>
    </template>
  </div>
</template>
<style scoped>
.record-options{container-type:inline-size;min-width:0}
.record-options fieldset{margin:0;padding:0;border:none;min-width:0}
.record-options fieldset+fieldset{margin-top:14px}
.record-options legend,.reference-notes summary{color:var(--marker);font-size:14px;padding:0;margin:0 0 7px}
.record-options legend span{font-size:12px;color:var(--muted);margin-left:8px}
.option-grid{display:grid;gap:7px;grid-template-columns:1fr}
.decision{display:flex;align-items:center;gap:10px;border:1px solid var(--line);border-radius:5px;padding:10px 14px;color:var(--ink);text-align:left;line-height:1.55;background:var(--field);min-height:47px;cursor:pointer;font:inherit}
.decision:hover:not(:disabled){border-color:var(--accent);background:var(--paper)}
.decision:disabled{opacity:1;cursor:default;color:var(--muted);border-color:var(--hairline)}
.decision[aria-pressed=true]{border-color:var(--accent);color:var(--ink);box-shadow:inset 0 0 0 1px var(--accent);background:var(--pale)}
.choice-symbol{display:inline-grid;place-items:center;flex:none;height:19px;width:19px;border:1px solid var(--muted);border-radius:4px}
.choice-symbol.round{border-radius:50%}
.decision[aria-pressed=true] .choice-symbol{border-color:var(--accent);background:var(--accent);color:var(--on-accent)}
.record-options :is(small,p){display:block;margin:6px 0 0;font-size:13px;line-height:1.6;color:var(--muted)}
.reference-notes{margin-bottom:14px;padding:0 0 5px;border-bottom:1px solid var(--hairline)}
.reference-notes summary{cursor:pointer}
.reference-notes dl{display:grid;grid-template-columns:auto 1fr;gap:7px 15px;font-size:14px;margin:6px 0}
.reference-notes dt{color:var(--accent)}
.reference-notes dd{margin:0}
.leaf-matrix>div{display:grid;grid-template-columns:34px repeat(2,minmax(0,1fr));gap:5px;align-items:center;text-align:center;border-top:1px solid var(--hairline);font-size:14px;padding:7px 0}
.leaf-matrix .matrix-heading{color:var(--marker);border-top:0}
.leaf-matrix label{display:flex;align-items:center;gap:6px;flex:1;min-height:41px;cursor:pointer;padding:5px;text-align:left;border-radius:4px;border:1px solid transparent}
.record-options .leaf-matrix label input[type=radio]{width:16px;max-width:16px;padding:0;min-height:16px;min-width:16px;height:16px;accent-color:var(--accent);margin:0}
.leaf-matrix label:has(:checked){background:var(--pale);border-color:var(--accent)}
.leaf-matrix .revisit{outline:1px dashed var(--warning)}
@container(min-width:355px){.option-grid.short{grid-template-columns:1fr 1fr}}
@container(min-width:600px){.option-grid{grid-template-columns:1fr 1fr}.leaf-matrix>div>div{display:flex;gap:6px}}
@container(max-width:395px){.decision{font-size:14px;padding:10px}.leaf-matrix>div{font-size:13px;grid-template-columns:29px repeat(2,minmax(0,1fr))}.leaf-matrix label{gap:4px;padding:5px 3px}.reference-notes dl{display:block}}
</style>
