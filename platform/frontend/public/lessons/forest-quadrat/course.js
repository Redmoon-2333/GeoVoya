// 等待平台确定当前学生，再读写调查记录。独立打开本课也使用同一套登录边界。
const student = await window.geovoyaAccountReady
document.addEventListener('keydown',event=>{
  if (event.key==='Escape' && parent!==window && !document.fullscreenElement && !document.querySelector('dialog[open]')) {
    parent.postMessage({type:'geovoya:survey-exit'},location.origin)
  }
})
try {
  if (!student) throw new Error('未能取得当前账号')
  await import('./app.js')
  if (parent !== window) parent.postMessage({type:'geovoya:survey-ready'},location.origin)
} catch (error) {
  console.error(error)
  const message = document.createElement('p')
  message.textContent = student ? '调查材料未能打开，请重新加载。' : '请重新登录研学平台后进入样方调查。'
  const retry = document.createElement('button')
  retry.textContent = '重新加载'
  retry.onclick = () => location.reload()
  document.querySelector('#content').replaceChildren(message, retry)
  if (parent !== window) parent.postMessage({type:'geovoya:survey-unavailable'},location.origin)
}
