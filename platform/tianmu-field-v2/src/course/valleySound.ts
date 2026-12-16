import { riverX } from './valleyLayout'

// Procedural ambience stays local and starts only after entry or a sound toggle.
export function valleySound(){
  let ctx:AudioContext|undefined,master:GainNode|undefined,breeze:GainNode|undefined
  let noise:AudioBuffer|undefined,lastFoot=0,lastBird=0
  function start(){
    if(ctx)return
    ctx=new AudioContext()
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    const samples=noise.getChannelData(0)
    let previous=0
    for(let i=0;i<samples.length;i++){previous=.44*previous+.56*(Math.random()*2-1);samples[i]=previous}
    master=ctx.createGain();master.gain.value=.42;master.connect(ctx.destination)
    const loop=ctx.createBufferSource();loop.buffer=noise;loop.loop=true
    const tone=ctx.createBiquadFilter();tone.type='bandpass';tone.frequency.value=1700;tone.Q.value=.53
    breeze=ctx.createGain();breeze.gain.value=.04;loop.connect(tone).connect(breeze).connect(master);loop.start()
  }
  function enable(on:boolean){
    try{
      if(on){start();void ctx?.resume().catch(()=>{})}
      else if(ctx)void ctx.suspend().catch(()=>{})
    }catch{/* Audio devices are optional. */}
  }
  function update(x:number,z:number,moved:number){
    if(!ctx||!noise||!master||!breeze||ctx.state!=='running')return
    const t=ctx.currentTime,river=Math.max(0,1-Math.abs(x-riverX(z))/12)
    breeze.gain.setTargetAtTime(.027+river*.17,t,.35)
    if(moved>.028 && t-lastFoot>.39){
      lastFoot=t
      const source=ctx.createBufferSource();source.buffer=noise
      const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=river>.8?480:1100
      const gain=ctx.createGain();gain.gain.setValueAtTime(.13,t);gain.gain.exponentialRampToValueAtTime(.001,t+.125)
      source.connect(filter).connect(gain).connect(master);source.start(t);source.stop(t+.14)
      source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect()}
    }
    if(t-lastBird>13){lastBird=t;const osc=ctx.createOscillator(),gain=ctx.createGain()
      osc.frequency.setValueAtTime(1960,t);osc.frequency.exponentialRampToValueAtTime(2490,t+.11);osc.frequency.exponentialRampToValueAtTime(1870,t+.24)
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.024,t+.035);gain.gain.exponentialRampToValueAtTime(.0001,t+.25)
      osc.connect(gain).connect(master);osc.start();osc.stop(t+.26);osc.onended=()=>{osc.disconnect();gain.disconnect()}
    }
  }
  return {enable,update,dispose(){if(ctx)void ctx.close().catch(()=>{})}}
}
