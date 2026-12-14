import * as T from 'three'

export function seeded(seed:number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function tile(texture: T.Texture) {
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.generateMipmaps = true
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

// A tileable, linear-space weather map. R/B hold different scales of organic
// detail. G/A store micro-slope so a few samples can break up specular highlights.
export function weatherMap() {
  const edge = 256, rng = seeded(14317)
  const result = new Uint8Array(edge * edge * 4)
  const cells = new Float32Array(edge*edge)
  for(let i=0;i<cells.length;i++) cells[i] = rng()
  const fractal = new Float32Array(edge*edge)
  const cell = (x:number,y:number) => cells[(y & 255)*edge + (x & 255)]!
  const noise = (x:number,y:number,n:number) => {
    const u = x*n/edge, v = y*n/edge, i = Math.floor(u), j = Math.floor(v)
    const a = (u-i)**2*(3-2*(u-i)), b = (v-j)**2*(3-2*(v-j))
    const k = (i+1)%n, l=(j+1)%n
    return (1-b)*((1-a)*cell(i,j)+a*cell(k,j)) + b*((1-a)*cell(i,l)+a*cell(k,l))
  }
  for(let y=0;y<edge;y++) for(let x=0;x<edge;x++) {
    const k=y*edge+x
    fractal[k] = .45*noise(x,y,8) + .23*noise(x,y,16) + .14*noise(x,y,32) +
      .09*noise(x,y,64) + .055*noise(x,y,128) + .035*cell(x,y)
    result[k*4+2] = 255*(.48*noise(x,y,4) + .32*noise(x,y,8)+.20*noise(x,y,16))
  }
  const at=(x:number,y:number) => fractal[(y & 255)*edge + (x & 255)]!
  for(let y=0;y<edge;y++) for(let x=0;x<edge;x++) {
    const k=(y*edge+x)*4
    result[k] = at(x,y)*255
    result[k+1] = 127+125*Math.tanh((at(x+1,y)-at(x-1,y))*13)
    result[k+3] = 127+125*Math.tanh((at(x,y+1)-at(x,y-1))*13)
  }
  const texture = new T.DataTexture(result, edge, edge)
  texture.name='Outdoor • weathering'
  return tile(texture)
}
