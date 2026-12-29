// Drop this module and an exported GLB into your own Three.js project.
// Your scene owns lighting, camera and the render loop. Delta time is seconds.
import {AnimationMixer, LoopOnce, LoopRepeat} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

export async function addRig(scene,url){
 const {scene:root,animations}=await new GLTFLoader().loadAsync(url)
 if(!animations.length)throw Error('The file has no animation')
 const mixer=new AnimationMixer(root)
 const byName=new Map(animations.map(a=>[a.name,a]))
 // Large root travel and corrective shapes can move far outside the rest box.
 root.traverse(o=>{if(o.isSkinnedMesh)o.frustumCulled=false})
 scene.add(root)
 let current=null
 function play(name=animations[0].name,{fade=.14,loop=false}={}){
    const clip=byName.get(name)
    if(!clip)throw Error('Available clips: '+[...byName.keys()].join(', '))
    const action=mixer.clipAction(clip)
    action.reset().setEffectiveTimeScale(1).setEffectiveWeight(1)
    action.setLoop(loop?LoopRepeat:LoopOnce,loop?Infinity:1)
    action.clampWhenFinished=!loop
    if(current&&current!==action){
      if(fade>0)action.crossFadeFrom(current,fade,false)
      else current.stop()
    }
    current=action.play()
    mixer.update(0)
    return action
 }
 function seek(seconds){
    if(!current)play()
    const clip=current.getClip()
    mixer.stopAllAction()
    play(clip.name,{fade:0})
    current.time=Math.max(0,Math.min(clip.duration,seconds))
    current.paused=true
    mixer.update(0)
 }
 function dispose(){
    mixer.stopAllAction()
    mixer.uncacheRoot(root)
    root.removeFromParent()
    const used=new Set()
    root.traverse(o=>{
      if(o.skeleton)used.add(o.skeleton)
      if(o.geometry)used.add(o.geometry)
      for(const m of [o.material].flat().filter(Boolean)){
        used.add(m)
        for(const t of Object.values(m))if(t?.isTexture)used.add(t)
      }
    })
    for(const item of used)item.dispose()
 }
 return {root,mixer,clips:[...byName.keys()],play,seek,update:seconds=>mixer.update(seconds),dispose}
}
