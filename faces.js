/* The ten clock faces of the app, drawn on a canvas 960 by 600. The shapes and colors come from the app's own code. */
const TAU=Math.PI*2,RAD=Math.PI/180,{sin,cos,tan,atan2,asin,atan,exp,log,min,max,floor,abs}=Math;
const HOME={name:'London',tz:'Europe/London',lat:51.5,lon:-.1};
const OTHERS=[{name:'New York',tz:'America/New_York',lat:40.7,lon:-74},{name:'Tokyo',tz:'Asia/Tokyo',lat:35.7,lon:139.7},{name:'Sydney',tz:'Australia/Sydney',lat:-33.9,lon:151.2},{name:'Los Angeles',tz:'America/Los_Angeles',lat:34,lon:-118.2}];
const ALARM={h:6,m:40};

/* Time */
const H12=!!new Intl.DateTimeFormat(undefined,{hour:'numeric'}).resolvedOptions().hour12;
const p2=v=>String(v).padStart(2,'0');
const parts=v=>{v=((v%1440)+1440)%1440;const h=floor(v/60),m=v%60;return H12?[(h%12||12)+':'+p2(m),h<12?'am':'pm']:[p2(h)+':'+p2(m),'']};
const timeText=v=>parts(v).join(' ').trim();
const formats={};
function wall(ms,tz){const f=formats[tz]||(formats[tz]=new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric'})),p={};f.formatToParts(ms).forEach(x=>p[x.type]=+x.value);return{h:p.hour,m:p.minute,s:p.second,utc:Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)}}
const difference=d=>{const a=abs(d),h=floor(a/60),m=a%60;return d?[h?h+' h':'',m?m+' min':'',d>0?'ahead':'behind'].filter(Boolean).join(' '):'same time'};
function alarmNote(w){let at=Date.UTC(new Date(w.utc).getUTCFullYear(),new Date(w.utc).getUTCMonth(),new Date(w.utc).getUTCDate(),ALARM.h,ALARM.m);
  while(at<=w.utc||[0,6].includes(new Date(at).getUTCDay()))at+=864e5;
  const left=(at-w.utc)/6e4,d=floor(left/1440),h=floor(left/60)%24,m=left%60;return'Weekdays, in '+[d?d+' d':'',h?h+' h':'',!d&&m?m+' min':''].filter(Boolean).join(' ')}

/* Where the sun is overhead (Astronomical Almanac low-precision formula) */
function sunAt(ms){const n=ms/864e5-10957.5,g=(357.528+.9856003*n)*RAD,L=280.46+.9856474*n,l=(L+1.915*sin(g)+.02*sin(2*g))*RAD,e=(23.439-4e-7*n)*RAD,ra=atan2(cos(e)*sin(l),cos(l))/RAD,dec=asin(sin(e)*sin(l)),gmst=280.46062+360.98564737*n;return{dec,lon:((ra-gmst)%360+540)%360-180}}
const altitude=(sun,lat,lon)=>asin(sin(lat*RAD)*sin(sun.dec)+cos(lat*RAD)*cos(sun.dec)*cos((lon-sun.lon)*RAD))/RAD;
let sunDay={};
function sunTimes(ms,w){const start=ms-((w.h*60+w.m)*60+w.s)*1e3-ms%1e3,key=Math.round(start/6e4);if(sunDay.key===key)return sunDay;let up=0,down=0,last=altitude(sunAt(start),HOME.lat,HOME.lon);
  for(let i=1;i<=1440;i++){const a=altitude(sunAt(start+i*6e4),HOME.lat,HOME.lon);if(last<-.833&&a>=-.833)up=i;if(last>=-.833&&a<-.833)down=i;last=a}return sunDay={key,up,down}}
function state(ms){const w=wall(ms,HOME.tz),now=w.h*60+w.m,today=floor(w.utc/864e5);
  return{w,now,sun:sunAt(ms),time:parts(now)[0],hr:(now%720)/2,mr:w.m*6+w.s/10,sr:w.s*6,date:new Intl.DateTimeFormat('en-US',{timeZone:HOME.tz,weekday:'long',month:'long',day:'numeric'}).format(ms),note:alarmNote(w),times:sunTimes(ms,w),
    cities:OTHERS.map(c=>{const x=wall(ms,c.tz),v=x.h*60+x.m,[time,half]=parts(v),day=floor(x.utc/864e5);return{...c,time,half,min:v,ahead:(x.utc-w.utc)/6e4,day:day>today?'Tomorrow':day<today?'Yesterday':'Today',night:v<360||v>=1140}})}}

/* The color of the sky at an hour of the day */
const SKY=[[0,21,32,74],[5,51,48,110],[7,217,104,138],[9,74,163,232],[16,59,143,224],[18,224,112,63],[20,74,47,115],[24,21,32,74]];
function sky(hour){const h=((hour%24)+24)%24,i=max(1,SKY.findIndex(s=>s[0]>h)),a=SKY[i-1],b=SKY[i],t=(h-a[0])/(b[0]-a[0]);return`rgb(${[1,2,3].map(k=>Math.round(a[k]*(1-t)+b[k]*t))})`}

/* Drawing helpers */
const pt=(r,d)=>[r*sin(d*RAD),-r*cos(d*RAD)];
function T(c,s,x,y,size,color,o={}){c.font=`${o.w||400} ${size}px ${o.f?`"${o.f}",`:''}system-ui,sans-serif`;c.fillStyle=color;c.textAlign=o.a||'left';c.textBaseline=o.b||'alphabetic';c.letterSpacing=(o.t||0)*size+'px';c.fillText(s,x,y);const n=c.measureText(s).width;c.letterSpacing='0px';return n}
/* A time with a small am or pm after it */
function TT(c,time,half,x,y,size,small,color,o={}){if(!half)return T(c,time,x,y,size,color,{w:600,...o});if(o.a==='right'){const n=T(c,half,x,y,small,color,{...o,w:400});T(c,time,x-n-4,y,size,color,{w:600,...o})}else{const n=T(c,time,x,y,size,color,{w:600,...o});T(c,half,x+n+5,y,small,color,{...o,w:400})}}
const disc=(c,x,y,r,f)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=f;c.fill()};
const ring=(c,x,y,r,s,w)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.strokeStyle=s;c.lineWidth=w;c.stroke()};
const trace=(c,p)=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(...q):c.moveTo(...q));c.closePath()};
const poly=(c,p,f)=>{trace(c,p);c.fillStyle=f;c.fill()};
const starPoints=(r,n,inner)=>Array.from({length:2*n},(_,i)=>pt(i%2?r*inner:r,i*180/n));
function star(c,x,y,r,f,n=5,inner=.45){at(c,x,y,()=>{poly(c,starPoints(r,n,inner),f);c.strokeStyle=f;c.lineWidth=r*.2;c.lineJoin='round';c.stroke()})}
function moon(c,x,y,r,f){at(c,x,y,()=>{c.beginPath();c.arc(0,0,r,.4,4.635);c.arc(r*.5,-r*.36,r*.86,3.976,1.06,true);c.closePath();c.fillStyle=f;c.fill()})}
function wedge(c,r0,r1,a,b,f){c.beginPath();c.arc(0,0,r1,(a-90)*RAD,(b-90)*RAD);c.arc(0,0,r0,(b-90)*RAD,(a-90)*RAD,true);c.closePath();c.fillStyle=f;c.fill()}
function ticks(c,n,a,b,col,w,skip,cap='butt'){c.beginPath();for(let i=0;i<n;i++)if(!skip||i%skip){c.moveTo(...pt(a,i*360/n));c.lineTo(...pt(b,i*360/n))}c.strokeStyle=col;c.lineWidth=w;c.lineCap=cap;c.stroke()}
function hand(c,d,a,b,col,w){c.beginPath();c.moveTo(...pt(-a,d));c.lineTo(...pt(b,d));c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.stroke()}
function shadow(c,f){c.save();c.shadowColor='rgba(5,12,40,.35)';c.shadowBlur=10;c.shadowOffsetY=5;f();c.restore()}
function at(c,x,y,f,turn=0){c.save();c.translate(x,y);c.rotate(turn*RAD);f();c.restore()}
function grade(c,x0,y0,x1,y1,...f){const g=c.createLinearGradient(x0,y0,x1,y1);f.forEach((q,i)=>g.addColorStop(i/(f.length-1),q));return g}
function fill(c,f,x=0,y=0,w=960,h=600){c.fillStyle=f;c.fillRect(x,y,w,h)}
function title(c,S,ink,button=ink){[['#ff5f57',20],['#febc2e',40],['#28c840',60]].forEach(([f,x])=>disc(c,x,20,6,f));T(c,HOME.name+', '+S.date,92,25,14,ink,{w:600});c.strokeStyle=button;c.lineWidth=2;c.lineCap='round';for(const[y,k]of[[16,932],[25,924]]){c.beginPath();c.moveTo(916,y);c.lineTo(940,y);c.stroke();disc(c,k,y,3.4,button)}}
function alarm(c,S,x,y,w,o){const s=o.size||36,[t,h]=parts(ALARM.h*60+ALARM.m);TT(c,t,h,x,y,s,s/2,o.ink,{f:o.f});T(c,S.note,x,y+25+(o.note?4:0),o.note||16,o.sub,{f:o.f});c.beginPath();c.roundRect(x+w-56,y-22,56,32,o.square?6:16);c.fillStyle=o.on;c.fill();if(o.square){c.beginPath();c.roundRect(x+w-28,y-18,24,24,4);c.fillStyle='#fff';c.fill()}else disc(c,x+w-16,y-6,12,o.knob||'#fff')}
function side(c,S,o){const{x=606,w=314}=o;T(c,S.time,x-4,190,o.big||112,o.ink,{w:600,f:o.f,t:-.03});fill(c,o.line,x,232,w,1);alarm(c,S,x,282,w,o);fill(c,o.line,x,337,w,1)}
function list(c,S,o){const{x=606,w=314}=o;S.cities.forEach((q,i)=>{const y=386+i*42;T(c,q.name,x,y,o.row||19,o.sub,{f:o.f});TT(c,q.time,q.half,x+w,y,(o.row||19)+2,14,o.ink,{f:o.f,a:'right'})})}

