export function validateHotspots(config){
  const text=(v,max)=>typeof v==='string'&&v.trim()&&v.length<=max;
  if(!config||!text(config.alt,1000)||!text(config.question,400)||!text(config.title,120)||
    typeof config.src!=='string'||config.src.length>2000000||!/^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/i.test(config.src))
    throw Error('Supply a local embedded image, title, alternative text and question.');
  if(!Array.isArray(config.regions)||config.regions.length<1||config.regions.length>16)throw Error('Supply 1–16 regions.');
  const names=new Set();
  const regions=config.regions.map(r=>{
    if(!r||!text(r.label,120)||names.has(r.label)||typeof r.correct!=='boolean'||
      !['x','y','width','height'].every(k=>typeof r[k]==='number'&&Number.isFinite(r[k]))||
      r.x<0||r.y<0||r.width<=0||r.height<=0||r.x+r.width>100||r.y+r.height>100)throw Error('Invalid region.');
    names.add(r.label);
    return {label:r.label,correct:r.correct,x:r.x,y:r.y,width:r.width,height:r.height};
  });
  if(!regions.some(r=>r.correct))throw Error('Mark at least one correct region.');
  const maxMisses=config.maxMisses??3;
  if(!Number.isInteger(maxMisses)||maxMisses<1||maxMisses>10)throw Error('Use 1–10 misses per attempt.');
  return {title:config.title,question:config.question,alt:config.alt,src:config.src,regions,maxMisses};
}
