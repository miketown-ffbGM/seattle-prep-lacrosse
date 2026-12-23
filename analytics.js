// Analytics uses the same roster IDs, box-score entries and results as Records.
const analyticsColors={Attack:'#003595',Midfield:'#008477',Defense:'#bb550e',Goalie:'#8044ae',Other:'#697689'};
function analyticsData(){
 const careers=new Map(),seasons=[];
 for(const y of [...years].reverse()){
  const [roster,results]=db[y];
  const games=results.filter(g=>Number.isFinite(g.g)&&Number.isFinite(g.b));
  if(!games.length)continue;
  const n=games.length,points=games.filter(won).length+games.filter(g=>g.g===g.b).length/2;
  const gf=sum(games,'g')/n,ga=sum(games,'b')/n;
  seasons.push({y,n,points,gf,ga,diff:gf-ga,pct:100*points/n,record:rec(games),champ:championshipYears.includes(y)});
  roster.forEach(([num,name,position,grad,log,id],j)=>{
   const played=games.filter(g=>log[g.i]||g.z[j]);
   if(!played.length)return;
   const p=careers.get(id)||{gp:0,wins:0,ties:0};
   p.gp+=played.length;
   p.wins+=played.filter(won).length;
   p.ties+=played.filter(g=>g.g===g.b).length;
   const role=position==='G'?'Goalie':/^A/.test(position)?'Attack':/^(D|LSM)/.test(position)?'Defense':/^M/.test(position)?'Midfield':'Other';
   careers.set(id,Object.assign(p,{name,grad,y,j,role,position}));
  });
 }
 seasons.forEach((s,i)=>{
  if(i<4)return;
  const window5=seasons.slice(i-4,i+1);
  s.average=sum(window5,'pct')/5;
 });
 const players=[...careers.values()].filter(p=>p.gp>=20).sort((a,b)=>b.wins-a.wins||b.gp-a.gp||a.name.localeCompare(b.name));
 players.forEach(p=>p.pct=100*(p.wins+p.ties/2)/p.gp);
 return {players,seasons};
}
let chartData;
function chartLegend(items){
 return '<div class="chartLegend">'+items.map(([label,color])=>'<span><i style="background:'+color+'"></i>'+label+'</span>').join('')+'</div>';
}
function chartFrame(label,min,max,step,percent,ticks,draw){
 const y=v=>255-220*(v-min)/(max-min);
 let grid='';
 for(let i=min;i<=max;i+=step){
  grid+='<line x2="100%" y1="'+y(i)+'" y2="'+y(i)+'" stroke="'+(i===0?'#96a5bb':'#dce3ed')+'"/><text x="-8" y="'+(y(i)+4)+'" text-anchor="end">'+i+(percent?'%':'')+'</text>';
 }
 return '<div class="chartPlot"><svg height="290" width="100%" role="group" aria-label="'+label+'">'+grid+
 ticks.map(([x,t])=>'<text x="'+x+'%" y="280" text-anchor="middle">'+t+'</text>').join('')+draw(y)+'</svg></div>';
}
function chartTarget(kind,i,label,shape){
 const selected=i===(kind==='player'?0:chartData.seasons.length-1);
 return '<g class="'+(selected?'highlight':'')+'" data-chart="'+kind+'" data-index="'+i+'" onclick="chartSelect(this,true)" onmouseenter="chartSelect(this,false)"><title>'+label+'</title>'+shape+'</g>';
}
function chartDetail(kind,i){
 if(kind==='ranking'){
  const s=chartData.seasons[i];
  return jump(s.y,'schedule',s.y+' ›')+'<span>'+s.record+' · '+s.pct.toFixed(1)+'%'+(s.champ?' · State Champions':'')+'</span><strong>'+s.gf.toFixed(2)+' scored · '+s.ga.toFixed(2)+' allowed per game</strong>';
 }
 if(kind==='player'){
  const p=chartData.players[i];
  return jump(p.y,'player/'+p.j,p.name+' ›')+'<span>'+p.position+' · '+(p.grad?'Class of '+p.grad:p.y)+'</span><strong>'+p.gp+' GP · '+p.wins+' wins · '+p.pct.toFixed(1)+'%</strong>';
 }
 const s=chartData.seasons[i];
 return jump(s.y,'schedule',s.y+' ›')+'<span>'+s.record+' · '+s.pct.toFixed(1)+'%'+(s.champ?' · State Champions':'')+'</span><strong>'+
 (chartData.mode===0?(s.average==null?'':'5-season avg '+s.average.toFixed(1)+'%'):chartData.mode===1?s.gf.toFixed(1)+' for · '+s.ga.toFixed(1)+' against':(s.diff>0?'+':'')+s.diff.toFixed(2)+' goals/game')+'</strong>';
}
function chartSelect(node,lock=true){
 const {chart:kind,index}=node.dataset;
 const i=Number(index);
 if(!lock&&chartData[kind+'Locked'])return;
 chartData[kind+'Locked']=lock&&!(node.classList.contains('highlight')&&chartData[kind+'Locked']);
 q('#'+kind+'Plot .highlight')?.classList.remove('highlight');
 node.classList.add('highlight');
 if(kind==='player'||kind==='ranking'){
  const svg=node.ownerSVGElement;
  svg.querySelector('.picked')?.remove();
  const ring=node.querySelector('circle').cloneNode();
  if(kind==='ranking')ring.setAttribute('r',Number(ring.getAttribute('r'))+4);
  ring.setAttribute('class','picked');
  ring.setAttribute('style','pointer-events:none;fill:none;stroke:#142139;stroke-width:2');
  svg.append(ring);
 }
 q('#'+kind+'Detail').innerHTML=chartDetail(kind,i);
 q('#'+kind+'Pick').value=i;
}
function chartPick(kind,i){
 chartData[kind+'Locked']=false;
 chartSelect(q('#'+kind+'Plot [data-index="'+Number(i)+'"]'));
}
function chartPicker(kind,options){
 return '<select aria-label="Select a '+kind+'" id="'+kind+'Pick" onchange="chartPick(\''+kind+'\',this.value)">'+options+'</select>';
}
function playerChart(players){
 if(!players.length)return '<p>No players with 20 recorded games yet.</p>';
 const top=players[0],maxGP=Math.max(30,Math.ceil(Math.max(...players.map(p=>p.gp))/10)*10);
 const floor=Math.max(0,Math.floor(Math.min(...players.map(p=>p.pct))/10)*10);
 const x=v=>100*(v-20)/(maxGP-20);
 const ticks=Array.from({length:(maxGP-20)/10+1},(_,i)=>[x(20+i*10),20+i*10]);
 const plot=chartFrame('Career win percentage by games played',floor,100,10,true,ticks,y=>players.map((p,i)=>
  chartTarget('player',i,p.name+' · '+p.wins+' wins · '+p.gp+' games · '+p.pct.toFixed(1)+'%',
  '<circle cx="'+x(p.gp)+'%" cy="'+y(p.pct)+'" r="'+(13*Math.sqrt(p.wins/top.wins))+'" fill="'+analyticsColors[p.role]+'" fill-opacity=".67" stroke="white"/>')).join(''));
 const options=players.map((p,i)=>({p,i})).sort((a,b)=>a.p.name.localeCompare(b.p.name)).map(({p,i})=>'<option value="'+i+'" '+(i===0?'selected':'')+'>'+p.name+' · '+(p.grad||p.y)+'</option>').join('');
 return '<div class="chartHead"><h3>Career Win Percentage</h3>'+chartPicker('player',options)+'</div>'+
 chartLegend(Object.entries(analyticsColors))+'<div id="playerPlot">'+plot+'</div><div class="axisCaption">Games Played</div>'+
 '<div class="chartDetail" id="playerDetail" aria-live="polite">'+chartDetail('player',0)+'</div>'+
 '<p>'+players.length+' players with at least 20 games. Larger circles mean more wins. Color shows the last recorded position. Click a circle to pin a player or choose a name to see overlapping results.</p>';
}
function trendPlot(mode,i){
 const rows=chartData.seasons,first=rows[0].y,last=rows.at(-1).y;
 const x=s=>100*(s.y-first)/(last-first);
 const blue='#003595',teal='#008477',gray='#8b98ac';
 const keys=[['pct','average'],['gf','ga'],['diff']][mode];
 const step=[20,4,5][mode],values=rows.flatMap(s=>keys.map(k=>s[k]||0));
 const min=Math.floor(Math.min(...values,0)/step)*step,max=mode===0?100:Math.ceil(Math.max(...values)/step)*step;
 const ticks=rows.filter(s=>s.y===last||((s.y-first)%5===0&&last-s.y>=3)).map(s=>[x(s),s.y]);
 const plot=chartFrame('Program performance by season',min,max,step,!mode,ticks,y=>{
  let lines='';
  if(mode!==2)keys.forEach((k,j)=>{
   rows.forEach((s,n)=>{
    const prev=rows[n-1];
    if(prev?.[k]==null||s[k]==null)return;
    lines+='<line x1="'+x(prev)+'%" x2="'+x(s)+'%" y1="'+y(prev[k])+'" y2="'+y(s[k])+'" stroke="'+(j?teal:blue)+'" stroke-width="2.5" '+(s.y-prev.y>1?'stroke-dasharray="4 4"':'')+'/>';
   });
  });
  return lines+rows.map((s,n)=>{
   const v=s[keys[0]],cx=x(s),w=60/(last-first);
   const mark=mode===2?'<rect x="'+(cx-w/2)+'%" y="'+y(Math.max(v,0))+'" width="'+w+'%" height="'+Math.abs(y(v)-y(0))+'" fill="'+(v<0?gray:blue)+'"/>':
    keys.map((k,j)=>s[k]==null?'':'<circle cx="'+cx+'%" cy="'+y(s[k])+'" r="4" fill="'+(j?teal:blue)+'" stroke="white"/>').join('');
   return chartTarget('season',n,s.y+' · '+s.record+' · '+s.pct.toFixed(1)+'%',mark+
    (s.champ?'<text class="champMark" x="'+cx+'%" y="20" text-anchor="middle">★</text>':'')+
    '<rect class="hitYear" x="'+(cx-50/(last-first))+'%" width="'+100/(last-first)+'%" height="260" fill="transparent"/>');
  }).join('');
 });
 const labels=[[['Win %',blue],['5-season average',teal]],[['Goals for / game',blue],['Goals against / game',teal]],[['Positive',blue],['Negative',gray]]][mode];
 return chartLegend(labels)+'<div class="champKey">★ State champions</div><div id="seasonPlot">'+plot+'</div>'+
 '<div class="chartDetail" id="seasonDetail" aria-live="polite">'+chartDetail('season',i)+'</div>';
}
function setTrend(mode){
 chartData.mode=mode;
 const i=Number(q('#seasonPick').value);
 q('#trendArea').innerHTML=trendPlot(mode,i);
 q('#trendModes').querySelectorAll('button').forEach((b,n)=>{b.classList.toggle('on',n===mode);b.setAttribute('aria-pressed',String(n===mode))});
 chartPick('season',i);
 chartData.seasonLocked=false;
}
function analyticsPage(){
 chartData={...analyticsData(),mode:0};
 const {players,seasons}=chartData;
 const options=seasons.map((s,i)=>'<option value="'+i+'">'+s.y+'</option>').reverse().join('');
 return '<h2>The Winningest Panthers</h2><div class="chartCard">'+playerChart(players)+'</div>'+
 '<h2>Program Performance Over Time</h2><div class="chartCard"><div class="chartHead"><div class="tabs" id="trendModes">'+
 ['Win Percentage','Scoring','Goal Differential'].map((label,i)=>'<button type="button" class="'+(i?'':'on')+'" aria-pressed="'+(!i)+'" onclick="setTrend('+i+')">'+label+'</button>').join('')+'</div>'+
 chartPicker('season',options)+'</div><div id="trendArea">'+trendPlot(0,seasons.length-1)+'</div>'+
 '<p>Scoring and goal differential are per game. Dashed lines bridge missing seasons. The rolling average uses five recorded seasons.</p></div>'+
 returningProduction(2027)+seasonRankings(seasons,options)+
 '<p class="recordNote">Ties count as half a win. Program totals include all scored games, including exhibitions. Players receive credit only for games with a field or goalie entry.</p>';
}