/* Flat map (Miller projection), drawn three times so that it wraps around */
const mil=l=>1.25*log(tan(Math.PI/4+.4*l*RAD)),unmil=y=>2.5*(atan(exp(.8*y))-Math.PI/4)/RAD;
const MAP=(()=>{const w=880,mid=HOME.lon+60,k=w/TAU,y0=mil(80);return{xy:(lat,lon)=>[w/2+(((lon-mid)%360+540)%360-180)*RAD*k,(y0-mil(lat))*k],
  dots(){if(this.kept)return this.kept;const g=document.createElement('canvas').getContext('2d'),out=[];g.beginPath();for(const s of[-360,0,360])for(const r of LAND)for(let i=0;i<r.length;i+=2){const X=w/2+(r[i]-mid+s)*RAD*k,Y=(y0-mil(max(-85,r[i+1])))*k;i?g.lineTo(X,Y):g.moveTo(X,Y)}
    for(let y=5,j=0;y<388;y+=9,j++)for(let x=5+j%2*4.5;x<w;x+=9)if(g.isPointInPath(x,y))out.push([x,y,unmil(y0-y/k),(x-w/2)/k/RAD+mid]);return this.kept=out}}})();
/* International Code of Signals number flags, squared off to fit the dial */
function flag(c,n,x,y,w,h){const R='#e8243c',B='#1a56d6',Y='#ffd21f',K='#000',W='#fff',q=(f,a,b,d,e)=>fill(c,f,x+a*w,y+b*h,d*w,e*h),dot=f=>disc(c,x+w/2,y+h/2,h*.3,f);c.save();c.beginPath();c.roundRect(x,y,w,h,3);c.clip();
  ({0(){q(Y,0,0,1,1);q(R,1/3,0,1/3,1)},1(){q(W,0,0,1,1);dot(R)},2(){q(B,0,0,1,1);dot(W)},3(){q(R,0,0,1/3,1);q(W,1/3,0,1/3,1);q(B,2/3,0,1/3,1)},4(){q(R,0,0,1,1);q(W,0,.39,1,.22);q(W,.42,0,.15,1)},5(){q(Y,0,0,.5,1);q(B,.5,0,.5,1)},6(){q(K,0,0,1,.5);q(W,0,.5,1,.5)},7(){q(Y,0,0,1,.5);q(R,0,.5,1,.5)},8(){q(W,0,0,1,1);q(R,0,.39,1,.22);q(R,.42,0,.15,1)},9(){q(W,0,0,.5,.5);q(K,.5,0,.5,.5);q(R,0,.5,.5,.5);q(Y,.5,.5,.5,.5)}})[n]();
  c.restore();c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.roundRect(x,y,w,h,3);c.stroke()}
