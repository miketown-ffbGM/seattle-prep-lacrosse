// Month/day, rank (T1 = shared first), Instagram shortcode, optional post date.
const walaxSeasons = [
 [2026,'#003595',[
  [410,2,'DW9JcDegHmF'],[420,2,'DXXK47XiUMQ'],[506,1,'DYAS1i3G2nl'],
  [520,1,'DYkEavIAJPm'],[528,1,'DY5ARkbgAVz']]],
 [2025,'#087e79',[
  [324,'T1','DHoNP8KpeWt',325],[407,2,'DIMS0cPpa5k',408],[421,3,'DI2MxYZzX2d',424],
  [512,2,'DJkoiahS6P0'],[520,2,'DJ4hb88JdU4'],[528,1,'DKNgLFaTFNl']]],
 [2024,'#884ea0',[
  [304,2,'C4HD9jbPpYI'],[311,2,'C4ZGsEUvCaE'],[318,2,'C4rRQXzvaVj'],
  [325,2,'C4_OBa3P-rI',326],[401,2,'C5RzaXDvXIu',402],[408,2,'C5heZoyrOPR'],
  [415,5,'C50xo4qriDY',416],[422,5,'C6FefUNpbdA'],[429,5,'C6XQ1r5vMuv'],
  [506,4,'C6rjVh9yLOG',507],[514,4,'C6-LJL4LriI'],[520,4,'C7SLWs2yaut',522],
  [603,2,'C71l_NNpd4g',605]]],
 [2023,'#b54b22',[
  [327,4,'CqTpVyhP5gK'],[403,2,'CqlsdrKvm1X'],[410,3,'Cq3rM4Brm1a'],
  [417,4,'CrJtqVfPaDM'],[424,4,'CrbzA3WPNUq'],[501,4,'Crt5F7JPb5e'],
  [508,3,'CsAuUuDOJ9A'],[515,3,'CsTvHPzLl7x',516],[522,3,'CsjzZzaSe38'],
  [530,3,'Cs6d4StxYqu',531]]]
];
function pollDate(d){
 return ['Mar','Apr','May','Jun'][Math.floor(d/100)-3]+' '+d%100;
}
function pollRank(r){return r==='T1'?'T-1':'#'+r}
function pollChart(showLink=true){
 const active=showLink?null:walaxSeasons[0][0];
 const controls=walaxSeasons.map(([y,color])=>
  `<label style="color:${color}"><input type="checkbox" checked style="accent-color:${color}" onchange="filterPoll(this)"> ${y}</label>`).join('');
 return `<h2>Poll Trendlines</h2><div class="chartCard pollCard">
 <div class="chartHead"><h3>Prep Panthers Ranking</h3>${showLink?'<div class="chartLegend">'+controls+'</div>':''}</div>
 <div class="pollPlot">${pollPlot(walaxSeasons,active)}</div>
 <div class="chartDetail" aria-live="polite">Select a point to see the poll date and ranking.</div>
 <p>Gold rings mark final polls. T-1 means tied for first. Lines connect verified polls only. Dates use the Instagram post date when the graphic has no calendar date.</p>
 ${showLink?link('walax','View poll table and sources →'):''}</div>`;
}
function pollPlot(seasons,active=null){
 const highlighted=year=>!active||year===active;
 const ordered=[...seasons].sort(([a],[b])=>Number(highlighted(a))-Number(highlighted(b)));
 const x=d=>52+([0,31,61,92][Math.floor(d/100)-3]+d%100-1)*6.35;
 const y=r=>30+((r==='T1'?1:r)-1)*55;
 const grid=[1,2,3,4,5].map(r=>`<text x="8" y="${y(r)+5}">#${r}</text><path d="M45 ${y(r)}H666" stroke="#d9e0eb"/>`).join('');
 const dates=[301,315,401,415,501,515,601].map(d=>`<text text-anchor="middle" x="${x(d)}" y="284">${pollDate(d)}</text>`).join('');
 // Fan out labels when multiple seasons finish at the same rank.
 const labels=seasons.map(([year,color,rows])=>{
  const [date,rank]=rows.at(-1);
  const peers=seasons.filter(([, ,results])=>y(results.at(-1)[1])===y(rank));
  const offset=(peers.findIndex(([yr])=>yr===year)-(peers.length-1)/2)*28;
  const endY=y(rank)+offset;
  return `<path d="M${x(date)+12} ${y(rank)} L672 ${endY} H686" fill="none" stroke="${color}" stroke-width="2" opacity="${highlighted(year)?1:0.45}"/>
   <text x="693" y="${endY+6}" fill="${color}" font-size="19" font-weight="${active===year?900:700}">${year}</text>`;
 }).join('');
 const lines=ordered.map(([year,color,rows])=>`<polyline opacity="${highlighted(year)?1:0.22}" fill="none" stroke="${color}" stroke-width="${year===active?4.5:3}" stroke-dasharray="${year===active?'none':['none','9 4','3 3','12 3 3 3'][2026-year]}" points="${rows.map(([d,r])=>x(d)+','+y(r)).join(' ')}"/>`).join('');
 const points=new Map();
 for(const [year,color,rows] of ordered)rows.forEach(([d,r],i)=>{
  const key=x(d)+','+y(r);
  if(!points.has(key))points.set(key,[]);
  points.get(key).push({year,color,final:i===rows.length-1,label:pollDate(d)+', '+year+' · '+pollRank(r)+(i===rows.length-1?' (final)':'')});
 });
 const dots=[...points].map(([pos,group])=>{
  const label=group.map(p=>p.label).join(' / ');
  const focus=group.find(p=>p.year===active);
  return `<g opacity="${!active||focus?1:0.25}" transform="translate(${pos})" tabindex="0" role="button" aria-label="${label}" onfocus="showPoll(this)" onmouseenter="showPoll(this)" onclick="showPoll(this)" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();showPoll(this)}">
   <circle r="10" fill="transparent" stroke="${group.some(p=>p.final)?'#d6a223':'none'}" stroke-width="3"/>
   ${(focus?[focus]:group).map((p,i)=>`<circle r="${focus?7:6+(group.length-1-i)*2-i*2}" fill="${p.color}" stroke="white" stroke-width="1.5"/>`).join('')}</g>`;
 }).join('');
 return `<svg viewBox="0 0 770 300" aria-label="Seattle Prep coaches poll rankings from March to June">${grid+dates+lines+labels+dots}</svg>`;
}
function showPoll(point){
 point.closest('.pollCard').querySelector('.chartDetail').textContent=point.getAttribute('aria-label');
}
function selectPollYear(select){
 const layout=select.closest('.walaxLayout');
 layout.querySelector('#pollHistoryTable').innerHTML=pollHistory(Number(select.value));
 const card=layout.querySelector('.pollCard');
 card.querySelector('.pollPlot').innerHTML=pollPlot(walaxSeasons,Number(select.value));
 card.querySelector('.chartDetail').textContent='Select a point to see the poll date and ranking.';
}
function filterPoll(input){
 const card=input.closest('.pollCard'), boxes=card.querySelectorAll('input');
 if(![...boxes].some(b=>b.checked))input.checked=true;
 card.querySelector('.pollPlot').innerHTML=pollPlot(walaxSeasons.filter((s,i)=>boxes[i].checked));
 card.querySelector('.chartDetail').textContent='Select a point to see the poll date and ranking.';
}
function pollHistory(year){
 const rows=walaxSeasons.find(([season])=>season===year)[2];
 return table('Poll date|Ranking|WALAX post',
 rows.map(([date,rank,id,posted=date],i)=>[pollDate(date)+(i===rows.length-1?' · Final':''),'<b>'+pollRank(rank)+'</b>',ext('https://www.instagram.com/walax_org/p/'+id+'/',pollDate(posted))]).reverse());
}
function pollPage(){
 const options=walaxSeasons.map(([year])=>'<option>'+year+'</option>').join('');
 return '<div class="walaxLayout"><div>'+
 `<div class="chartHead"><h2>Poll History</h2>
 <label>Season <select aria-label="Poll history season" onchange="selectPollYear(this)">${options}</select></label></div>
 <div id="pollHistoryTable" aria-live="polite">${pollHistory(walaxSeasons[0][0])}</div></div><div>${pollChart(false)}</div></div>`;
}
