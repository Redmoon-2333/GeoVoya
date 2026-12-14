<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const emit=defineEmits<{move:[right:number,ahead:number]}>()
const offset=ref('none')
let owner:number|undefined
let pad:HTMLElement|undefined
function move(event:PointerEvent){
  if(!pad || owner!==event.pointerId)return
  const {x,y,width,height}=pad.getBoundingClientRect()
  const dx=event.clientX-x-width/2, dy=event.clientY-y-height/2
  const length=Math.hypot(dx,dy), limit=width*.33
  const travel=Math.min(length,limit)/Math.max(length,1)
  offset.value='translate('+dx*travel+'px,'+dy*travel+'px)'
  const speed=Math.min(1,Math.max(0,(length-5)/(limit-5)))/Math.max(length,1)
  emit('move',dx*speed,-dy*speed)
}
function start(event:PointerEvent){
  if(owner!==undefined || event.button!==0)return
  pad=event.currentTarget as HTMLElement
  owner=event.pointerId
  pad.setPointerCapture(owner)
  move(event)
}
function stop(){
  if(owner===undefined)return
  const id=owner
  owner=undefined
  if(pad?.hasPointerCapture(id))pad.releasePointerCapture(id)
  pad=undefined
  offset.value='none'
  emit('move',0,0)
}
function release(event:PointerEvent){if(event.pointerId===owner)stop()}
function visibility(){if(document.hidden)stop()}
onMounted(()=>{
  window.addEventListener('blur',stop)
  window.addEventListener('resize',stop)
  document.addEventListener('visibilitychange',visibility)
})
onBeforeUnmount(()=>{
  stop()
  window.removeEventListener('blur',stop)
  window.removeEventListener('resize',stop)
  document.removeEventListener('visibilitychange',visibility)
})
</script>

<template>
  <div class="valley-stick" role="group" aria-label="移动摇杆，拖动行走，松开停下"
    @pointerdown.prevent="start" @pointermove="move" @pointerup="release"
    @pointercancel="release" @lostpointercapture="release" @contextmenu.prevent>
    <i v-for="n in 4" :key="n" :style="{ transform:'rotate('+n*90+'deg)' }" />
    <span :style="{ transform:offset }" />
  </div>
</template>