function returningProduction(target){
 const [roster]=db[target-1];
 const classes=[...new Set(roster.map(p=>p[3]).filter(y=>y>=target))].sort();
 return '<h2>Returning Production for '+target+'</h2><div class="chartCard">'+
 '<div class="chartHead"><h3>Share of '+(target-1)+' Team Totals</h3>'+
 '<select aria-label="Returning players by graduation year" onchange="updateProduction('+target+',this.value)">'+
 '<option value="">All eligible classes</option>'+classes.map(y=>'<option value="'+y+'">Class of '+y+'</option>').join('')+'</select></div>'+
 '<div id="returnFigures" aria-live="polite">'+productionRows(target)+'</div>'+
 '<p>Based on '+(target-1)+' varsity box scores and graduation years. Eligibility does not confirm a spot on the '+target+' roster.</p></div>';
}
function updateProduction(target,grad){
 q('#returnFigures').innerHTML=productionRows(target,Number(grad));
}
function productionRows(target,grad){
 const y=target-1,[roster,games]=db[y];
 const all=roster.map(([num,name,pos,year,log],j)=>{
  const field=games.map(g=>log[g.i]).filter(Boolean);
  const goals=sum(field,0),assists=sum(field,1);
  return {name,year,j,goals,assists,points:goals+assists,gb:sum(field,2),saves:sum(games.map(g=>g.z[j]).filter(Boolean),0)};
 });
 const group=all.filter(p=>grad?p.year===grad:p.year>=target);
 const stats={goals:'Goals',assists:'Assists',points:'Points',gb:'Ground Balls',saves:'Goalie Saves'};
 const rows=Object.entries(stats).map(([key,label])=>{
  const amount=sum(group,key),total=sum(all,key),pct=total?100*amount/total:0;
  const max=Math.max(0,...group.map(p=>p[key]));
  const leaders=max?group.filter(p=>p[key]===max).map(p=>jump(y,'player/'+p.j,p.name)).join(', '):'';
  return '<div class="productionRow"><b>'+label+'</b><strong>'+(total?pct.toFixed(1)+'%':'—')+'</strong>'+
    '<span class="productionBar" aria-hidden="true"><i style="width:'+pct+'%"></i></span>'+
    '<span>'+amount+' of '+total+'</span><div class="productionLeader">'+(max?leaders+' · '+max:'—')+'</div></div>';
 }).join('');
 return '<p><b>'+group.length+' of '+all.length+' rostered players</b> · '+(grad?'Class of '+grad:'Graduating in '+target+' or later')+'</p>'+
 '<div class="productionRow productionHead" aria-hidden="true"><span>Stat</span><span>Share</span><span></span><span>Production</span><span>Group Leader</span></div>'+rows;
}

