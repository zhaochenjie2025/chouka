function svg(body){
  return '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">'+body+'</svg>';
}
export const icons={
  star:svg('<path d="m12 2.8 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9z"/>'),
  ball:svg('<circle cx="12" cy="12" r="9.3"/><path d="m12 7.5 4.3 3.2-1.6 4.9H9.3l-1.6-4.9L12 7.5Zm0 0V2.7m4.3 8 4.6-1.6m-6.2 6.5 3.1 3.9m-8.5-3.9-3.1 3.9m1.5-8.8L3.1 9.1"/>'),
  lock:svg('<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v2"/>'),
  clock:svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  layers:svg('<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>'),
  cards:svg('<rect x="6" y="4" width="12" height="16" rx="2"/><path d="M3 17V8m18 8V7m-11 3h4m-4 4h4"/>'),
  formation:svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v3m0 10v3M3 12h5m8 0h5"/><circle cx="12" cy="12" r="3"/>'),
  trend:svg('<path d="m3 16 6-6 4 4 7-8m-6 0h6v6"/>'),
  arrow:svg('<path d="M4 12h15m-6-6 6 6-6 6"/>'),
  sparkle:svg('<path d="M10 2c0 5-3 8-8 8 5 0 8 3 8 8 0-5 3-8 8-8-5 0-8-3-8-8Zm8 12c0 3-1 4-4 4 3 0 4 1 4 4 0-3 1-4 4-4-3 0-4-1-4-4Z"/>'),
  close:svg('<path d="m6 6 12 12M6 18 18 6"/>')
};

export function radar(dimensions){
  function point(index,fraction){
    const angle = (index*60-90)*Math.PI/180;
    return [135+67*fraction*Math.cos(angle),108+67*fraction*Math.sin(angle)];
  }
  const ring = (values,className)=>'<polygon class="'+className+'" points="'+values.map((value,index)=>point(index,value).join(',')).join(' ')+'"/>';
  const rings = [.25,.5,.75,1].map(fraction=>ring(dimensions.map(()=>fraction),'radar-grid')).join('');
  const axes = dimensions.map(({label,score},index)=>{
    const [endX,endY]=point(index,1);
    const [textX,textY]=point(index,1.46);
    return '<path class="radar-grid" d="M135 108 L'+endX+' '+endY+'"/><text x="'+textX+'" y="'+textY+'">'+label+' '+(score===null?'—':score)+'</text>';
  }).join('');
  const plot=dimensions.every(({score})=>score!==null)?ring(dimensions.map(({score})=>score/100),'radar-value'):
    dimensions.map(({score},index)=>{
      if (score===null) return '';
      const [x,y]=point(index,score/100);
      return '<circle class="radar-point" cx="'+x+'" cy="'+y+'" r="3"/>';
    }).join('');
  const description = dimensions.map(({label,score})=>label+' '+(score??'暂无数据')).join('，');
  return '<svg class="radar" viewBox="0 0 270 218" role="img" aria-label="六维游戏评分，'+description+'">'+rings+axes+plot+'</svg>';
}
