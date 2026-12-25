<script setup lang="ts">
import { ref } from 'vue'
const emit = defineEmits<{ start: [] }>()
defineProps<{ returning: boolean }>()
const layers = [
  { name: '乔木层', size: '20 × 20 m', note: '把标准样地分成 16 个边长 5 m 的方格。按格给胸径达到 5 cm 的乔木编号，记录树种、尺寸与长势。' },
  { name: '灌木层', size: '2 × 2 m', note: '在标准样地内均匀布设 8 个灌木小样方，记录种类、高度、株数和盖度。' },
  { name: '草本层', size: '1 × 1 m', note: '在样地内均匀布设 8 个草本小样方。逐种记录高度和盖度，遇到难以分清个体的丛生植物，先和同伴约定计数方法。' },
]
const selected = ref(0)
</script>
<template>
  <section class="quad-briefing" aria-label="样方操作前讲解">
    <div>
      <h3>先认识这一方林地</h3>
      <p>用样绳在林中围出一块面积已知的地面，这就是样方。在有代表性的地段按统一规则登记植物，再比较不同样方的组成和密度，就是样方法。</p>
      <div class="briefing-layers" role="group" aria-label="查看不同植被层的取样尺度">
        <button v-for="(layer,i) in layers" :key="layer.name" :aria-pressed="selected===i" @click="selected=i">{{layer.name}}</button>
      </div>
      <div class="briefing-scale" aria-live="polite">
        <figure class="briefing-grid"><div aria-hidden="true"><i :style="{width:['100%','10%','5%'][selected]}"/></div><figcaption>20 m 标准样地</figcaption></figure>
        <div><strong>{{layers[selected]!.size}}</strong><p>{{layers[selected]!.note}}</p></div>
      </div>
      <p class="briefing-source">取样尺度见地理组《样方调查》。三里亭的实测表只记录了乔木层。</p>
    </div>
    <div>
      <h3>进林后，量什么？</h3>
      <dl class="measure-primer">
        <dt>树高</dt><dd>站在能看清树梢和树基的位置，用激光测高仪依次瞄准两点，读垂直高差。换站复测可检查遮挡。</dd>
        <dt>胸径</dt><dd>在树干上坡侧从地面量高 1.3 m，用胸径尺环干读数。用普通皮尺时，胸围除以 π 得到胸径。</dd>
        <dt>冠幅</dt><dd>两人仰视确定树冠东、西两端在地面的投影，量水平间距，再沿南北方向量一次，两向分别登记。</dd>
        <dt>郁闭度</dt><dd>在样地内多个站位仰视，看树冠遮住多少天空。在逐株测量环节可切换三个仰视点，比较林隙，再提交一次全样地估值。</dd>
      </dl>
      <button class="briefing-start" @click="emit('start')">{{returning?'返回我的调查':'进入林地，开始划方'}} →</button>
    </div>
  </section>
</template>