function seasonRankings(seasons,options){
 const low=k=>Math.floor(Math.min(...seasons.map(s=>s[k])))-1;
 const high=k=>Math.ceil(Math.max(...seasons.map(s=>s[k])))+1;
 const left=low('gf'),right=high('gf'),top=low('ga'),bottom=high('ga');
 const x=v=>100*(v-left)/(right-left)+'%',y=v=>100*(v-top)/(bottom-top)+'%';
 let grid='';
 for(let v=left;v<=right;v++)
  grid+='<line x1="'+x(v)+'" x2="'+x(v)+'" y2="100%" stroke="#dae2ee"/><text x="'+x(v)+'" y="100%" dy="18" text-anchor="middle">'+v+'</text>';
 for(let v=top;v<=bottom;v++)
  grid+='<line y1="'+y(v)+'" y2="'+y(v)+'" x2="100%" stroke="#dae2ee"/><text x="-10" y="'+y(v)+'" dy="4" text-anchor="end">'+v+'</text>';
 requestAnimationFrame(()=>{
  const svg=q('#rankingPlot svg');
  if(!svg)return;
  const observer=new ResizeObserver(()=>{
   if(!svg.isConnected){observer.disconnect();return}
   const w=svg.clientWidth,h=svg.clientHeight;
   if(!w)return;
   const pts=seasons.map(s=>({year:s.y,x:w*parseFloat(x(s.gf))/100,y:h*parseFloat(y(s.ga))/100,r:Math.max(2,17*Math.sqrt(s.pct/100))}));
   const labels=rankingLabels(pts,w,h);
   svg.querySelector('.yearLabels').innerHTML=labels.map(({p,x,y})=>{
    const d=Math.hypot(x-p.x,y-p.y),k=p.r/d;
    return '<line x1="'+(p.x+k*(x-p.x))+'" y1="'+(p.y+k*(y-p.y))+'" x2="'+x+'" y2="'+y+'" stroke="#506583"/>';
   }).join('')+labels.map(({p,x,y})=>'<text x="'+x+'" y="'+(y+4)+'" text-anchor="middle" style="font:bold 12px Arial;fill:#102448;stroke:white;stroke-width:4;paint-order:stroke;stroke-linejoin:round">'+p.year+'</text>').join('');
  });
  observer.observe(svg);
 });
 const dots=seasons.map((s,i)=>{
  const r=Math.max(2,17*Math.sqrt(s.pct/100));
  const pos=' cx="'+x(s.gf)+'" cy="'+y(s.ga)+'"';
  const label=s.y+' · '+s.record+' · '+s.pct.toFixed(1)+'% · '+s.gf.toFixed(2)+' scored · '+s.ga.toFixed(2)+' allowed'+(s.champ?' · State Champions':'');
  return chartTarget('ranking',i,label,'<circle'+pos+' r="'+r+'" style="fill:#003595;fill-opacity:.68;stroke:'+(s.champ?'#e9ad22;stroke-width:3':'#003595;stroke-width:1')+'"/>');
 }).join('');
 const last=seasons.length-1,s=seasons[last];
 return '<h2>Historical Season Rankings</h2><div class="chartCard"><div class="chartHead"><h3>Offense vs. Defense</h3>'+chartPicker('ranking',options)+'</div>'+
 '<div class="chartLegend"><span><i style="background:#003595"></i>Bubble area shows winning percentage</span><span><i style="background:#003595;outline:2px solid #e9ad22"></i>State champions</span></div>'+
 '<p>Teams in the upper right scored more and allowed fewer goals. Select a bubble or choose a season to see its record.</p>'+
 '<div class="chartPlot" id="rankingPlot" style="margin:22px 0 28px"><div class="axisCaption" style="margin-bottom:14px">↑ Goals allowed per game (fewer is better)</div>'+
 '<svg width="100%" height="420" style="height:clamp(420px,calc(860px - 60vw),650px)" role="img" aria-label="Season scoring and defense. Choose a year above for exact figures.">'+grid+dots+'<g class="yearLabels" pointer-events="none"></g>'+
 '<circle class="picked" cx="'+x(s.gf)+'" cy="'+y(s.ga)+'" r="'+(4+Math.max(2,17*Math.sqrt(s.pct/100)))+'" fill="none" stroke="#142139" stroke-width="2" pointer-events="none"/></svg></div>'+
 '<div class="axisCaption" style="text-align:center">Goals scored per game →</div><div class="chartDetail" id="rankingDetail">'+chartDetail('ranking',last)+'</div></div>';
}

