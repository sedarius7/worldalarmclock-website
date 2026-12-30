{
  const $=id=>document.getElementById(id),big=$('clock'),now=()=>wall(Date.now(),HOME.tz);
  let face=FACES[0],minute=-1,chosen=null;
  $('half').textContent=H12?'am':'';if(!H12)$('half').previousSibling.textContent='06:40';

  document.querySelectorAll('[data-time]').forEach(e=>e.textContent=timeText(+e.dataset.time));

  /* Faces */
  const small=FACES.map((f,i)=>{const label=document.createElement('label'),input=document.createElement('input'),cv=document.createElement('canvas'),name=document.createElement('span');
    Object.assign(input,{type:'radio',name:'face',id:'face-'+i,checked:!i});cv.setAttribute('aria-hidden','true');name.textContent=f.name;
    input.addEventListener('change',()=>{face=f;draw()});
    label.append(input,cv,name);$('faces').append(label);return cv});
  function draw(){const S=state(Date.now());paint(big,face,S);big.setAttribute('aria-label',`${face.name} clock face. ${timeText(S.now)} in ${HOME.name}.`);if(S.now!==minute){minute=S.now;small.forEach((cv,i)=>paint(cv,FACES[i],S));compare()}}

  /* Compare times */
  const pick=$('pick'),rows=[HOME,...OTHERS].map(q=>{const row=document.createElement('div'),words=document.createElement('div'),name=document.createElement('div'),b=document.createElement('b'),note=document.createElement('small'),time=document.createElement('output'),band=document.createElement('div');
    row.className='row';band.className='band';time.setAttribute('for','pick');b.textContent=q.name;name.append(b,note);words.append(name,time);band.append(document.createElement('i'));row.append(words,band);pick.before(row);return{q,note,time,band}});
  function compare(){const ms=Date.now(),home=now(),v=chosen??home.h*60+home.m;if(chosen===null)pick.value=v;
    const there=rows.map(r=>{const ahead=(wall(ms,r.q.tz).utc-home.utc)/6e4,t=v+ahead,day=t>=1440?', tomorrow':t<0?', yesterday':'';r.note.textContent=r.q===HOME?'Your city':difference(ahead)+day;r.time.textContent=timeText(t);r.band.style.background=`linear-gradient(90deg,${Array.from({length:25},(_,h)=>sky(h+ahead/60)).join()})`;r.band.style.setProperty('--x',v/14.4+'%');return timeText(t)});
    pick.setAttribute('aria-valuetext',timeText(v));$('say').textContent=chosen===null?'These are the times right now.':`When it is ${there[0]} in ${HOME.name}, it is ${there[1]} in ${OTHERS[0].name} and ${there[2]} in ${OTHERS[1].name}.`;$('now').hidden=chosen===null}
  pick.addEventListener('input',()=>{chosen=+pick.value;compare()});
  $('now').addEventListener('click',()=>{chosen=null;compare();pick.focus()});

  const redraw=()=>{minute=-1;draw()};
  addEventListener('resize',redraw);redraw();setInterval(()=>{if(!document.hidden)draw()},1000);
  Promise.all(['Outfit','Sora','Geist','Barlow Condensed','Nunito','Instrument Sans'].flatMap(f=>[400,600].map(w=>document.fonts.load(`${w} 20px "${f}"`)))).then(redraw,redraw);
}