function leaf(c,l,w,t){c.beginPath();c.moveTo(0,t);c.bezierCurveTo(-w*.7,t*.4,-w*1.3,-l*.35,-w,-l*.6);c.quadraticCurveTo(-w*.7,-l*.85,0,-l);c.quadraticCurveTo(w*.7,-l*.85,w,-l*.6);c.bezierCurveTo(w*1.3,-l*.35,w*.7,t*.4,0,t)}
/* Four cities in two columns, each with a small sun or moon */
function pairs(c,S,o){S.cities.forEach((q,i)=>{const x=o.x+i%2*156,y=o.y+floor(i/2)*68;disc(c,x+20,y,20,q.night?o.night:o.day);if(q.night)moon(c,x+20,y,10,'#fff');else o.sun(x+20,y);T(c,q.name,x+50,y-6,15,o.ink,{f:o.f});TT(c,q.time,q.half,x+50,y+17,23,13,o.ink,{f:o.f})})}

/* The first face is the one the home page opens with. */
const FACES=[
{name:'Day and night',draw(c,S){
  fill(c,'#4a5cf5',0,0,584);fill(c,'#ffd43b',584,0,376);
  at(c,300,324,()=>{const edge=(r,d)=>Array.from({length:360},(_,i)=>pt(r+d*cos(i*24*RAD),i));
    at(c,0,14,()=>poly(c,edge(238,7),'rgba(11,20,112,.34)'));poly(c,edge(238,7),grade(c,-245,-245,245,245,'#ff9cc8','#f2549a'));trace(c,edge(229,5));c.strokeStyle='rgba(255,211,230,.8)';c.lineWidth=2;c.stroke();
    disc(c,0,0,212,'#c93a80');disc(c,0,0,208,grade(c,-208,-208,208,208,'#3d50f0','#1a27a8'));
    const pane=()=>{c.beginPath();c.arc(0,0,150,Math.PI,0);c.arc(0,0,36,0,Math.PI,true);c.closePath()};c.save();pane();c.clip();c.rotate((S.now/4-180)*RAD);
    fill(c,grade(c,0,-156,0,0,'#4fb9ff','#ffd36b'),-156,-156,312,156);fill(c,grade(c,0,0,0,156,'#2c2f8f','#0d1046'),-156,0,312,156);
    for(let i=0;i<12;i++)at(c,0,-92,()=>poly(c,[[-7,-40],[0,-56],[7,-40]],'#fff0a8'),i*30);disc(c,0,-92,36,'#ffd21f');disc(c,0,-92,28,'#ffe163');
    for(const[x,y,r]of[[-92,62,5],[-60,112,4],[88,58,6],[62,118,4],[-118,24,3],[112,20,3],[-30,52,3],[34,40,3],[46,86,3],[-48,82,3]])star(c,x,y,r,'#fff3c4');
    disc(c,0,94,33,'#e8ebfb');for(const[x,y,r]of[[-10,87,7],[11,102,9],[9,79,4]])disc(c,x,y,r,'#bcc5ec');c.restore();pane();c.strokeStyle='#ffd21f';c.lineWidth=4;c.stroke();
    for(let i=0;i<12;i++){const[x,y]=pt(181,i*30);i%3?disc(c,x,y,7,'#fff'):star(c,x,y,14,'#ffd21f')}
    for(const[d,l,w,t]of[[S.hr,112,10,22],[S.mr,164,7,26]]){at(c,3,7,()=>{leaf(c,l,w,t);c.fillStyle='rgba(8,26,43,.35)';c.fill()},d);at(c,0,0,()=>{leaf(c,l,w,t);c.fillStyle='#fff';c.fill()},d)}
    disc(c,0,0,13,'#f2549a');disc(c,0,0,5,'#fff')});
  side(c,S,{x:620,w:296,big:102,ink:'#1a1d6b',sub:'#4a4513',line:'#d9ac00',on:'#e0357f',f:'Outfit'});
  pairs(c,S,{x:620,y:394,ink:'#1a1d6b',night:'#1a1d6b',day:'#3aa8f5',f:'Outfit',sun:(x,y)=>disc(c,x,y,9,'#ffe163')});title(c,S,'#fff','#1a1d6b')}},
{name:'Dot map',draw(c,S){
  fill(c,'#000');at(c,40,46,()=>{for(const[x,y,la,lo]of MAP.dots()){const a=altitude(S.sun,la,lo);disc(c,x,y,a>-6?3.3:2.6,a>6?'#fff':a>-6?'#ff6a55':'#3f62ff')}
    [HOME,...S.cities].forEach((q,i)=>{const[x,y]=MAP.xy(q.lat,q.lon);disc(c,x,y,9,'#000');ring(c,x,y,7,'#ffe04a',3);const t=i?q.name+' '+q.time+' '+q.half:q.name,left=x>700,low=q.name==='Los Angeles'?[-22,26]:[0,0];c.font='600 15px "Geist",system-ui,sans-serif';const n=c.measureText(t.trim()).width;c.beginPath();c.roundRect(left?x-18-n:x+10+low[0],y-11+low[1],n+8,22,5);c.fillStyle='rgba(0,0,0,.8)';c.fill();T(c,t.trim(),left?x-14:x+14+low[0],y+5+low[1],15,'#fff',{w:600,f:'Geist',a:left?'right':'left'})})});
  T(c,S.time,34,568,150,'#fff',{w:600,f:'Geist',t:-.05});alarm(c,S,610,532,310,{ink:'#fff',sub:'#b4bccb',on:'#ffe04a',knob:'#000',f:'Geist',size:40});title(c,S,'#fff')}},
{name:'Daylight ring',draw(c,S){
  fill(c,'#fff');const{up,down}=S.times,A=m=>m/4-180,sz=54;at(c,300,320,()=>{disc(c,0,0,224,'#1b2163');disc(c,0,0,170,'#fff');for(const[k,f]of[[90,'#2b3488'],[60,'#5a4aa8'],[30,'#e8709a'],[0,'#ffd43b']])wedge(c,170,170+sz,A(up-k),A(down+k),f);
    for(let h=0;h<24;h++){const[x,y]=pt(150,A(h*60));h%6?disc(c,x,y,2.2,'#9aa6c2'):T(c,H12?(h%12||12)+(h<12?' am':' pm'):p2(h),x+(h===6?10:h===18?-10:0),y+1,H12?15:19,'#4c5a7d',{a:'center',b:'middle',f:'Sora'})}
    const[x,y]=pt(170+sz/2,A(S.now)),day=S.now>=up&&S.now<=down;shadow(c,()=>disc(c,x,y,34,'#fff'));disc(c,x,y,25,day?'#ff8a1f':'#1b2163');if(!day)moon(c,x,y,13,'#fff');
    T(c,S.time,0,18,H12?74:82,'#14203f',{w:600,a:'center',f:'Sora',t:-.04});const L=day?down-S.now:(up-S.now+1440)%1440;T(c,(day?'Sunset in ':'Sunrise in ')+(L>=60?floor(L/60)+' h ':'')+L%60+' min',0,54,16,'#4c5a7d',{a:'center',f:'Sora'})});
  [[up,'Sunrise',606],[down,'Sunset',770]].forEach(([v,n,x])=>{TT(c,...parts(v),x,148,38,18,'#14203f',{f:'Sora'});T(c,n,x,176,16,'#4c5a7d',{f:'Sora'})});
  const o={ink:'#14203f',sub:'#4c5a7d',on:'#e8709a',f:'Sora',row:18};fill(c,'#d8dfec',606,232,314,1);fill(c,'#d8dfec',606,337,314,1);alarm(c,S,606,282,314,o);list(c,S,o);title(c,S,'#14203f')}},
{name:'Signal flags',draw(c,S){
  fill(c,'#fff');at(c,300,320,()=>{const sides=r=>Array.from({length:12},(_,i)=>pt(r,i*30+15));shadow(c,()=>poly(c,sides(250),'#ffd21f'));poly(c,sides(236),'#12296e');
    for(let i=0;i<12;i++){const[x,y]=pt(184,i*30),n=String(i||12);at(c,x,y,()=>{if(n.length<2)flag(c,+n,-25,-17,50,34);else{flag(c,+n[0],-25,-19,50,18);flag(c,+n[1],-25,1,50,18)}})}
    ticks(c,60,132,138,'#7f95d8',2,5);ticks(c,12,128,140,'#fff',4);shadow(c,()=>{hand(c,S.hr,18,82,'#fff',14);hand(c,S.mr,22,136,'#fff',9)});hand(c,S.sr,30,140,'#ff4a3d',3);disc(c,0,0,11,'#ff4a3d')});
  const o={ink:'#12296e',sub:'#4b5a8c',line:'#cfd7ee',on:'#e8243c',f:'Barlow Condensed',big:132,size:44,note:20,row:24};side(c,S,o);list(c,S,o);title(c,S,'#12296e')}},
{name:'Sky columns',draw(c,S){
  S.cities.forEach((q,i)=>{const x=i*240;fill(c,sky(q.min/60),x,0,241);c.save();c.shadowColor='rgba(0,0,0,.45)';c.shadowBlur=3;c.shadowOffsetY=1;T(c,q.name,x+20,84,20,'#fff',{w:600,f:'Instrument Sans'});TT(c,q.time,q.half,x+20,140,q.half?52:56,22,'#fff',{f:'Instrument Sans'});T(c,q.day+', '+difference(q.ahead),x+20,166,15,'#fff',{f:'Instrument Sans'});c.restore()});
  c.beginPath();c.roundRect(20,374,920,206,26);c.fillStyle='#fff';c.fill();T(c,S.time,46,532,158,'#14203f',{w:600,f:'Instrument Sans',t:-.02});alarm(c,S,614,480,290,{ink:'#14203f',sub:'#5a6680',on:'#2f7de1',f:'Instrument Sans',size:44});fill(c,'rgba(12,18,44,.38)',0,0,960,40);title(c,S,'#fff')}},
{name:'Chronograph',draw(c,S){
  const navy='#0e1a3a',red='#f4323c',yel='#ffd21f';fill(c,'#1f3fd6');fill(c,'#fff',196,0,200);fill(c,red,236,0,34);fill(c,red,322,0,34);
  at(c,296,324,()=>{for(const[y,f]of[[-124,red],[78,yel]]){c.beginPath();c.roundRect(222,y,46,46,8);c.fillStyle=f;c.fill()}disc(c,0,0,250,'#c9d1da');disc(c,0,0,232,navy);ticks(c,60,212,226,'#fff',2.5,5);ticks(c,12,190,226,'#fff',9);
    at(c,0,100,()=>{disc(c,0,0,66,'#fff');ticks(c,12,50,60,navy,3);hand(c,S.sr,12,52,red,4);disc(c,0,0,6,red)});hand(c,S.hr,26,124,yel,17);hand(c,S.mr,30,190,yel,10);disc(c,0,0,15,red)});
  side(c,S,{ink:'#fff',sub:'#d3dbff',line:'#5f7bff',on:red,square:1,f:'Barlow Condensed',big:132,size:46,note:20});
  S.cities.forEach((q,i)=>{const x=645+i*79;at(c,x,407,()=>{disc(c,0,0,33,'#fff');ticks(c,12,23,28,navy,1.8);hand(c,(q.min%720)/2,0,14,navy,4);hand(c,q.min%60*6,0,22,navy,2.5)});T(c,q.name,x,464,17,'#fff',{w:600,a:'center',f:'Barlow Condensed'});T(c,(q.time+' '+q.half).trim(),x,485,17,'#fff',{w:600,a:'center',f:'Barlow Condensed'})});
  fill(c,navy,0,0,960,40);title(c,S,'#fff')}},
{name:'See-through',draw(c,S){
  const ink='#0d2b3e';fill(c,'#cfe6f1');at(c,300,320,()=>{
    for(const[x,y,r,n,f,way]of[[-85,-70,120,24,'#ff4d4d',1],[105,10,96,19,'#ffc21a',-1],[-50,130,86,17,'#1d6bff',-1],[105,-155,62,12,'#12b89a',1],[-180,75,50,10,'#ff8ac2',-1]])at(c,x,y,()=>{const lo=r*.87,p=[];for(let i=0;i<n;i++)for(const[k,t]of[[lo,0],[lo,.25],[r,.35],[r,.65],[lo,.75]])p.push(pt(k,(i+t)*360/n));trace(c,p);for(let i=0;i<5;i++){const[a,b]=pt(r*.55,i*72);c.moveTo(a+r*.17,b);c.arc(a,b,r*.17,0,TAU)}c.fillStyle=f;c.fill('evenodd');disc(c,0,0,r*.14,'#fff')},(STILL?0:S.sr)*way);
    disc(c,0,0,244,'rgba(255,255,255,.34)');ring(c,0,0,244,'rgba(255,255,255,.9)',14);ring(c,0,0,256,'#8fb4c8',2);ticks(c,12,188,212,ink,10,0,'round');hand(c,S.hr,28,112,ink,22);hand(c,S.mr,36,180,ink,14);hand(c,S.sr,48,196,'#d3123a',4);disc(c,0,0,16,'#d3123a')});
  const o={ink,sub:'#456275',line:'#9dbccb',on:'#ffc21a',knob:ink,f:'Sora',big:88,size:34,row:18};side(c,S,o);list(c,S,o);title(c,S,ink)}},
{name:'Sun and moon',draw(c,S){
  const yel='#ffd91f',red='#ff3b57',kite=(d,w,s,l,f,e)=>at(c,0,0,()=>{poly(c,[[-w*.6,0],[-w,-s],[0,-l],[w,-s],[w*.6,0]],f);c.strokeStyle=f;c.lineWidth=e;c.lineJoin='round';c.stroke()},d);fill(c,'#4458f2',0,0,560);fill(c,yel,560,0,400);
  at(c,292,324,()=>{star(c,0,0,228,'#ff6fae',16,.9);disc(c,0,0,206,'#2536c9');for(let i=0;i<12;i++){const[x,y]=pt(174,i*30);if(i%3===0)star(c,x,y,19,yel);else if(i%3===1)at(c,x,y,()=>{c.beginPath();c.moveTo(0,17);c.bezierCurveTo(-32,-5,-17,-25,0,-11);c.bezierCurveTo(17,-25,32,-5,0,17);c.fillStyle=red;c.fill()});else moon(c,x,y,17,'#fff')}
    kite(S.hr,15,70,112,'#fff',6);kite(S.mr,9,110,156,yel,5);disc(c,0,0,17,red)});
  side(c,S,{x:604,w:312,big:98,ink:'#1c1f6b',sub:'#4a4513',line:'#d9ac00',on:'#e0243f',f:'Nunito'});pairs(c,S,{x:604,y:394,ink:'#1c1f6b',night:'#2536c9',day:'#2536c9',f:'Nunito',sun:(x,y)=>star(c,x,y,13,yel,9,.7)});title(c,S,'#fff','#1c1f6b')}},
{name:'Glass',draw(c,S){
  const ink='#10244d',sub='#2c4069',hill=(p,f)=>{c.beginPath();c.moveTo(p[0],p[1]);c.bezierCurveTo(...p.slice(2,8));c.bezierCurveTo(...p.slice(8,14));c.lineTo(960,600);c.lineTo(0,600);c.fillStyle=f;c.fill()},pane=(x,y,w,h,r,a)=>{c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=`rgba(255,255,255,${a})`;c.fill();c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=1;c.stroke()};
  fill(c,'#cfe3fb');disc(c,770,196,108,'#ffe3a3');hill([0,330,180,220,330,300,470,340,610,380,760,420,960,260],'#86b6f2');hill([0,430,200,330,340,470,520,420,700,370,800,360,960,430],'#5b8ee0');hill([0,520,240,440,420,560,600,510,780,460,840,470,960,530],'#3f6cc4');
  T(c,S.time,30,250,200,ink,{w:600,t:-.02});pane(40,306,348,92,30,.5);alarm(c,S,64,352,300,{ink,sub,on:'#0a62e0',size:34});
  S.cities.forEach((q,i)=>{const x=40+i*223.5;pane(x,440,209.5,112,26,.66);T(c,q.name,x+20,470,15,ink,{w:600});TT(c,q.time,q.half,x+20,506,34,16,ink);T(c,q.day+', '+difference(q.ahead),x+20,532,13.5,ink)});title(c,S,ink)}},
{name:'Big type',draw(c,S){
  fill(c,'#000');T(c,S.time,480,330,284,'#fff',{w:600,f:'Geist',a:'center',t:-.03});for(const[w,f]of[[880,'#2a2f3a'],[max(6,880*S.w.s/59),'#7db4ff']]){c.beginPath();c.roundRect(40,404,w,6,3);c.fillStyle=f;c.fill()}
  alarm(c,S,40,490,300,{ink:'#fff',sub:'#b4bccb',on:'#7db4ff',knob:'#000',f:'Geist',size:40});S.cities.forEach((q,i)=>{const x=420+i*128;T(c,q.name,x,466,16,'#b4bccb',{f:'Geist'});TT(c,q.time,q.half,x,502,30,14,'#fff',{f:'Geist',w:400})});title(c,S,'#fff')}}
];
const STILL=matchMedia('(prefers-reduced-motion:reduce)').matches;
function paint(cv,face,S){const r=cv.getBoundingClientRect(),k=min(2,devicePixelRatio||1),W=Math.round(r.width*k);if(!W)return;if(cv.width!==W){cv.width=W;cv.height=Math.round(W*.625)}const c=cv.getContext('2d');c.setTransform(W/960,0,0,W/960,0,0);c.clearRect(0,0,960,600);face.draw(c,S)}