function rankingLabels(pts,w,h){
 const placed=[];
 const gap=(a,b)=>Math.hypot(Math.max(0,Math.abs(a.x-b.x)-16),Math.max(0,Math.abs(a.y-b.y)-8));
 const segment=(a,b,c)=>{
  const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy)));
  return Math.hypot(a.x+t*dx-c.x,a.y+t*dy-c.y);
 };
 const density=p=>pts.filter(a=>Math.hypot(p.x-a.x,p.y-a.y)<65).length;
 for(const p of [...pts].sort((a,b)=>density(b)-density(a))){
  let best,score=Infinity;
  for(let d=12;d<=220 && d<score;d+=3){
   for(let j=0;j<40;j++){
    const angle=j*Math.PI/20,x=p.x+d*Math.sin(angle),y=p.y-d*Math.cos(angle),b={x,y,p};
    if(x<16||x>w-16||y<9||y>h-9)continue;
    if(placed.some(a=>Math.abs(x-a.x)<35&&Math.abs(y-a.y)<17)||pts.some(a=>gap(a,b)<a.r+3))continue;
    let cost=d+j*.03;
    for(const a of pts)if(a!==p&&segment(p,b,a)<a.r+1)cost+=55;
    for(const a of placed){
     if(segment(p,b,a)<14||segment(a.p,a,b)<14)cost+=60;
     const side=(u,v,z)=>(v.x-u.x)*(z.y-u.y)-(v.y-u.y)*(z.x-u.x);
     if(side(p,b,a)*side(p,b,a.p)<0&&side(a.p,a,p)*side(a.p,a,b)<0)cost+=80;
    }
    if(cost<score){score=cost;best=b}
   }
  }
  if(best)placed.push(best);
 }
 return placed;
}
