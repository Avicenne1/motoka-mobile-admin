export const palettes = [
  ['Motoka','#3B82F6'],['Lac Kivu','#0369A1'],['Virunga','#047857'],['Turquoise','#0E7490'],
  ['Prune','#7E22CE'],['Indigo','#4338CA'],['Argile','#B45309'],['Grenat','#BE123C'],
] as const;

export function luminance(hex:string) {
  const [r,g,b]=[1,3,5].map(i=>{
    const c=parseInt(hex.slice(i,i+2),16)/255;
    return c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4);
  });
  return 0.2126*r+0.7152*g+0.0722*b;
}

// Preserve hue while bringing bright fills and dark accents into a usable range.
function adjust(hex:string,min:number,max:number) {
  const value=luminance(hex);
  if(value>=min && value<=max) return hex;
  const end=value>max?0:255;
  const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  let lo=0,hi=1,result=hex;
  for(let i=0;i<12;i++){
    const p=(lo+hi)/2;
    result='#'+channels.map(c=>Math.round(c+(end-c)*p).toString(16).padStart(2,'0')).join('');
    const level=luminance(result);
    if(level>=min && level<=max) break;
    if(end===0?level>max:level<min) lo=p;
    else hi=p;
  }
  return result;
}

export function accent(hex:string,dark:boolean) {
  if(!/^#[0-9a-f]{6}$/i.test(hex)) hex='#3B82F6';
  return {primary:dark?adjust(hex,0.17,0.182):adjust(hex,0.065,0.175),
    primaryDark:adjust(hex,0.05,0.12)};
}
