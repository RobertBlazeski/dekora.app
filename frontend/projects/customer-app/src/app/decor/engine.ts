// @ts-nocheck
/* eslint-disable */
/**
 * The drawing engine of the decoration designer: from a plain "design" object to an SVG picture of
 * what Dekora really builds (wooden arches, white hoop with satin, mirror, welcome board on an easel,
 * door frames and pillars). It came out of public/designer/designer.html, where the full editor still
 * uses the same design object, so a design can travel between the two.
 */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function rnd(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hash(s){let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
function hex2rgb(h){h=h.replace('#','');return[parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]}
function rgb2hex(r,g,b){return'#'+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('')}
function shade(h,a){const[r,g,b]=hex2rgb(h);return a>=0?rgb2hex(r+(255-r)*a,g+(255-g)*a,b+(255-b)*a):rgb2hex(r*(1+a),g*(1+a),b*(1+a))}
function lum(h){const[r,g,b]=hex2rgb(h).map(v=>v/255);return .2126*r+.7152*g+.0722*b}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
const f1=v=>Math.round(v*10)/10;
/* ---------- catalogue (would come from admin config on the real site) ---------- */
const COLGROUPS=[
 ['Неутрални',[['Бела','#F6F2EC'],['Слонова коска','#F3EAD8'],['Крем','#EFE3CF'],['Песок','#E2CDB2'],['Беж','#D4BFA3'],['Нуд','#D9B39A'],['Карамела','#C99A6E'],['Кафеава','#8A5A3C'],['Чоколадна','#5E3B2C'],['Сива','#B9B6B2'],['Графит','#5A5758'],['Црна','#262224']]],
 ['Розови и црвени',[['Бледо розова','#F4D6D8'],['Пудра','#EBC2C5'],['Прашлива роза','#C98A8E'],['Праска','#F6C1A4'],['Корал пудра','#F2A5A0'],['Корал','#F07F6E'],['Розова','#E58FA7'],['Бонбона','#F06BA0'],['Фуксија','#C2185B'],['Теракота','#C1684A'],['Црвена','#C8102E'],['Бордо','#8E1330'],['Вино','#5C1A2B']]],
 ['Сини и виолетови',[['Бебе сина','#AFCBE8'],['Небесна','#7FB3E0'],['Прашлива сина','#8EA8C3'],['Кралска сина','#2649A6'],['Морнарска','#1F2E55'],['Тиркиз','#57B7B0'],['Мента','#A8DCC8'],['Јоргован','#C8A2C8'],['Лаванда','#B9A6D8'],['Виолетова','#7B5BA6']]],
 ['Зелени и жолти',[['Евкалиптус','#A7BBA6'],['Жалфија','#8FAE8B'],['Маслинеста','#6E8F3A'],['Шумска','#3F6B4A'],['Лимета','#B8D45A'],['Жолта','#F2D16B'],['Сенф','#D3A13A'],['Портокалова','#F08A3C']]],
 ['Хром (сјајни)',[['Злато','#C9A36A'],['Шампањ','#DCC9A4'],['Розево злато','#D8A39A'],['Сребро','#C3C6CB']]]];
const COLS=COLGROUPS.flatMap(g=>g[1]);
const METAL=['#C9A36A','#C3C6CB','#D8A39A','#DCC9A4'];
const MIXES=[
 ['Корал и бела',['#F2A5A0','#F6F2EC','#E2CDB2']],
 ['Жалфија и крем',['#8FAE8B','#EFE3CF','#F6F2EC']],
 ['Сафари',['#6E8F3A','#E2CDB2','#C99A6E']],
 ['Нуд и злато',['#F6F2EC','#D9B39A','#C9A36A']],
 ['Бордо и злато',['#8E1330','#F6F2EC','#C9A36A']],
 ['Пудра',['#F6F2EC','#EBC2C5','#E58FA7']],
 ['Бебе сина',['#F6F2EC','#AFCBE8','#C3C6CB']],
 ['Матура',['#262224','#C9A36A','#F6F2EC']],
 ['Прашлива роза',['#C98A8E','#F4D6D8','#E2CDB2']],
 ['Розево злато',['#F4D6D8','#F6F2EC','#D8A39A']],
 ['Теракота бохо',['#C1684A','#E2CDB2','#F6F2EC','#8A5A3C']],
 ['Евкалиптус',['#A7BBA6','#EFE3CF','#F6F2EC','#C9A36A']],
 ['Лаванда сон',['#B9A6D8','#F4D6D8','#F6F2EC','#C3C6CB']],
 ['Мента и злато',['#A8DCC8','#F6F2EC','#C9A36A']],
 ['Морнарско',['#1F2E55','#F6F2EC','#C9A36A']],
 ['Вино и нуд',['#5C1A2B','#D9B39A','#EFE3CF']],
 ['Црвено и злато',['#C8102E','#C9A36A','#F6F2EC']],
 ['Шампањ',['#F6F2EC','#DCC9A4','#E2CDB2']],
 ['Сончево',['#F2D16B','#F6F2EC','#F08A3C']],
 ['Сребрена зима',['#C3C6CB','#F6F2EC','#AFCBE8']],
 ['Девојче',['#F4D6D8','#F06BA0','#F6F2EC']],
 ['Момче',['#7FB3E0','#F6F2EC','#1F2E55']],
 ['Џунгла',['#3F6B4A','#B8D45A','#E2CDB2']],
 ['Божиќ',['#C8102E','#3F6B4A','#C9A36A','#F6F2EC']]];
const CLOTHS=[['Бела','#F7F2EC'],['Крем','#EADBC8'],['Нуд','#E3C9B0'],['Пудра','#EBC2C5'],['Корал','#F2B8B0'],['Бордо','#8E1330'],['Жалфија','#A9BC9E'],['Бебе сина','#B9D0E8'],['Сина','#2F4F8F'],['Црна','#262224'],['Злато','#D8BE8C']];
const ARTS={plain:['Чиста боја'],sbow:['Сатенска машна'],wbow:['Акварел машна'],green:['Зеленило'],img:['Твој печат']};
const BOWCOLS=[['Бордо','#8E1330'],['Црвена','#B3202E'],['Пудра','#E8B4BE'],['Праска','#F3B9A0'],['Бела','#F7F2EC'],['Крем','#EADBC8'],['Злато','#C9A36A']];
const MIRCOLS=[['#FFFFFF','Бела'],['#C9A36A','Злато'],['#2B2224','Црна'],['#8E1330','Бордо']];
const LK={name:'Име (ракопис)',big:'Голем број',small:'Мал текст',italic:'Курзив',date:'Датум'};
const TPL={sign:[['Роденден',[['small','Добредојдовте на'],['italic','првиот роденден на'],['name','Михаела'],['date','05.07.2027']]],['Крштевка',[['small','Добредојдовте на'],['italic','крштевката на'],['name','Михаела'],['date','05.07.2027']]],['Свадба',[['small','Добредојдовте на'],['italic','свадбата на'],['name','Ана & Марко'],['date','05.07.2027']]],['English',[['small','Welcome to'],['name',"Mihaela's"],['italic','first birthday'],['date','05.07.2027']]]],
 mirror:[['Роденден',[['big','18-ти'],['italic','роденден на'],['name','Меланија']]],['Име и број',[['name','Меланија'],['big','18']]],['English',[['name',"Ena's"],['big','18th'],['name','birthday']]]],
 vin:[['Име',[['name','Меланија']]],['Име и број',[['name','Меланија'],['big','18']]],['Роденден',[['big','18-ти'],['italic','роденден на'],['name','Меланија']]],['English',[['name',"Melanija's"],['small','18th birthday']]]]};
// ---- smart text: the customer gives the facts once; correct phrasing is generated per language and surface ----
const EVS={bday:['Роденден','Birthday','Ditëlindje'],first:['Прв роденден','1st birthday','Ditëlindja e parë'],christ:['Крштевка','Christening','Pagëzim'],wed:['Свадба','Wedding','Dasmë'],eng:['Веридба','Engagement','Fejesë'],baby:['Бебешка забава','Baby shower','Baby shower'],grad:['Матура','Graduation','Maturë'],other:['Друго','Other','Tjetër']};
const LANGS={mk:'МК',en:'EN',sq:'SQ'};
function ordMk(n,def){n=+n;const w={1:['прв','првиот'],2:['втор','вториот'],3:['трет','третиот']};if(w[n])return w[n][def?1:0];const l=n%10,t=n%100,su=(t>=11&&t<=19)?'т':l===1?'в':l===2?'р':(l===7||l===8)?'м':'т';return n+'-'+su+(def?'иот':'и')}
const cap=t=>t?t[0].toUpperCase()+t.slice(1):t;
function ordEn(n){n=+n;const l=n%10,t=n%100;return n+((t>=11&&t<=13)?'th':l===1?'st':l===2?'nd':l===3?'rd':'th')}
function possEn(nm){return /s$/i.test(nm)?nm+"'":nm+"'s"}
function fmtDate(d){const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(d||'');return m?`${m[3]}.${m[2]}.${m[1]}`:''}
// returns [{t:title, lines:[{k,t}]}] for surface 'sign' | 'mirror' | 'vin'
function textIdeas(surf,f=S.txt){const L=f.lang,ph={mk:'Михаела',en:'Mihaela',sq:'Mihaela'}[L],nm=(f.name||'').trim()||ph,ev=f.ev,n=ev==='first'?1:(+f.num||0),d=fmtDate(f.date),yr=(f.date||'').slice(0,4)||String(new Date().getFullYear()),big=surf!=='sign';
 const T=(k,t)=>({k,t}),D=d?[T('date',d)]:[],o=[];const add=(t,ls)=>o.push({t,lines:ls.filter(x=>x&&x.t)});
 if(L==='mk'){
  if(ev==='bday'||ev==='first'){const od=n?ordMk(n,1):'',on=n?ordMk(n):'';
   if(!big){add('Класично',[T('small','Добредојдовте на'),T('italic',n?`${od} роденден на`:'роденденот на'),T('name',nm),...D]);if(n)add('Полни години',[T('name',nm),T('italic','полни'),T('big',String(n)),...D]);add('Честитка',[T('italic','Среќен'),n?T('big',n<=3?cap(on):on):null,T('italic','роденден'),T('name',nm)])}
   else{add('Број и име',[n?T('big',n<=3?cap(on):on):null,T('italic','роденден на'),T('name',nm)]);add('Честитка',[T('italic',n?'Среќен':'Среќен роденден'),n?T('big',n<=3?cap(on):on):null,n?T('italic','роденден'):null,T('name',nm)]);if(n)add('Полни години',[T('name',nm),T('italic','полни'),T('big',String(n))]);else add('Само име',[T('name',nm)])}}
  else if(ev==='christ'){add('Класично',big?[T('italic','Крштевка на'),T('name',nm),...D]:[T('small','Добредојдовте на'),T('italic','крштевката на'),T('name',nm),...D]);add('Свето крштевање',[T('small','Свето крштевање'),T('name',nm),...D]);add('Само име',[T('name',nm)])}
  else if(ev==='wed'){add('Класично',big?[T('name',nm),...D]:[T('small','Добредојдовте на'),T('italic','свадбата на'),T('name',nm),...D]);add('Засекогаш',[T('italic','Засекогаш заедно'),T('name',nm),...D]);add('Имиња',[T('name',nm)])}
  else if(ev==='eng'){add('Класично',big?[T('italic','Веридба'),T('name',nm),...D]:[T('small','Добредојдовте на'),T('italic','веридбата на'),T('name',nm),...D]);add('Рече да',[T('italic','Рече ДА!'),T('name',nm)]);add('Имиња',[T('name',nm),...D])}
  else if(ev==='baby'){add('Класично',big?[T('italic','Бебешка забава за'),T('name',nm)]:[T('small','Добредојдовте на'),T('italic','бебешката забава за'),T('name',nm),...D]);add('Наскоро',[T('italic','Наскоро ќе стигне'),T('name',nm)]);add('Само име',[T('name',nm)])}
  else if(ev==='grad'){add('Матура',[T('italic','Матура'),T('big',yr),T('name',nm)]);add('Класично',big?[T('name',nm),T('small','матура '+yr)]:[T('small','Добредојдовте на'),T('italic','матурската прослава на'),T('name',nm),...D]);add('Само име',[T('name',nm)])}
  else{add('Име и датум',[T('name',nm),...D]);add('Добредојде',[T('small','Добредојдовте'),T('name',nm),...D]);add('Само име',[T('name',nm)])}}
 else if(L==='en'){
  if(ev==='bday'||ev==='first'){if(!big){add('Classic',[T('small','Welcome to'),T('name',possEn(nm)),T('italic',n?`${ordEn(n)} birthday`:'birthday party'),...D]);add('Happy birthday',[T('italic',n?`Happy ${ordEn(n)} birthday`:'Happy birthday'),T('name',nm),...D])}
   else{add("Name's 18th",[T('name',possEn(nm)),n?T('big',ordEn(n)):null,T('name','birthday')]);add('Happy birthday',[T('italic','Happy birthday'),T('name',nm),n?T('big',String(n)):null]);add('Name + age',[T('name',nm),n?T('big',String(n)):null])}}
  else{const W={christ:['the christening of','Christening'],wed:['the wedding of','Forever'],eng:['the engagement of','She said yes!'],baby:['the baby shower for','Baby shower for'],grad:['the graduation of','Class of '+yr],other:['the celebration of','Welcome']}[ev];
   add('Classic',big?[T('italic',W[1]),T('name',nm),...D]:[T('small','Welcome to'),T('italic',W[0]),T('name',nm),...D]);add('Name',[T('name',nm),...D])}}
 else{ // sq – phrasing to be checked by a native speaker before launch
  if(ev==='bday'||ev==='first'){add(big?'Urime':'Klasike',big?[T('italic','Gëzuar ditëlindjen'),T('name',nm),n?T('big',String(n)):null]:[T('small','Mirë se vini'),T('name',nm),T('italic',n?`${n} vjeç`:'Ditëlindje e gëzuar'),...D]);add('Emri dhe mosha',[T('name',nm),n?T('big',String(n)):null,...(big?[]:D)])}
  else{const W={christ:'pagëzimin e',wed:'dasmën e',eng:'fejesën e',baby:'baby shower për',grad:'maturën e',other:'festën e'}[ev];
   add('Klasike',big?[T('italic',cap(W.replace(/ (e|për)$/,''))),T('name',nm),...D]:[T('small','Mirë se vini në'),T('italic',W),T('name',nm),...D]);add('Emri',[T('name',nm),...D])}}
 return o}
const SURF=k=>k==='sign'?S.sign:k==='mirror'?S.mirror:k==='vin2'?S.vin2:S.vin;
const VK=()=>S.base==='arch2'&&S.tgt==='small'?'vin2':'vin',VS=()=>SURF(VK());
// re-apply the chosen idea when the facts change, unless the customer edited lines by hand
function refreshAuto(){for(const k of['sign','vin','vin2','mirror']){const o=SURF(k);if(o.auto>=0){const I=textIdeas(k);if(!I[o.auto])o.auto=0;if(I[o.auto])o.lines=I[o.auto].lines.map(l=>({...l}))}}}
const hasLines=o=>o.lines.some(l=>l.t&&l.t.trim());
const PRINTFILLS=[['Жалфија пастел','#DCE3D2'],['Пудра пастел','#F1DCDC'],['Бебе сина пастел','#DCE6F0'],['Крем','#EFE3CF'],['Бела','#F7F2EC'],['Нуд','#E3C9B0'],['Морнарска','#1F2E55'],['Бордо','#8E1330'],['Црна','#262224']];
const DRAPECOLS=[['Бела','#F7F2EC'],['Ивори','#EFE3CF'],['Розова','#EBC2C5'],['Црвена','#B3202E'],['Сина','#B9D0E8']];
const FLOPAL={match:['Во боите на балоните',null],pink:['Розови лалиња',['#E9809C','#F3A9BC','#E27393','#F6E7C0']],white:['Бели',['#FFFDF8','#F3ECDF','#E9E1D0']],red:['Црвени',['#B3202E','#D63B4A','#8E1330']],peach:['Праска',['#F2B39A','#F7D1B8','#E8967A']],lilac:['Лила',['#B79CCB','#D7C2E2','#FFFDF8']]};
const FLOKINDS={mix:'Мешано',tulip:'Лалиња',rose:'Рози'};
const NEONT=['Happy Birthday','Just Married'];
const NEONC=[['Розов неон','#FFB3E1'],['Топло бело','#FFF1D6'],['Црвен','#FF5A6B'],['Син','#8FDBFF'],['Виолетов','#CDA0FF'],['Златен','#FFD27A']];
const PILLARX=[92,308],DOOR={x0:108,x1:292,top:118};
const PEDTOPS={mix:['Торта и цвеќе'],flowers:['Само цвеќе'],cake:['Само торта'],none:['Празни']};
const PEDKINDS={gold:['Златни'],white:['Бели']};
const FONTS={script:['Great Vibes','Скрипта','Михаела'],hand:['Marck Script','Ракопис','Михаела'],serif:['Cormorant Garamond','Елегантен','МИХАЕЛА'],modern:['Manrope','Модерен','Михаела']};
const TEXTCOL=[['auto','Автоматски',null],['#FFFFFF','Бела','#FFFFFF'],['#C9A36A','Злато','#C9A36A'],['#8E1330','Бордо','#8E1330'],['#3A2E2A','Темна','#3A2E2A']];
const BASES={
 arch1:['Лачен панел','Дрвен панел со печат и балони'],
 arch2:['Два лачни панели','Голем и мал дрвен панел'],
 ring:['Круг (обрач)','Бел обрач: платно, драперија или печат'],
 sign:['Табла за добредојде','На штафелај, со твој текст'],
 mirror:['Огледало','Лачно огледало со натпис'],
 door:['Рамка за врата','Балони околу влезот · за бизниси'],
 pillars:['Столбови од балони','Пар столбови за влез · за бизниси']};
const BIZ=['door','pillars'],isBiz=b=>BIZ.includes(b);
const STYLES={
 arch1:{columns:['Колони','Висока колона лево, пониска десно'],corner:['Агол','Од долу лево преку врвот'],sides:['Две страни','Долу лево и горе десно'],base:['Основа','Кластери на двете страни долу'],full:['Цел лак','Балони по целиот раб'],free:['Нацртај сама','Нацртај линија со прст']},
 arch2:{corner:['Агол','Преку големата, база на малата'],sides:['Две страни','Лево горе и десно долу'],base:['Основа','Кластери долу'],full:['Цела','Голема цела + мала база'],free:['Нацртај сама','Нацртај линија со прст']},
 ring:{cascade:['Каскада','Од врвот по левата страна до подот'],bottom:['Долу','Долна половина'],side:['Страна','Лева страна'],crescent:['Полумесечина','Лево и долу'],full:['Цел круг','Балони наоколу'],free:['Нацртај сама','Нацртај линија со прст']},
 sign:{cascade:['Каскада','Од горниот агол, преку таблата до подот'],corners:['Два агли','Горе лево и долу десно'],pool:['Страна и под','Десна страна и база на подот'],frame:['Лак и под','Лак над таблата и база'],free:['Нацртај сама','Нацртај линија со прст']},
 door:{spiral:['Класична спирала','Уредна спирала, бои во еднакви редови'],organic:['Органска','Мешани големини, како гирланда'],corners:['Агли и под','Кластери горе во аглите и долу']},
 pillars:{spiral:['Спирала','Две бои во спирала'],stripes:['Ленти','Хоризонтални ленти по бои'],mixed:['Мешано','Бои мешани случајно']},
 mirror:{base:['Кластер долу','Мал кластер до огледалото'],side:['Колона','Колона од едната страна'],corner:['Агол и под','Горен агол и база'],free:['Нацртај сама','Нацртај линија со прст']}};
const DENS={light:['Лесно',.75],full:['Полно',1],lush:['Раскошно',1.3]};
const FLOWERS={none:['Без',null],match:['Во боите на балоните',[]],mix:['Праска и бела',['#F3B9A0','#FFFDF8','#F6CFBE']],peach:['Праска',['#F3B9A0','#F6CFBE']],white:['Бели',['#FFFDF8','#F1E9DD']],pink:['Розови',['#F2C1CB','#E8A3B4']],burgundy:['Бордо',['#8E1330','#A8243F']]};
const SIGN_BG={bow:['Акварел машна'],sbow:['Сатенска машна'],white:['Бела'],greenery:['Зеленило'],gold:['Златна рамка'],img:['Твој дизајн']};
const SCENES={hall:['Сала'],garden:['Градина'],plain:['Студио'],night:['Вечер']};
const EVENTS=['Роденден','Прв роденден','Крштевка','Свадба','Веридба','Бебешка забава','Матура','Отворање / бизнис','Друго'];
const DEFAULT=()=>({base:'sign',style:{arch1:'columns',arch2:'corner',ring:'cascade',sign:'cascade',mirror:'base',door:'spiral',pillars:'spiral'},orient:'portrait',
 cols:['#F2A5A0','#F6F2EC','#E2CDB2'],dens:'light',seed:7,
 panel:{big:{fill:'#F7F2EC',art:'plain',acol:'#8E1330',img:null,tf:{s:1,x:0,y:0}},small:{fill:'#EBC2C5',art:'plain',acol:'#F7F2EC',img:null,tf:{s:1,x:0,y:0}}},tgt:'big',
 sign:{bg:'white',img:null,tf:{s:1,x:0,y:0},lines:[],font:'script',tcol:'auto',auto:-1},
 vin:{lines:[],font:'script',col:'auto',pos:'mid',auto:-1},
 drape:{col:'#EBC2C5'},numBase:false,numPos:{dx:0,dy:0,s:1},ringBal:true,numKind:'foil',floPreI:-1,ringCol:'white',fstrokes:{},flo:{pal:'match',kind:'mix'},penKind:'bal',neon:{on:false,t:'Happy Birthday',col:'#FFF1D6',sz:1},vin2:{lines:[],font:'script',col:'auto',pos:'mid',auto:-1},curtain:null,ringBack:'none',ringPrint:{fill:'#DCE3D2',img:null,tf:{s:1,x:0,y:0}},biz:{h:2,topper:true,bow:false,bowcol:'#EADBC8'},props:[],propSel:-1,propEdge:true,flowers:'none',ribbons:false,rcol:'auto',num:'',numCol:'#C9A36A',scene:'paper',wall:'#D3ECCB',
 peds:{n:0,kind:'gold',top:'mix',at:[]},
 mirror:{side:'auto',on:false,bal:true,lines:[],l4:'',font:'script',col:'#FFFFFF',auto:-1},pen:false,prevStyle:{},
 txt:{ev:'bday',name:'',num:'',date:'',lang:'mk',sup:'script'},
 strokes:{arch1:[],arch2:[],ring:[],sign:[],mirror:[],door:[],pillars:[]},step:0,
 form:{ev:'Роденден',date:'',time:'',city:'Тетово',cityOther:'',venue:'',where:'out',name:'',phone:'',contact:'phone',ig:'',note:''}});
let S=DEFAULT();
// merge a saved design onto the defaults, field by field, so drafts from older versions never break the page
function normalize(d){const D=DEFAULT();if(!d||typeof d!=='object'||!d.base)return null;
 const deep=(a,b)=>{for(const k of Object.keys(a)){if(!(k in b)||b[k]==null)continue;const av=a[k],bv=b[k];
  if(av&&typeof av==='object'&&!Array.isArray(av)&&bv&&typeof bv==='object'&&!Array.isArray(bv))deep(av,bv);
  else if(Array.isArray(av)===Array.isArray(bv)&&(typeof av===typeof bv||av===null))a[k]=bv}return a};
 const o=deep(D,d);if(!BASES[o.base])o.base='sign';for(const b of Object.keys(BASES))if(!STYLES[b][o.style[b]])o.style[b]=Object.keys(STYLES[b])[0];
 o.props=(o.props||[]).filter(p=>p&&p.img&&p.ar>0).slice(0,3);o.propSel=-1;o.pen=false;if(!o.numPos||typeof o.numPos.dx!=='number')o.numPos={dx:0,dy:0,s:1};o.numPos.s=1;o.neon.sz=1;if(o.step>6)o.step=6;o.ringCol='white';o.neon.col='#FFF1D6';if(!NEONT.includes(o.neon.t))o.neon.t='Happy Birthday';if(!DRAPECOLS.some(x=>x[1]===o.drape.col))o.drape.col='#EBC2C5';if(!['foil','balloon'].includes(o.numKind))o.numKind='foil';o.floPreI=-1;o.penKind='bal';if(!o.fstrokes||typeof o.fstrokes!=='object')o.fstrokes={};if(!['none','cloth','print','drape'].includes(o.ringBack))o.ringBack=o.curtain?'cloth':'none';o.curtain=o.ringBack==='cloth'?'#F7F2EC':null;if(![1.5,2,2.5].includes(+o.biz.h))o.biz.h=2;if(!EVS[o.txt.ev])o.txt.ev='bday';if(!LANGS[o.txt.lang])o.txt.lang='mk';if(!['script','plain'].includes(o.txt.sup))o.txt.sup='script';for(const t of[o.sign,o.vin,o.mirror])t.lines=(t.lines||[]).filter(l=>l&&typeof l.t==='string'&&LK[l.k]).slice(0,5);
 if(o.curtain&&o.curtain!=='#F7F2EC')o.curtain='#F7F2EC';if(!SIGN_BG[o.sign.bg])o.sign.bg='white';o.pen=false;return o}
function stripImgs(c){c.panel.big.img=c.panel.small.img=c.sign.img=null;c.ringPrint.img=null;c.props=(c.props||[]).map(p=>({...p,img:null,orig:null,cut:null}));return c}
/* ---------- scene geometry (viewBox 400 x 480, floor at y=440) ---------- */
const FLOOR=440;
const PPM={arch1:168,arch2:168,ring:150,sign:214,mirror:220,door:140,pillars:140};            // pixels per metre per base
const AR={arch1:{big:{x0:112,x1:288,top:62,bot:FLOOR}},arch2:{big:{x0:66,x1:242,top:52,bot:FLOOR},small:{x0:214,x1:334,top:190,bot:FLOOR}}};
const RING={cx:200,cy:262,r:150};
function board(st=S){return st.orient==='portrait'?{x:125,y:116,w:150,h:214}:{x:80,y:178,w:240,h:160}}

function archOutline(a){const r=(a.x1-a.x0)/2,cx=a.x0+r,cy=a.top+r,p=[];
 for(let y=a.bot;y>=cy;y-=3)p.push([a.x0,y,-1,0]);
 for(let t=180;t<=360;t+=1.5){const q=t*Math.PI/180;p.push([cx+r*Math.cos(q),cy+r*Math.sin(q),Math.cos(q),Math.sin(q)])}
 for(let y=cy;y<=a.bot;y+=3)p.push([a.x1,y,1,0]);return p}
function ringArc(a0,a1){const p=[];for(let a=a0;a<=a1;a+=1.5){const t=a*Math.PI/180;p.push([RING.cx+RING.r*Math.cos(t),RING.cy+RING.r*Math.sin(t),Math.cos(t),Math.sin(t)])}return p}
function sub(p,t0,t1){const L=[0];for(let i=1;i<p.length;i++)L.push(L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));const T=L[L.length-1];return p.filter((q,i)=>L[i]>=t0*T-.01&&L[i]<=t1*T+.01)}
function withNormals(pts){return pts.map((q,i)=>{const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];let tx=b[0]-a[0],ty=b[1]-a[1];const l=Math.hypot(tx,ty)||1;return[q[0],q[1],-ty/l,tx/l]})}
function smooth(pts,n=8){if(pts.length<3)return pts;const o=[];for(let i=0;i<pts.length-1;i++){const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
 for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;o.push([.5*((2*p1[0])+(-p0[0]+p2[0])*t+(2*p0[0]-5*p1[0]+4*p2[0]-p3[0])*t2+(-p0[0]+3*p1[0]-3*p2[0]+p3[0])*t3),.5*((2*p1[1])+(-p0[1]+p2[1])*t+(2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*t2+(-p0[1]+3*p1[1]-3*p2[1]+p3[1])*t3)])}}
 o.push(pts[pts.length-1]);return o}
/* spine = {pts:[[x,y,nx,ny]], w:[widths in 12" balloon diameters along length], bias:outward offset} */
function mirrorGeom(st){if(st.base==='mirror'){const p=PPM.mirror,w=.6*p,h=1.7*p;return{x0:200-w/2,x1:200+w/2,top:FLOOR-2-h,bot:FLOOR-2,k:w/132,side:0}}
 const p=PPM[st.base],w=.55*p,h=1.6*p,side=st.mirror.side==='left'?-1:st.mirror.side==='right'?1:freeSide(st),cx=side>0?400-w/2-10:w/2+10;return{x0:cx-w/2,x1:cx+w/2,top:FLOOR-2-h,bot:FLOOR-2,k:w/132,side}}
function hasAddon(st){return st.mirror.on&&['arch1','arch2','ring'].includes(st.base)}
function freeSide(st){let l=0,r=0;for(const sp of baseSpines(st))for(const q of sp.pts)if(q[1]>FLOOR-120){if(q[0]<200)l++;else r++}return r<=l?1:-1}
function neonGeom(st){if(!st.neon||!st.neon.on||isBiz(st.base)||st.base==='mirror')return null;const z=st.neon.sz||1;
 if(st.base==='ring'){const{cx,cy,r}=RING;return{x:cx,y:cy-r*.12,w:r*1.45*z}}
 if(st.base==='sign'){const B=board(st);return{x:B.x+B.w/2,y:B.y+B.h*.3,w:B.w*.95*z}}
 const a=AR[st.base].big;return{x:(a.x0+a.x1)/2,y:a.top+(a.bot-a.top)*.3,w:(a.x1-a.x0)*.95*z}}
function neonLines(t){const w=t.trim().split(/\s+/);return w.length>1?[w.slice(0,Math.ceil(w.length/2)).join(' '),w.slice(Math.ceil(w.length/2)).join(' ')]:[t.trim()]}
function neonSvg(st){const g=neonGeom(st);if(!g||!st.neon.t.trim())return'';const ls=neonLines(st.neon.t),fam=FONTS.hand[0],col=st.neon.col;let s='';
 const sz=Math.min(...ls.map(l=>fitSize(l,fam,g.w*.58,31))),lh=sz*.95;
 ls.forEach((l,i)=>{const x=g.x+(ls.length>1?(i?1:-1)*g.w*.09:0),y=g.y+(ls.length>1?(i?lh*.55:-lh*.45):0)+sz*.3;const T=e=>`<text x="${f1(x)}" y="${f1(y)}" text-anchor="middle" font-family="${fam}" font-size="${f1(sz)}" ${e}>${esc(l)}</text>`;
  s+=T(`fill="none" stroke="${col}" stroke-width="${f1(sz*.08)}" stroke-linejoin="round" filter="url(#neonglow)" opacity=".7"`)+T(`fill="none" stroke="#F3E3C3" stroke-width="${f1(sz*.06)}" stroke-linejoin="round"`)+T(`fill="none" stroke="#FFFDF6" stroke-width="${f1(sz*.026)}" stroke-linejoin="round" opacity=".9"`)});
 return`<g>${s}</g>`}
function neonKO(st){const g=neonGeom(st);if(!g)return[];const n=neonLines(st.neon.t).length;return[{x0:g.x-g.w*.36,x1:g.x+g.w*.36,y0:g.y-(n>1?30:18),y1:g.y+(n>1?28:16)}]}
function keepOuts(st){const KO=neonKO(st);if(st.base==='sign'){if(!hasLines(st.sign))return KO;const B=board(st);return[...KO,{x0:B.x-4,x1:B.x+B.w+4,y0:B.y+B.h*(st.orient==='landscape'?.2:.3),y1:B.y+B.h-6}]}
 if(st.base==='mirror'){const M=mirrorGeom(st),h=M.bot-M.top,m=st.mirror,o=[];if(hasLines(m))o.push({x0:M.x0-8,x1:M.x1+8,y0:M.top+h*.13,y1:M.top+h*.5});if(m.l4)o.push({x0:M.x0-4,x1:M.x1+4,y0:M.top+h*.56,y1:M.top+h*.7});return[...KO,...o]}
 if(st.base==='ring'&&st.ringBack==='print'&&hasLines(st.vin)){const{cx,cy,r}=RING,yc=cy+{top:-.3,mid:0,low:.3}[st.vin.pos]*r,hh=14+st.vin.lines.filter(l=>l.t).length*20;KO.push({x0:cx-r*.62,x1:cx+r*.62,y0:yc-hh,y1:yc+hh})}
 if(st.base==='arch2'&&hasLines(st.vin2)){const{a,y}=vin2Box(st),n=st.vin2.lines.filter(l=>l.t).length;KO.push({x0:a.x0+10,x1:a.x1-10,y0:y-10-n*11,y1:y+10+n*11})}
 if(hasAddon(st)){const M=mirrorGeom(st);KO.push({x0:M.x0-4,x1:M.x1+4,y0:M.top-12,y1:FLOOR-58})}
 return KO}
function spines(st=S){const o=st.style[st.base]==='free'?[]:baseSpines(st).slice();
 if(hasAddon(st)&&st.mirror.bal){const M=mirrorGeom(st),P=a=>withNormals(smooth(a,10)),e=M.side>0?M.x1:M.x0,sg=M.side>0?1:-1;
  o.push({pts:P([[e-sg*26,FLOOR-34],[e+sg*4,FLOOR-22],[e+sg*10,FLOOR-8],[e-sg*30,FLOOR-6]]),w:[1.2,1.7,1.7,1.2],bias:0})}
 return o}
function baseSpines(st=S){const b=st.base,k=st.style[b];
 if(k==='free')return(st.strokes[b]||[]).filter(s=>s.length>2).map(s=>({pts:withNormals(smooth(s,4)),w:[.95,1.15,.95],bias:0}));
 if(b==='arch1'){const O=archOutline(AR.arch1.big),a=AR.arch1.big,h=a.bot-a.top,P=q=>withNormals(smooth(q,10));
  return{columns:[{pts:P([[a.x0+18,a.top+8],[a.x0-6,a.top+h*.14],[a.x0-12,a.top+h*.42],[a.x0-14,FLOOR-70],[a.x0-6,FLOOR-18],[a.x0+22,FLOOR-8]]),w:[1,1.3,1.45,1.6,1.9,1.7],bias:0},{pts:P([[a.x1+6,a.top+h*.5],[a.x1+12,a.top+h*.68],[a.x1+10,FLOOR-34],[a.x1-14,FLOOR-8]]),w:[1,1.4,1.8,1.7],bias:0}],corner:[{pts:sub(O,0,.62),w:[2.2,1.8,1.4,.95],bias:.35}],sides:[{pts:sub(O,0,.3),w:[2.2,1.6,1],bias:.35},{pts:sub(O,.6,.88),w:[1,1.5,1],bias:.35}],base:[{pts:sub(O,0,.16),w:[2.4,1.6],bias:.3},{pts:sub(O,.84,1),w:[1.6,2.4],bias:.3}],full:[{pts:O,w:[2.1,1.5,1.25,1.5,2.1],bias:.3}]}[k]}
 if(b==='arch2'){const O=archOutline(AR.arch2.big),Q=archOutline(AR.arch2.small);
  return{corner:[{pts:sub(O,0,.6),w:[2.2,1.8,1.35,.95],bias:.35},{pts:sub(Q,.8,1),w:[1,2.2],bias:.35}],sides:[{pts:sub(O,.18,.48),w:[1,1.6,1],bias:.35},{pts:sub(Q,.7,1),w:[1,2.3],bias:.35}],base:[{pts:sub(O,0,.17),w:[2.4,1.6],bias:.3},{pts:sub(Q,.82,1),w:[1.6,2.3],bias:.3}],full:[{pts:sub(O,0,.74),w:[2.1,1.4,1.15,1.3,.9],bias:.3},{pts:sub(Q,.84,1),w:[1.3,2.3],bias:.3}]}[k]}
 if(b==='ring'){const{cx,cy,r}=RING,P=q=>withNormals(smooth(q,10));return{cascade:[{pts:ringArc(150,282),w:[1.9,1.6,1.35,1.1,.85],bias:.1},{pts:P([[cx+r*Math.cos(2.62),cy+r*Math.sin(2.62)],[cx-r*1.0,FLOOR-70],[cx-r*.9,FLOOR-16],[cx-r*.45,FLOOR-10]]),w:[1.6,1.9,2.2,1.5],bias:0}],bottom:[{pts:ringArc(18,162),w:[1,2.3,2.6,2.3,1],bias:.15}],side:[{pts:ringArc(105,250),w:[1,2.2,2.2,1],bias:.15}],crescent:[{pts:ringArc(60,250),w:[1,2.4,2.6,2,1],bias:.15}],full:[{pts:ringArc(0,360),w:[2,2,2,2],bias:.15}]}[k]}
 if(b==='door'){const D=DOOR,P=q=>withNormals(smooth(q,10));
  if(k==='organic')return[{pts:P([[D.x0-4,FLOOR-8],[D.x0-8,D.top+120],[D.x0-2,D.top+20],[D.x0+40,D.top-8],[200,D.top-10],[D.x1-40,D.top-8],[D.x1+2,D.top+20],[D.x1+8,D.top+120],[D.x1+4,FLOOR-8]]),w:[1.7,1.3,1.25,1.2,1.15,1.2,1.25,1.3,1.7],bias:0}];
  if(k==='corners')return[{pts:P([[D.x0-6,D.top+120],[D.x0-4,D.top+14],[D.x0+40,D.top-8],[D.x0+86,D.top-6]]),w:[1,1.6,1.5,1],bias:0},{pts:P([[D.x1+6,D.top+120],[D.x1+4,D.top+14],[D.x1-40,D.top-8],[D.x1-86,D.top-6]]),w:[1,1.6,1.5,1],bias:0},{pts:P([[D.x0-30,FLOOR-10],[D.x0,FLOOR-40],[D.x0+26,FLOOR-10]]),w:[1.4,1.8,1.4],bias:0},{pts:P([[D.x1+30,FLOOR-10],[D.x1,FLOOR-40],[D.x1-26,FLOOR-10]]),w:[1.4,1.8,1.4],bias:0}];
  return[]}
 if(b==='pillars')return[];
 if(b==='mirror'){const M=mirrorGeom(st),h=M.bot-M.top,P=q=>withNormals(smooth(q,10));
  return{base:[{pts:P([[M.x1-34,FLOOR-30],[M.x1+2,FLOOR-30],[M.x1+16,FLOOR-10],[M.x1-46,FLOOR-8]]),w:[1.3,1.8,1.8,1.3],bias:0}],
   side:[{pts:P([[M.x1+2,M.top+h*.3],[M.x1+8,M.top+h*.55],[M.x1+8,FLOOR-50],[M.x1-12,FLOOR-10]]),w:[1,1.25,1.6,1.9],bias:0}],
   corner:[{pts:P([[M.x0+6,M.top+h*.2],[M.x0+14,M.top+14],[M.x0+46,M.top-4]]),w:[1.1,1.5,1.1],bias:0},{pts:P([[M.x1-30,FLOOR-30],[M.x1+6,FLOOR-26],[M.x1+14,FLOOR-8],[M.x1-46,FLOOR-8]]),w:[1.3,1.8,1.8,1.3],bias:0}]}[k]}
 if(b==='sign'){const B=board(st),L=B.x,R=B.x+B.w,T=B.y,Bo=B.y+B.h,P=a=>withNormals(smooth(a,10));
  if(st.orient==='landscape'){
   return{cascade:[{pts:P([[R-40,T-6],[R+8,T+18],[R+18,T+70],[R+4,Bo+10],[R-60,Bo+56],[L+30,FLOOR-30],[L-6,FLOOR-6]]),w:[1,1.2,1.2,1.1,1.3,1.5,1.6],bias:0}],
    corners:[{pts:P([[L-16,T+26],[L-6,T-10],[L+34,T-26],[L+78,T-16]]),w:[1.2,1.6,1.5,1]},{pts:P([[R-44,FLOOR-60],[R+6,FLOOR-36],[R+28,FLOOR-8],[R-22,FLOOR-4]]),w:[1.2,1.6,1.8,1.3],bias:0}],
    pool:[{pts:P([[R-30,T-8],[R+14,T+30],[R+16,Bo],[R+24,FLOOR-30],[R+10,FLOOR-6]]),w:[1.1,1.2,1.1,1.5,1.6],bias:0},{pts:P([[L-10,FLOOR-6],[L+18,FLOOR-34],[L+70,FLOOR-22]]),w:[1.5,1.6,1.1],bias:0}],
    frame:[{pts:P([[L+10,T+40],[L+40,T-6],[200,T-24],[R-40,T-6],[R-10,T+40]]),w:[1.2,1.1,1,1.1,1.2],bias:0},{pts:P([[L-6,FLOOR-6],[L+40,FLOOR-30],[200,FLOOR-14],[R-40,FLOOR-30],[R+6,FLOOR-6]]),w:[1.5,1.6,1.1,1.6,1.5],bias:0}]}[k]}
  return{cascade:[{pts:P([[R-40,T-26],[R+8,T-6],[R+28,T+56],[R+30,T+132],[R+14,Bo+6],[L+64,Bo+50],[L+6,FLOOR-40],[L+30,FLOOR-8],[R-10,FLOOR-10]]),w:[1,1.12,1.02,.98,1.12,1.4,1.6,1.7,1.4],bias:0}],
   corners:[{pts:P([[L-14,T+60],[L-8,T+4],[L+30,T-22],[L+80,T-14]]),w:[1.2,1.7,1.6,1.1],bias:0},{pts:P([[R-26,FLOOR-74],[R+12,FLOOR-44],[R+24,FLOOR-10],[R-28,FLOOR-6]]),w:[1.2,1.6,1.8,1.3],bias:0}],
   pool:[{pts:P([[R-30,T-20],[R+16,T+14],[R+30,T+96],[R+28,Bo-10],[R+30,FLOOR-44],[R+12,FLOOR-10]]),w:[1.1,1.2,1,1,1.5,1.7],bias:0},{pts:P([[L-20,FLOOR-10],[L+4,FLOOR-52],[L+62,FLOOR-30],[L+112,FLOOR-10]]),w:[1.6,1.7,1.5,1.1]}],
   frame:[{pts:P([[L+6,T+36],[L+26,T-10],[200,T-30],[R-26,T-10],[R-6,T+36]]),w:[1.2,1.15,1,1.15,1.2],bias:0},{pts:P([[L-20,FLOOR-8],[L+20,FLOOR-40],[200,FLOOR-16],[R-20,FLOOR-40],[R+20,FLOOR-8]]),w:[1.5,1.6,1.1,1.6,1.5],bias:0}]}[k]}
 return[]}

/* ---------- garland generator ---------- */
const SIZES=[[18,'18″'],[12,'12″'],[10,'10″'],[5,'5″']];
function resample(pts,step=3){const o=[pts[0]];let acc=0;
 for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);if(d===0)continue;let t=step-acc;
  while(t<=d){const u=t/d;o.push([a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u,a[3]+(b[3]-a[3])*u]);t+=step}acc=(acc+d)%step}
 return o.map(q=>{const l=Math.hypot(q[2],q[3])||1;return[q[0],q[1],q[2]/l,q[3]/l]})}
function prof(w,u){if(w.length===1)return w[0];const x=u*(w.length-1),i=Math.min(w.length-2,Math.floor(x)),f=x-i;return w[i]*(1-f)+w[i+1]*f}
let GEN={key:'',val:null};
const GCACHE=new Map();
// classic (structured) balloon work for businesses: layers of 4 x 10" balloons, each layer turned 45°, so 2 colours form a spiral
function isClassic(st){return st.base==='pillars'||(st.base==='door'&&st.style.door==='spiral')}
function classicGarland(st){const ppm=PPM[st.base],rad=i=>i*.0254*ppm/2,r=rad(10),NQ=st.cols.length===3?3:4,Rq=r*(NQ===3?.8:.95),step=r*(NQ===3?1.3:1.42),out=[],sty=st.style[st.base],nc=Math.max(1,st.cols.length),R=rnd(hash('cl'+st.seed+st.base+sty));
 const paths=st.base==='pillars'?PILLARX.map(x=>[[x,FLOOR-r],[x,FLOOR-st.biz.h*ppm+r*.6]]):[[[DOOR.x0,FLOOR-r],[DOOR.x0,DOOR.top],[DOOR.x1,DOOR.top],[DOOR.x1,FLOOR-r]]];
 for(const pth of paths){const segs=[];for(let i=0;i<pth.length-1;i++){const a=pth[i],b=pth[i+1];segs.push([a,b,Math.hypot(b[0]-a[0],b[1]-a[1])])}
  const total=segs.reduce((a,q)=>a+q[2],0),n=Math.max(2,Math.round(total/step));
  for(let j=0;j<=n;j++){let d=j*total/n,k=0;while(k<segs.length-1&&d>segs[k][2]){d-=segs[k][2];k++}const[a,b,L]=segs[k],tx=(b[0]-a[0])/L,ty=(b[1]-a[1])/L,nx=-ty,ny=tx,cx=a[0]+tx*d,cy=a[1]+ty*d;
   for(let q=0;q<NQ;q++){const ang=j*Math.PI/NQ+q*2*Math.PI/NQ,c=Math.cos(ang),sn=Math.sin(ang),ci=sty==='stripes'?Math.floor(j/2)%nc:sty==='mixed'?Math.floor(R()*nc):q%nc;
    out.push({x:cx+nx*c*Rq,y:Math.min(cy+ny*c*Rq,FLOOR-r*.86),r:r*(1+.05*sn),sz:10,z:sn*.9,ci})}}}
 if(st.base==='pillars'&&st.biz.topper){const rt=rad(18);for(const x of PILLARX)out.push({x,y:FLOOR-st.biz.h*ppm-rt*.35,r:rt,sz:18,z:2,ci:nc>1?1:0})}
 out.sort((a,b)=>a.z-b.z);const cnt={18:0,12:0,10:0,5:0};out.forEach(b=>cnt[b.sz]++);return{list:out,cnt,r5:rad(5),r10:r,r12:rad(12)}}
/* Balloons drawn with a finger, packed the way the ready garlands are: every balloon snug against its
   neighbours, big ones first, small ones in the holes, clusters on top. The line is finished piece by
   piece, so what is already there stays where it is while the line grows, and it settles against what
   was there before (other lines and the ready garland). The first point may carry the thickness. */
const DRAWN=new Map();
function drawStroke(s,si,st,before,pre){
 const ppm=PPM[st.base],rad=i=>i*.0254*ppm/2,r18=rad(18),r12=rad(12),r10=rad(10),r5=rad(5),size=s[0][2]||1,thin=size<.8,wide=size>1.2,H=thin?r10*1.12:wide?r12*2.1:r12*1.42,KO=keepOuts(st),inKO=(x,y)=>KO.some(k=>x>k.x0&&x<k.x1&&y>k.y0&&y<k.y1);
 const P=resample(withNormals(smooth(s.map(p=>[p[0],p[1]]),4))),L=Math.max(8,Math.round(H*1.5/3)),n=P.length,out=[];let k=0,sig='';
 const G=3;
 for(let c=0;c*L<n;c++){
  const a=c*L,z=Math.min(n,a+L),last=z>=n,seg=P.slice(a,z).map(q=>[q[0]|0,q[1]|0]);
  // the last piece is still growing: remembered only once the line has gone past it
  for(const q of seg)sig+=(q[0]|0)+','+(q[1]|0)+';';
  const key=hash(pre+sig)+':'+sig.length+(last?'e':'')+si;let piece=DRAWN.get(key);
  if(!piece){piece=[];
   const R=rnd(hash('pack'+st.seed+'|'+si+'|'+c+'|'+(seg[0][0]|0)+','+(seg[0][1]|0))),cand=new Map();
   for(let i=0;i<seg.length;i+=2){const q=seg[i],g=a+i,h=H*Math.min(1,.66+g*3/(H*2.6))*(last?Math.min(1,.7+(n-g)*3/(H*3)):1);
    for(let y=Math.floor((q[1]-h)/G)*G;y<=q[1]+h;y+=G)for(let x=Math.floor((q[0]-h)/G)*G;x<=q[0]+h;x+=G){const d=Math.hypot(x-q[0],y-q[1]);if(d>h||y>FLOOR-3||inKO(x,y))continue;const kk=x*1000+y,o=cand.get(kk),av=h-d;if(!o||av>o[2])cand.set(kk,[x,y,av,h])}}
   const C=[...cand.values()],N=C.length,FR=new Float32Array(N).fill(1e9),CAP=new Float32Array(N);
   for(let j=0;j<N;j++)CAP[j]=Math.min(C[j][2]/.42+1,(FLOOR-C[j][1])/.88);
   const upd=(b,f)=>{for(let j=0;j<N;j++){const e=Math.hypot(C[j][0]-b.x,C[j][1]-b.y)-b.r*f;if(e<FR[j])FR[j]=e}};
   // the ready garland gives way a little, so drawing over it still adds something
   for(const b of before)if(b.cl==null)upd(b,b.own?(b.sz===5?.9:.56):.42);
   for(const b of out)if(b.cl==null)upd(b,b.sz===5?.95:.56);
   const put=(x,y,r,sz,zz,cl)=>{const b={x,y:Math.min(y,FLOOR-r*.86),r,sz,z:zz,cl,cu:R(),own:1};piece.push(b);return b};
   const szs=wide?[r18,r12,r10]:thin?[r10,r10*.86]:[r12,r10];
   for(let it=0;it<90&&N;it++){const u=R();let want=wide?(u<.16?0:u<.7?1:2):thin?(u<.6?0:1):(u<.6?0:1),ok=-1,r=0;
    for(;want<szs.length;want++){const tr=szs[want];let best=1e9;for(let j=0;j<N;j++){const m=Math.min(FR[j],CAP[j]);if(m>=tr&&m-tr<best)best=m-tr}if(best>=1e9)continue;
     const pool=[];for(let j=0;j<N;j++){const m=Math.min(FR[j],CAP[j]);if(m>=tr&&m-tr<=best+tr*.3)pool.push(j)}ok=pool[Math.floor(R()*pool.length)];r=tr;break}
    if(ok<0)break;const T=C[ok][2]/C[ok][3],b=put(C[ok][0],C[ok][1],r*(.97+R()*.06),r===r18?18:r===r12?12:10,.1+R()*.7+T*.3-(r===r18?.25:0));upd(b,.56)}
   // every hole gets a small one, tucked behind
   const thr=r5*.5;for(let it=0;it<90&&N;it++){let bi=-1,bf=thr;for(let j=0;j<N;j++){const m=Math.min(FR[j],CAP[j]*1.2);if(m>bf){bf=m;bi=j}}if(bi<0)break;const big=!thin&&bf>=r10*.6,b=put(C[bi][0],C[bi][1],big?r10*.94:r5*(bf<r5*.7?.86:1),big?10:5,(big?-.6:-.45)-R()*.25);upd(b,big?.56:.95)}
   // now and then a little cluster sits on top
   const hosts=piece.filter(b=>b.sz>=10);if(!thin&&!last&&c%2===1&&hosts.length){const w=hosts[Math.floor(R()*hosts.length)],an=R()*Math.PI*2,cx=w.x+Math.cos(an)*w.r*.6,cy=w.y+Math.sin(an)*w.r*.6,m=R()<.35?4:3;if(cy<FLOOR-r5*1.6&&!inKO(cx,cy))for(let q=0;q<m;q++){const th=an+q*Math.PI*2/m,e=m===4?r5*1.15:r5*1.02;put(cx+Math.cos(th)*e,cy+Math.sin(th)*e,r5*(.95+R()*.1),5,1.4+q*.02,'d'+si+'-'+c)}}
   if(DRAWN.size>500)DRAWN.clear();DRAWN.set(key,piece)}
  for(const b of piece)out.push({...b,n:10000+si*1000+k++})}
 return out}
const gone=(b,rub,si)=>rub.some(e=>(si<0?e[4]:si<e[3])&&Math.hypot(b.x-e[0],b.y-e[1])<e[2]+b.r*.35);
function garland(st=S){const own=(st.strokes[st.base]||[]).filter(s=>s.length>1),rub=(st.rub&&st.rub[st.base])||[],freeOnly=st.style[st.base]==='free',base=packed(st);
 if(!own.length&&!rub.length)return base;
 // what a line settles against is what could be seen when it was drawn: a place that was rubbed out is free again
 let k0=[st.base,st.seed,st.orient,JSON.stringify(keepOuts(st)),st.style[st.base],st.dens].join('|'),list=[];
 own.forEach((s,si)=>{const then=rub.filter(e=>e[3]<=si),seen=base.list.map((b,i)=>({...b,n:i,own:0})).filter(b=>!gone(b,then,-1)).concat(list.filter(b=>!gone(b,then,Math.floor((b.n-10000)/1000))));
  const pre=k0+JSON.stringify(then);list=list.concat(drawStroke(s,si,st,seen,pre));k0+='/'+s.length+':'+hash(JSON.stringify(s))});
 const out=base.list.map((b,i)=>({...b,n:i})).filter(b=>!gone(b,rub,-1)).concat(list.filter(b=>!gone(b,rub,Math.floor((b.n-10000)/1000)))).sort((a,b)=>a.z-b.z);
 const cnt={18:0,12:0,10:0,5:0};out.forEach(b=>cnt[b.sz]++);return{...base,list:out,cnt}}
function packed(st=S){const key=JSON.stringify([st.base,st.style[st.base],st.orient,st.dens,st.seed,isBiz(st.base)?[st.biz.h,st.biz.topper,st.cols.length]:0,st.base==='ring'?[st.ringBack,hasLines(st.vin),st.vin.pos,st.ringBal]:0,st.base==='arch2'?[hasLines(st.vin2),st.vin2.pos,st.vin2.lines.length]:0,st.neon.on?[st.neon.t,st.neon.sz]:0,st.mirror.side,hasAddon(st)&&st.mirror.bal,st.base==='mirror'?[hasLines(st.mirror),!!st.mirror.l4]:st.base==='sign'?hasLines(st.sign):0]);
 if(GCACHE.has(key))return GCACHE.get(key);
 if(isClassic(st)){const v=classicGarland(st);GCACHE.set(key,v);return v}
 if(st.base==='ring'&&st.ringBal===false){const ppm=PPM.ring,rad=i=>i*.0254*ppm/2,v={list:[],cnt:{18:0,12:0,10:0,5:0},r5:rad(5),r10:rad(10),r12:rad(12)};GCACHE.set(key,v);return v}
 const ppm=PPM[st.base],rad=i=>i*.0254*ppm/2,r18=rad(18),r12=rad(12),r10=rad(10),r5=rad(5),D=r12*2,dk=st.dens,R=rnd(hash(key)),out=[];
 const gw={light:.79,full:.91,lush:1.02}[dk],KO=keepOuts(st),inKO=(x,y)=>KO.some(k=>x>k.x0&&x<k.x1&&y>k.y0&&y<k.y1);
 const push=(x,y,r,sz,z,cl)=>{const b={x,y,r,sz,z,cl};out.push(b);return b};
 // 1. candidate points inside the garland "tube" (spine ± width/2); a = distance to the tube edge
 const G=3,cand=new Map();let totalL=0;
 for(const sp of spines(st)){if(!sp||sp.pts.length<2)continue;const P=resample(sp.pts),n=P.length,bias=sp.bias||0;totalL+=n*3;
  for(let i=0;i<n;i+=2){const q=P[i],W=prof(sp.w,i/(n-1))*D*gw,h=W/2,cx=q[0]+q[2]*bias*h,cy=q[1]+q[3]*bias*h;
   for(let y=Math.floor((cy-h)/G)*G;y<=cy+h;y+=G)for(let x=Math.floor((cx-h)/G)*G;x<=cx+h;x+=G){const d=Math.hypot(x-cx,y-cy);if(d>h||y>FLOOR-3||inKO(x,y))continue;
    const k=x*1000+y,c=cand.get(k),av=h-d;if(!c)cand.set(k,[x,y,av,h]);else if(av>c[2]){c[2]=av;c[3]=h}}}}
 const C=[...cand.values()],N=C.length,X=new Float32Array(N),Y=new Float32Array(N),FR=new Float32Array(N),CAP=new Float32Array(N),T=new Float32Array(N);
 for(let j=0;j<N;j++){const[x,y,av,h]=C[j];X[j]=x;Y[j]=y;FR[j]=1e9;CAP[j]=Math.min(av/.4+1,(FLOOR-y)/.88);T[j]=av/Math.max(h,1)}
 const room=j=>Math.min(FR[j],CAP[j]);
 const upd=b=>{const k=b.sz===5?.95:.56;for(let j=0;j<N;j++){const f=Math.hypot(X[j]-b.x,Y[j]-b.y)-b.r*k;if(f<FR[j])FR[j]=f}};
 // 2. main body: mostly 12" and 10", an 18" only where the garland is wide; each one snug against the others
 const p18={light:.05,full:.09,lush:.14}[dk];
 for(let it=0;it<500&&N;it++){const u=R();let want=u<p18?r18:u<p18+.56?r12:r10,szs=[r18,r12,r10];let ok=-1,r=0;
  for(const tr of szs.slice(szs.indexOf(want))){let best=1e9;for(let j=0;j<N;j++){const m=room(j);if(m>=tr&&m-tr<best)best=m-tr}if(best>=1e9)continue;
   const lim=best+tr*.35,pool=[];for(let j=0;j<N;j++){const m=room(j);if(m>=tr&&m-tr<=lim)pool.push(j)}ok=pool[Math.floor(R()*pool.length)];r=tr;break}
  if(ok<0)break;const sz=r===r18?18:r===r12?12:10;
  const b=push(X[ok],Y[ok],r*(.97+R()*.06),sz,R()*.8-.35+T[ok]*.3-(sz===18?.25:0));upd(b)}
 // 3. 5" balloons fill every remaining hole (tucked behind, so they read as depth)
 const thr=r5*{light:.66,full:.57,lush:.5}[dk];
 for(let it=0;it<500&&N;it++){let bi=-1,bf=thr;for(let j=0;j<N;j++){const m=Math.min(FR[j],CAP[j]*1.2);if(m>bf){bf=m;bi=j}}if(bi<0)break;
  const big=bf>=r10*.6;const b=push(X[bi],Y[bi],big?r10:r5*(bf<r5*.7?.85:1),big?10:5,(big?-.75:-.6)-R()*.2);upd(b)}
 // 4. accent clusters: 3-4 small balloons grouped together on the surface (like the gold chrome clusters)
 const nCl=Math.round(totalL/D*{light:.16,full:.24,lush:.32}[dk]);const hosts=out.filter(b=>b.sz>=10);let cl=0;
 for(let t=0;t<nCl*6&&cl<nCl&&hosts.length;t++){const h=hosts[Math.floor(R()*hosts.length)],a=R()*Math.PI*2,cx=h.x+Math.cos(a)*h.r*.62,cy=h.y+Math.sin(a)*h.r*.62;
  if(cy>FLOOR-r5*1.6||inKO(cx,cy))continue;if(out.some(b=>b.cl!=null&&Math.hypot(b.x-cx,b.y-cy)<r5*5))continue;
  const k=R()<.35?4:3,a0=R()*Math.PI*2;for(let i=0;i<k;i++){const th=a0+i*Math.PI*2/k,d=k===4?r5*1.15:r5*1.02;push(cx+Math.cos(th)*d,cy+Math.sin(th)*d,r5*(.95+R()*.1),5,.9+i*.02+R()*.05,cl)}cl++}
 for(const b of out)b.y=Math.min(b.y,FLOOR-b.r*.86);
 out.sort((a,b)=>a.z-b.z);
 const cnt={18:0,12:0,10:0,5:0};out.forEach(b=>cnt[b.sz]++);
 const val={list:out,cnt,r5,r10,r12};if(GCACHE.size>40)GCACHE.delete(GCACHE.keys().next().value);GCACHE.set(key,val);return val}
function colourOf(at,b,st=S){const c=st.cols,i=b.n??at;if(!c.length)return'#EEE';if(b.cu!=null&&b.cl==null){const w=c.map((_,k)=>k===0?.42:k===1?.32:.26/Math.max(1,c.length-2));let u=b.cu*w.reduce((a,x)=>a+x,0);for(let k=0;k<c.length;k++){u-=w[k];if(u<=0)return c[k]}return c[0]}if(b.ci!=null)return c[b.ci%c.length];if(b.cl!=null){const Q=rnd(hash('cl'+st.seed+'|'+b.cl+c.join())),met=c.filter(x=>METAL.includes(x));if(met.length)return met[Math.floor(Q()*met.length)];return c.length>1&&Q()<.6?c[c.length-1]:c[Math.floor(Q()*c.length)]}const R=rnd(hash(st.seed+'|'+i+'|'+c.join()));const w=c.map((_,k)=>k===0?.42:k===1?.32:.26/Math.max(1,c.length-2));
 let u=R()*w.reduce((a,x)=>a+x,0);if(b.sz===5&&c.length>1&&R()<.55)return c[c.length-1];for(let k=0;k<c.length;k++){u-=w[k];if(u<=0)return c[k]}return c[0]}

/* ---------- SVG renderer ---------- */
function balloonGrad(id,c,dark){const m=METAL.includes(c),k=dark?-.12:0,L=lum(c);
 if(m)return`<radialGradient id="${id}" cx="44%" cy="40%" r="64%" fx="32%" fy="24%"><stop offset="0" stop-color="#fff"/><stop offset=".13" stop-color="${shade(c,.7)}"/><stop offset=".36" stop-color="${shade(c,.12+k)}"/><stop offset=".62" stop-color="${shade(c,-.3+k)}"/><stop offset=".82" stop-color="${shade(c,.22+k)}"/><stop offset="1" stop-color="${shade(c,-.34+k)}"/></radialGradient>`;
 return`<radialGradient id="${id}" cx="44%" cy="40%" r="62%" fx="31%" fy="23%"><stop offset="0" stop-color="${shade(c,.92)}"/><stop offset=".1" stop-color="${shade(c,.62)}"/><stop offset=".26" stop-color="${shade(c,L>.8?.3:.14+k)}"/><stop offset=".6" stop-color="${shade(c,k)}"/><stop offset=".9" stop-color="${shade(c,(L>.8?-.12:-.2)+k)}"/><stop offset="1" stop-color="${shade(c,(L>.8?-.05:-.08)+k)}"/></radialGradient>`}
function roseSvg(x,y,r,c,rot){const L=lum(c)>.86,d=shade(c,L?-.1:-.14),dd=shade(c,L?-.17:-.26),e=shade(c,L?-.26:-.4),l=shade(c,.3),q=(n,R,rr,f,a0)=>{let o='';for(let i=0;i<n;i++){const a=(a0+i*360/n)*Math.PI/180;o+=`<circle cx="${f1(Math.cos(a)*R)}" cy="${f1(Math.sin(a)*R)}" r="${f1(rr)}" fill="${f}"/>`}return o};
 return`<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot|0})">`+q(6,r*.56,r*.47,dd,0)+q(6,r*.53,r*.44,d,4)+q(5,r*.34,r*.42,dd,40)+q(5,r*.31,r*.4,c,44)+`<circle r="${f1(r*.4)}" fill="${dd}"/><circle cx="${f1(-r*.03)}" cy="${f1(-r*.04)}" r="${f1(r*.35)}" fill="${l}"/><path d="M${f1(-r*.2)} ${f1(r*.04)}a${f1(r*.2)} ${f1(r*.2)} 0 1 1 ${f1(r*.31)} ${f1(r*.1)}M${f1(r*.05)} ${f1(-r*.02)}a${f1(r*.1)} ${f1(r*.1)} 0 1 0 ${f1(-r*.05)} ${f1(r*.12)}" fill="none" stroke="${e}" stroke-width="${f1(Math.max(.5,r*.075))}" stroke-linecap="round" opacity=".75"/></g>`}
function leafSvg(x,y,a,l,c='#8FA47F'){return`<path d="M0 0 Q${f1(l*.5)} ${f1(-l*.36)} ${f1(l)} 0 Q${f1(l*.5)} ${f1(l*.36)} 0 0Z" fill="${c}" transform="translate(${f1(x)} ${f1(y)}) rotate(${a|0})"/>`}
function fitSize(text,family,maxW,maxS,weight=400,ls=0){if(!text)return maxS;const c=fitSize.c||(fitSize.c=document.createElement('canvas').getContext('2d'));let s=maxS;
 for(let i=0;i<40;i++){c.font=`${weight} ${s}px "${family}"`;const w=c.measureText(text).width+ls*s*text.length;if(w<=maxW)break;s*=.94}return s}
// ordinal endings are drawn small and raised next to the number: 18ᵗʰ, 12ᵗᶦ, 21ᵛᶦ, 18ᵗᶦᵒᵗ
const ORD_RE=/(\d+)(?:-(виот|риот|миот|тиот|ви|ри|ми|ти)|(st|nd|rd|th))(?![\p{L}])/u;
function ordMeasure(t){return t.replace(ORD_RE,(m,n,a,b)=>n+'x'.repeat(Math.ceil((a||b).length*.5)))}
function richLine(t,sz,big,font){const m=ORD_RE.exec(t);if(!m)return esc(t);const suf=m[2]||m[3],pre=t.slice(0,m.index),post=t.slice(m.index+m[0].length);
 const scr=big&&(S.txt&&S.txt.sup)!=='plain',ff=scr?(['script','hand'].includes(font)?FONTS[font][0]:'Great Vibes'):'Cormorant Garamond',fs=sz*(big?(scr?.5:.4):(scr?.75:.6)),rise=sz*(big?.42:.32);
 return `${esc(pre)}<tspan>${esc(m[1])}</tspan><tspan font-family="${ff}" font-style="normal" font-weight="${scr?400:600}" font-size="${f1(fs)}" dy="${f1(-rise)}" letter-spacing="0">${esc(suf)}</tspan>${post?`<tspan dy="${f1(rise)}">${esc(post)}</tspan>`:''}`}
// renders an ordered list of lines (each with a kind) centred on (cx,yc), fitted to width W; R = max sizes per kind
function linesSvg(lines,cx,yc,W,font,col,R,shadow){const fam=FONTS[font][0],up=font==='serif',wtN=font==='modern'?700:font==='serif'?600:400;
 const L=lines.filter(l=>l.t&&l.t.trim()).map(l=>{const k=l.k;let f='Cormorant Garamond',w=600,ls=0,it=false,t=l.t.trim(),sz;
  if(k==='name'){f=fam;w=wtN;if(up){t=t.toUpperCase();ls=.06}sz=fitSize(t,f,W,up?R.name*.64:R.name,w,ls)}
  else if(k==='big')sz=fitSize(ordMeasure(t),f,W,R.big,600);
  else if(k==='italic'){w=500;it=true;sz=fitSize(ordMeasure(t),f,W,R.italic,500)}
  else if(k==='date'){ls=.12;sz=fitSize(t,f,W,R.date,600,ls)}
  else{ls=.07;sz=fitSize(ordMeasure(t),f,W,R.small,600,ls)}
  return{t,f,w,ls,it,sz,k,ln:k==='big'||/\d/.test(t),h:k==='name'?sz*(up?1.3:1.05):k==='big'?sz*.98:sz*1.65}});
 const total=L.reduce((a,l)=>a+l.h,0);let y=yc-total/2,s='';
 for(const l of L){const by=y+l.h*(l.k==='name'?.8:l.k==='big'?.84:.7);y+=l.h;const at=`${l.ln?'style="font-variant-numeric:lining-nums" ':''}text-anchor="middle" font-family="${l.f}" font-weight="${l.w}" font-size="${f1(l.sz)}"${l.it?' font-style="italic"':''}${l.ls?` letter-spacing="${f1(l.ls*l.sz)}"`:''}`;
  const inner=richLine(l.t,l.sz,l.k==='big',font);if(shadow)s+=`<text x="${f1(cx+.8)}" y="${f1(by+1)}" ${at} fill="#000" opacity=".25">${inner}</text>`;
  s+=`<text x="${f1(cx)}" y="${f1(by)}" ${at} fill="${fillFor(col)}">${inner}</text>`}
 return{s:s&&`<g data-p="text">${s}</g>`,total}}
function autoInk(bg){return lum(bg)<.45?'#FFFFFF':'#3A2E2A'}
function textCol(sel,bg){return sel==='auto'?autoInk(bg):sel}
function fillFor(c){return c==='#C9A36A'?'url(#goldtxt)':c}

// ---------- the room: one warm neutral wall, a softly lit floor ----------
export const WALLS=['#EDE4D9','#F6F1EA','#E3D8CB','#EEE0DA','#E1E4D9','#DFE4E8','#D9CABB'];
const inkOf=st=>st.scene==='night'?'#33241F':st.wall||WALLS[0];
export const wallOf=st=>st.scene==='garden'&&!isBiz(st.base)?'#E6EAE4':inkOf(st);
export const floorOf=st=>st.scene==='garden'&&!isBiz(st.base)?'#C3CBB0':st.scene==='night'?'#473229':isBiz(st.base)?shade(wallOf(st),-.16):shade(wallOf(st),-.085);
function sceneBack(st){const w=wallOf(st),f=floorOf(st),X=-1400,W=3200;
 let s=`<rect x="${X}" y="-1600" width="${W}" height="${FLOOR+1600}" fill="${w}"/>`;
 const glow=(o)=>`<radialGradient id="glow"><stop offset="0" stop-color="#fff" stop-opacity="${o}"/><stop offset=".55" stop-color="#fff" stop-opacity="${o*.45}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><ellipse cx="200" cy="230" rx="330" ry="330" fill="url(#glow)"/>`;
 if(isBiz(st.base))s+=shopfront(st,w);
 else if(st.scene==='garden'){
  s+=glow(.5)+`<path d="M${X} 372C-300 344-60 352 90 366S330 344 480 360 900 344 ${X+W} 368V${FLOOR+4}H${X}Z" fill="#D3DAC6"/><path d="M${X} 398C-260 372-40 378 120 392S360 374 520 388 940 376 ${X+W} 396V${FLOOR+4}H${X}Z" fill="#C6CFB5"/>`}
 else if(st.scene==='night')s+=glow(.13);
 else s+=glow(lum(w)>.8?.75:.55);
 s+=`<rect x="${X}" y="${FLOOR-12}" width="${W}" height="1200" fill="${f}"/><ellipse cx="200" cy="${FLOOR+12}" rx="214" ry="19" fill="#fff" opacity="${st.scene==='night'?.07:.3}"/>`;
 return s}
// a small paper shop for the business sets: awning, windows and a door
function shopfront(st,w){const a='#B79F8C',b='#FFFDF9',wd=shade(w,-.2),gl=shade(w,.62);let s='';
 const win=(x,W2)=>`<rect x="${x}" y="150" width="${W2}" height="${FLOOR-200}" rx="10" fill="${gl}"/><path d="M${x+14} ${FLOOR-70}L${x+64} 164h26L${x+22} ${FLOOR-58}z" fill="#fff" opacity=".55"/><rect x="${x}" y="150" width="${W2}" height="${FLOOR-200}" rx="10" fill="none" stroke="${b}" stroke-width="7"/><rect x="${x-8}" y="${FLOOR-54}" width="${W2+16}" height="12" rx="4" fill="${b}"/>`;
 for(const[x,W2]of[[-430,190],[-206,250],[356,250],[640,190]])s+=win(x,W2);
 s+=`<rect x="128" y="126" width="144" height="${FLOOR-126}" fill="${b}"/><rect x="137" y="135" width="126" height="${FLOOR-135}" fill="${gl}"/><path d="M147 ${FLOOR-60}L186 141h20L152 ${FLOOR-40}z" fill="#fff" opacity=".6"/><path d="M200 135V${FLOOR}" stroke="${b}" stroke-width="6"/><rect x="186" y="280" width="5" height="44" rx="2.5" fill="#C9A36A"/><rect x="209" y="280" width="5" height="44" rx="2.5" fill="#C9A36A"/>`;
 // the awning
 const n=34,x0=-480,q=40;let up='',sc='';for(let i=0;i<n;i++){const x=x0+i*q,c=i%2?b:a;up+=`<rect x="${x}" y="22" width="${q+.6}" height="56" fill="${c}"/>`;sc+=`<path d="M${x} 77h${q}v4a${q/2} ${q/2} 0 0 1 ${-q} 0z" fill="${i%2?b:shade(a,-.07)}"/>`}
 s+=`<rect x="${x0}" y="78" width="${n*q}" height="34" fill="${wd}" opacity=".32"/>`+up+sc+`<rect x="${x0}" y="16" width="${n*q}" height="9" fill="${shade(a,-.16)}"/>`;
 return s}
function floorShadow(cx,w){return`<ellipse cx="${cx}" cy="${FLOOR+4}" rx="${w}" ry="10" fill="url(#shadow)"/>`}
function archD(a){const r=(a.x1-a.x0)/2,cy=a.top+r;return`M${a.x0} ${a.bot}V${cy}A${r} ${r} 0 0 1 ${a.x1} ${cy}V${a.bot}Z`}
function band(pts,w){const P=withNormals(smooth(pts,8)),n=P.length;const L=P.map((q,i)=>{const t=i/(n-1),ww=w*(.5+.5*Math.abs(Math.cos(t*Math.PI*1.5+.4)));return[q[0]+q[2]*ww/2,q[1]+q[3]*ww/2,q[0]-q[2]*ww/2,q[1]-q[3]*ww/2]});
 return'M'+L.map(p=>f1(p[0])+' '+f1(p[1])).join(' L')+' L'+L.slice().reverse().map(p=>f1(p[2])+' '+f1(p[3])).join(' L')+'Z'}
// big satin bow with long tails (like a real ribbon tied over the top of a backdrop)
function bandV(pts,w){const P=withNormals(smooth(pts,10)),n=P.length;const E=P.map((q,i)=>{const t=i/(n-1),ww=w*(.38+.62*Math.abs(Math.cos(t*Math.PI*1.25+.35)));return[q[0]+q[2]*ww/2,q[1]+q[3]*ww/2,q[0]-q[2]*ww/2,q[1]-q[3]*ww/2]});
 const a=P[n-1],b=P[n-2],dx=a[0]-b[0],dy=a[1]-b[1],dl=Math.hypot(dx,dy)||1,nx=a[0]-dx/dl*w*.55,ny=a[1]-dy/dl*w*.55;
 return'M'+E.map(p=>f1(p[0])+' '+f1(p[1])).join(' L')+` L${f1(nx)} ${f1(ny)} L`+E.slice().reverse().map(p=>f1(p[2])+' '+f1(p[3])).join(' L')+'Z'}
// big satin bow: two folded loops with visible insides, a wrapped knot and long twisting tails with V-cut ends
function satinBow(cx,cy,k,col,id,tails){const d=shade(col,-.38),m=shade(col,-.16),l=shade(col,.34),xl=shade(col,.55);
 let s=`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${l}"/><stop offset=".35" stop-color="${col}"/><stop offset=".8" stop-color="${m}"/><stop offset="1" stop-color="${d}"/></linearGradient>
 <linearGradient id="${id}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${d}"/><stop offset=".3" stop-color="${m}"/><stop offset=".5" stop-color="${l}"/><stop offset=".7" stop-color="${col}"/><stop offset="1" stop-color="${d}"/></linearGradient>
 <radialGradient id="${id}k" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="${xl}"/><stop offset=".45" stop-color="${col}"/><stop offset="1" stop-color="${d}"/></radialGradient><g filter="url(#bowsh)">`;
 for(const t of tails){s+=`<path d="${bandV(t,25*k)}" fill="url(#${id}t)" stroke="${d}" stroke-width=".6"/>`;const c=withNormals(smooth(t,10));s+=`<path d="M${c.map(q=>f1(q[0]+q[2]*2*k)+' '+f1(q[1]+q[3]*2*k)).join(' L')}" fill="none" stroke="${xl}" stroke-width="${f1(1.6*k)}" opacity=".55"/>`}
 s+=`<g transform="translate(${f1(cx)} ${f1(cy)}) scale(${f1(k)})">`;
 for(const g of[-1,1])s+=`<g transform="scale(${g} 1)">
  <path d="M-4 4 C-20 -28 -62 -54 -92 -40 C-114 -30 -110 6 -90 18 C-66 32 -30 22 -6 8Z" fill="url(#${id})" stroke="${d}" stroke-width=".8"/>
  <path d="M-12 2 C-26 -16 -54 -30 -74 -24 C-86 -19 -84 -3 -74 3 C-56 11 -32 9 -12 3Z" fill="${d}" opacity=".5"/>
  <path d="M-12 2 C-30 -8 -54 -14 -72 -10" fill="none" stroke="${m}" stroke-width="5" opacity=".6"/>
  <path d="M-26 -30 C-48 -46 -76 -48 -96 -34" fill="none" stroke="${xl}" stroke-width="3.2" stroke-linecap="round" opacity=".75"/>
  <path d="M-88 16 C-66 28 -34 20 -12 8" fill="none" stroke="${l}" stroke-width="1.6" opacity=".5"/>
  <path d="M-8 6 C-30 18 -60 22 -86 14" fill="none" stroke="${d}" stroke-width="1.2" opacity=".35"/></g>`;
 s+=`<path d="M-13 -13 Q0 -18 13 -13 Q17 2 13 17 Q0 22 -13 17 Q-17 2 -13 -13Z" fill="url(#${id}k)" stroke="${d}" stroke-width=".8"/><path d="M-6 -12 Q-2 2 -6 16 M6 -12 Q3 2 7 16" fill="none" stroke="${d}" stroke-width="1.1" opacity=".35"/><path d="M-8 -11 Q0 -14 8 -11" fill="none" stroke="${xl}" stroke-width="1.6" opacity=".8"/></g></g>`;return s}
function waterBow(cx,cy,k,c='#E9A8B5'){const c2=shade(c,-.16),c3=shade(c,.32);
 const loop=`M0 0 C-18 -40 -70 -56 -88 -28 C-100 -8 -80 18 -48 16 C-28 14 -10 8 0 0Z`,tail=`M-3 6 C-14 34 -30 66 -50 104 L-36 98 L-30 114 C-16 78 -4 42 4 10Z`;
 let s=`<g filter="url(#wc)" transform="translate(${f1(cx)} ${f1(cy)}) scale(${f1(k)})">`;
 for(const g of[-1,1])s+=`<g transform="scale(${g} 1)"><path d="${tail}" fill="${c}" opacity=".45"/><path d="${tail}" fill="none" stroke="${c2}" stroke-width="2.2" opacity=".35"/><path d="${loop}" fill="${c3}" opacity=".55"/><path d="${loop}" fill="${c}" opacity=".45" transform="translate(-3 2) scale(.94)"/><path d="${loop}" fill="none" stroke="${c2}" stroke-width="2.6" opacity=".45"/><path d="M-8 -2 C-26 -18 -52 -30 -70 -24" fill="none" stroke="${c2}" stroke-width="5" opacity=".28"/><circle cx="-62" cy="-18" r="9" fill="${c2}" opacity=".12"/><path d="M-60 -32 C-44 -42 -24 -34 -12 -18" fill="none" stroke="#fff" stroke-width="3" opacity=".45"/></g>`;
 return s+`<ellipse cx="0" cy="2" rx="11" ry="10" fill="${c2}" opacity=".75"/><ellipse cx="-2" cy="0" rx="5" ry="4" fill="${c3}" opacity=".6"/></g>`}
function branch(x,y,ang,len,f,seed,kind){const R=rnd(seed),ex=x+Math.cos(ang)*len*f,ey=y+Math.sin(ang)*len*f,bx=(x+ex)/2+Math.cos(ang+1.57)*len*f*.14,by=(y+ey)/2+Math.sin(ang+1.57)*len*f*.14;
 let o=`<path d="M${f1(x)} ${f1(y)} Q${f1(bx)} ${f1(by)} ${f1(ex)} ${f1(ey)}" fill="none" stroke="#6F8063" stroke-width="${f1(1.3*f)}" stroke-linecap="round"/>`;const N=kind==='euca'?7:11;
 for(let i=1;i<=N;i++){const t=i/(N+.6),u=1-t,px=u*u*x+2*u*t*bx+t*t*ex,py=u*u*y+2*u*t*by+t*t*ey,tx=2*u*(bx-x)+2*t*(ex-bx),ty=2*u*(by-y)+2*t*(ey-by),ta=Math.atan2(ty,tx),side=i%2?1:-1,sz=(1-t*.55)*f;
  if(kind==='euca'){const r=(6.5+R()*2.5)*sz,ox=px+Math.cos(ta+side*1.4)*r*.7,oy=py+Math.sin(ta+side*1.4)*r*.7,cc=['#A7BBA6','#93AA96','#B8C9B4'][i%3];o+=`<ellipse cx="${f1(ox)}" cy="${f1(oy)}" rx="${f1(r)}" ry="${f1(r*.82)}" fill="${cc}" opacity=".92" transform="rotate(${f1(ta*57.3)} ${f1(ox)} ${f1(oy)})"/><path d="M${f1(px)} ${f1(py)} L${f1(ox)} ${f1(oy)}" stroke="${shade(cc,-.25)}" stroke-width=".6" opacity=".6"/>`}
  else{const L=(13+R()*5)*sz,la=ta+side*(.62+R()*.2),lx=px+Math.cos(la)*L,ly=py+Math.sin(la)*L,cc=['#7E9A6C','#93AD7F','#6B8A5C','#A3B98E'][i%4],nx=-Math.sin(la)*L*.22,ny=Math.cos(la)*L*.22,mx=(px+lx)/2,my=(py+ly)/2;
   o+=`<path d="M${f1(px)} ${f1(py)} Q${f1(mx+nx)} ${f1(my+ny)} ${f1(lx)} ${f1(ly)} Q${f1(mx-nx)} ${f1(my-ny)} ${f1(px)} ${f1(py)}Z" fill="${cc}"/><path d="M${f1(px)} ${f1(py)} Q${f1(mx+nx*.15)} ${f1(my+ny*.15)} ${f1(lx)} ${f1(ly)}" fill="none" stroke="${shade(cc,.3)}" stroke-width=".5" opacity=".8"/><path d="M${f1(px)} ${f1(py)} Q${f1(mx-nx)} ${f1(my-ny)} ${f1(lx)} ${f1(ly)}" fill="none" stroke="${shade(cc,-.25)}" stroke-width=".5" opacity=".7"/>`}}
 return o}
function greenCorner(x,y,ang,f,seed){return`<g opacity=".95">${branch(x,y,ang-.35,62,f,seed,'olive')}${branch(x,y,ang+.25,52,f,seed+1,'euca')}${branch(x,y,ang+.85,44,f,seed+2,'olive')}</g>`}
// wooden backdrop panel: painted or printed board, visible edge thickness, stand blocks
function archPanel(key,a,st,mini){const P=st.panel[key],id='cl'+key,w=a.x1-a.x0,h=a.bot-a.top,cx=a.x0+w/2,k=w/176,fill=P.fill;let s=`<clipPath id="${id}"><path d="${archD(a)}"/></clipPath>`;
 s+=floorShadow(cx,w*.62);
 s+=`<rect x="${f1(a.x0+12)}" y="${FLOOR-5}" width="22" height="6" rx="1.5" fill="#B99B78"/><rect x="${f1(a.x1-34)}" y="${FLOOR-5}" width="22" height="6" rx="1.5" fill="#B99B78"/>`;
 s+=`<path d="${archD(a)}" transform="translate(3.2 -1.2)" fill="${shade(fill,-.28)}"/>`;
 s+=`<path d="${archD(a)}" fill="${fill}"/>`;
 let art='';
 if(P.art==='img'&&P.img&&!mini){const t=P.tf,cy=a.top+h/2;art=`<image href="${P.img}" x="${a.x0}" y="${a.top}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" transform="translate(${f1(cx+t.x)} ${f1(cy+t.y)}) scale(${t.s}) translate(${f1(-cx)} ${f1(-cy)})"/>`}
 if(P.art==='wbow')art=waterBow(cx,a.top+w*.42,k*.95);
 if(P.art==='green')art=greenCorner(a.x1-14,a.top+w*.62,-2.35,k*1.45,3)+greenCorner(a.x0+14,a.bot-14,-.75,k*1.45,7);
 s+=`<g clip-path="url(#${id})">${art}<path d="${archD(a)}" fill="url(#woodlight)"/></g>`;
 s+=`<path d="${archD(a)}" fill="none" stroke="${shade(fill,-.14)}" stroke-width=".8"/>`;
 return s}
function panelBow(key,a,st){const P=st.panel[key],w=a.x1-a.x0,h=a.bot-a.top,cx=a.x0+w/2,k=w/176;let s='';
 if(P.art==='sbow'){const cy=a.top+12*k;s+=satinBow(cx,cy,k*.92,P.acol,'sb'+key,[[[cx-5,cy+6],[cx-34*k,cy+46*k],[a.x0+16*k,a.top+h*.3],[a.x0+12*k,a.top+h*.52]],[[cx+5,cy+6],[cx+36*k,cy+44*k],[a.x1-16*k,a.top+h*.34],[a.x1-10*k,a.top+h*.6],[a.x1-6*k,a.top+h*.78]]])}
 return s}
function vinylSvg(st){const V=st.vin;if(!hasLines(V))return'';if(st.base==='ring'||st.base==='sign'||st.base==='mirror'||isBiz(st.base))return'';
 const a=AR[st.base].big,sm=AR[st.base].small,vr=sm?Math.min(a.x1,sm.x0-6):a.x1;
 const bg=st.panel.big.img?'#FFFFFF':st.panel.big.fill;const col=textCol(V.col,st.panel.big.img?'#555555':bg);const fam=FONTS[V.font][0],wt=V.font==='modern'?700:500;
 const y0=V.pos==='top'?a.top+(a.x1-a.x0)*.62:V.pos==='low'?a.bot-96:a.top+(a.bot-a.top)*.46;
 // find the widest stretch of the panel that the garland leaves free at this height
 const G=garland(st),nl=V.lines.filter(l=>l.t&&l.t.trim()).length,bandT=y0-14-nl*17,bandB=y0+8+nl*15;const occ=[];for(const b of G.list){if(b.y+b.r>bandT&&b.y-b.r<bandB)occ.push([b.x-b.r,b.x+b.r])}
 occ.sort((p,q)=>p[0]-q[0]);let best=[a.x0+8,a.x0+8],cur=a.x0+8;for(const[o0,o1]of occ){if(o0>cur&&o0-cur>best[1]-best[0])best=[cur,Math.min(o0,vr-8)];cur=Math.max(cur,o1)}if(vr-8-cur>best[1]-best[0])best=[cur,vr-8];
 const span=Math.max(84,best[1]-best[0]),tx=best[1]-best[0]>=84?(best[0]+best[1])/2:clamp((best[0]+best[1])/2,a.x0+46,vr-46),w=Math.min(span*.88,(vr-a.x0)*.8);
 const s=linesSvg(V.lines,tx,y0,w,V.font,col,{name:46,big:58,small:15,italic:18,date:14}).s;
 return s}
function vin2Box(st){const a=AR.arch2.small,V=st.vin2,y=V.pos==='top'?a.top+(a.x1-a.x0)*.55:V.pos==='low'?a.bot-74:a.top+(a.bot-a.top)*.42;return{a,y}}
function vin2Svg(st){if(st.base!=='arch2'||!hasLines(st.vin2))return'';const V=st.vin2,{a,y}=vin2Box(st),P=st.panel.small,bg=P.img?'#FFFFFF':P.fill;const x0=a.x0+12,x1=a.x1-12;return linesSvg(V.lines,(x0+x1)/2,y,x1-x0,V.font,textCol(V.col,P.img?'#555555':bg),{name:32,big:64,small:11,italic:13,date:10}).s}
function ringPrintSvg(st){const{cx,cy,r}=RING,P=st.ringPrint;let s=floorShadow(200,120)+ringLegs();
 s+=`<circle cx="${cx+3}" cy="${cy-1.2}" r="${r}" fill="${shade(P.fill,-.28)}"/><clipPath id="clrp"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath><g clip-path="url(#clrp)"><circle cx="${cx}" cy="${cy}" r="${r}" fill="${P.fill}"/>`;
 if(P.img){const t=P.tf;s+=`<image href="${P.img}" x="${cx-r}" y="${cy-r}" width="${2*r}" height="${2*r}" preserveAspectRatio="xMidYMid slice" transform="translate(${f1(cx+t.x)} ${f1(cy+t.y)}) scale(${t.s}) translate(${-cx} ${-cy})"/>`}
 s+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#woodlight)"/></g><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${shade(P.fill,-.15)}" stroke-width=".8"/>`;
 if(hasLines(st.vin)){const yc=cy+{top:-.3,mid:0,low:.3}[st.vin.pos]*r;s+=linesSvg(st.vin.lines,cx,yc,r*1.2,st.vin.font,textCol(st.vin.col,P.fill),{name:40,big:54,small:13,italic:16,date:12}).s}
 return s}
function ringLegs(){const{cx,cy,r}=RING,leg=(a,fx)=>{const x=cx+r*Math.cos(a*Math.PI/180),y=cy+r*Math.sin(a*Math.PI/180);return`<path d="M${f1(x-2.5)} ${f1(y-2)} L${fx-3} ${FLOOR-1} L${fx+3} ${FLOOR-1} L${f1(x+2.5)} ${f1(y-2)}Z" fill="#EEE9E2" stroke="#CFC8BE" stroke-width=".6"/><rect x="${fx-10}" y="${FLOOR-3}" width="20" height="4.5" rx="2" fill="#EEE9E2" stroke="#CFC8BE" stroke-width=".6"/>`};return leg(99,cx-38)+leg(81,cx+38)}
function ringSvg(st){if(st.ringBack==='print')return ringPrintSvg(st);const{cx,cy,r}=RING;let s=floorShadow(200,120)+ringLegs();
 const hoop=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#D9D3CA" stroke-width="9"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#F7F4EF" stroke-width="7"/><circle cx="${cx}" cy="${cy}" r="${r-1.5}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.4"/>`;
 if(st.ringBack==='drape')return s+hoop+`<g data-p="drape">${drapeSvg(cx,cy,r,st.drape.col)}</g>`;
 if(!st.curtain)return s+hoop;
 return s+ringCloth(cx,cy,r)}
// satin drape over the hoop, traced from Dekora's reference photo:
// one length of satin is thrown over the top of the hoop. The left part falls straight down and is knotted around the bottom of the hoop (short puff on the floor);
// the right part sweeps diagonally across to the right side of the hoop, is gathered and tied with a ribbon there, then falls to the floor and pools.
// Every part is built from narrow strips that converge at the gathering points, so the folds follow gravity.
function drapeSvg(cx,cy,r,col){const bz=(a,b,c,d,t)=>{const u=1-t;return[u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]]},
 B=(p,n=24)=>Array.from({length:n+1},(_,i)=>bz(p[0],p[1],p[2],p[3],i/n)),lerp=(A,C,f)=>A.map((q,i)=>[q[0]+(C[i][0]-q[0])*f,q[1]+(C[i][1]-q[1])*f]),
 D=Math.PI/180,arc=(a0,a1,R,n=24)=>Array.from({length:n+1},(_,i)=>{const a=(a0+(a1-a0)*i/n)*D;return[cx+R*Math.cos(a),cy+R*Math.sin(a)]}),
 pts=q=>q.map(v=>f1(v[0])+' '+f1(v[1])).join(' L'),
 tone=(f,fr,ph,lift=0)=>{const v=Math.sin(f*Math.PI*fr+ph)*.8+Math.sin(f*Math.PI*fr*2.3+ph*1.7)*.2+lift;return v>=0?shade(col,Math.min(.34,v*.3)):shade(col,Math.max(-.3,v*.26))},
 CI={n:0},strips=(A,C,N,fr,ph,lift)=>{const id='dpc'+(CI.n++);let o=`<clipPath id="${id}"><path d="M${pts(A)} L${pts(C.slice().reverse())}Z"/></clipPath><path d="M${pts(A)} L${pts(C.slice().reverse())}Z" fill="${col}"/><g clip-path="url(#${id})"><g filter="url(#dpsoft)">`;for(let i=0;i<N;i++){const e0=lerp(A,C,i/N),e1=lerp(A,C,(i+1)/N),c=tone((i+.5)/N,fr,ph,lift);o+=`<path d="M${pts(e0)} L${pts(e1.slice().reverse())}Z" fill="${c}" stroke="${c}" stroke-width="1.4" stroke-linejoin="round"/>`}return o+'</g></g>'},
 sheen=(A,C,fs,op)=>fs.map(f=>`<path d="M${pts(lerp(A,C,f))}" fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" opacity="${op}"/>`).join(''),
 DK=shade(col,-.32);let s=`<filter id="dpsoft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.6"/></filter><g filter="url(#bowsh)">`;
 // 2. swag: over the hoop from the top to the right side, folds running diagonally down to the tie
 const ta=12,T=[cx+(r+1)*Math.cos(ta*D),cy+(r+1)*Math.sin(ta*D)];
 // loose swag: only the top of the hoop is covered, the cloth sags in a deep curve and rises into the tie, so the top-right of the hoop stays visible
 const O=[...arc(-104,-60,r+3.5,8),...B([[cx+r*Math.cos(-57*D),cy+r*Math.sin(-57*D)+2],[cx+100,cy-r*.5],[cx+122,cy-r*.12],[T[0]-2,T[1]-5]],15)],I=B([[cx-8,cy-r+3],[cx+18,cy+r*.12],[cx+70,cy+r*.5],[T[0]-5,T[1]+6]]);
 s+=strips(O,I,24,4.4,1.4,.12)+sheen(O,I,[.18,.45,.72],.2);
 s+=`<path d="M${pts(O.slice(0,10))}" fill="none" stroke="#fff" stroke-width="2.2" opacity=".45" stroke-linecap="round"/><path d="M${pts(O.slice(9))}" fill="none" stroke="${DK}" stroke-width=".7" opacity=".3"/><path d="M${pts(I)}" fill="none" stroke="${DK}" stroke-width=".9" opacity=".35"/>`;
 // 1. left curtain: from the top of the hoop straight down, narrowing into the knot at the bottom of the hoop
 const kx=cx-32,ky=cy+Math.sqrt(r*r-32*32)+1;
 const L1=B([[cx-44,cy-r-2],[cx-64,cy-r*.35],[cx-70,cy+r*.55],[kx-6,ky]]),R1=B([[cx+34,cy-r+10],[cx+56,cy-r*.15],[cx+34,cy+r*.5],[kx+6,ky]]);
 s+=strips(L1,R1,20,3.4,.6,.05)+sheen(L1,R1,[.22,.58],.18);
 // knot + short puff resting on the floor
 const PL=B([[kx-5,ky+2],[kx-18,ky+18],[kx-34,FLOOR-14],[kx-40,FLOOR+1]],10),PR=B([[kx+5,ky+2],[kx+16,ky+16],[kx+30,FLOOR-12],[kx+34,FLOOR+2]],10);
 s+=strips(PL,PR,10,2.2,.2,0);
 s+=`<path d="M${kx-40} ${FLOOR+1} Q${kx-22} ${FLOOR-4} ${kx-4} ${FLOOR+3} Q${kx+16} ${FLOOR-3} ${kx+34} ${FLOOR+2}" fill="none" stroke="${DK}" stroke-width=".8" opacity=".35"/>`;
 s+=`<ellipse cx="${kx}" cy="${ky}" rx="11" ry="8.5" fill="${tone(.5,1,0,.3)}" stroke="${shade(col,-.2)}" stroke-width=".7"/><path d="M${kx-8} ${ky-3} Q${kx} ${ky+3} ${kx+8} ${ky-4}M${kx-7} ${ky+3} Q${kx} ${ky+6} ${kx+7} ${ky+2}" fill="none" stroke="${DK}" stroke-width=".7" opacity=".45"/><path d="M${kx-6} ${ky-5} Q${kx} ${ky-7} ${kx+5} ${ky-5}" fill="none" stroke="#fff" stroke-width="1.2" opacity=".55"/>`;
 // 3. from the tie down to the floor, widening into a pool
 const RL=B([[T[0]-5,T[1]+5],[T[0]-12,T[1]+60],[T[0]-30,FLOOR-50],[T[0]-42,FLOOR+3]],20),RR=B([[T[0]+7,T[1]+5],[T[0]+20,T[1]+58],[T[0]+38,FLOOR-46],[T[0]+56,FLOOR+5]],20);
 s+=strips(RL,RR,16,3,2.1,.05)+sheen(RL,RR,[.35,.7],.16);
 s+=`<path d="M${T[0]-52} ${FLOOR+3} Q${T[0]-46} ${FLOOR-6} ${T[0]-34} ${FLOOR-2} L${T[0]+50} ${FLOOR} Q${T[0]+62} ${FLOOR-2} ${T[0]+66} ${FLOOR+5} Q${T[0]+30} ${FLOOR+9} ${T[0]-6} ${FLOOR+6} Q${T[0]-30} ${FLOOR+8} ${T[0]-52} ${FLOOR+3}Z" fill="${tone(.4,1,0,-.2)}"/><path d="M${T[0]-48} ${FLOOR+2} Q${T[0]+6} ${FLOOR+6} ${T[0]+62} ${FLOOR+4}" fill="none" stroke="#fff" stroke-width="1" opacity=".3"/>`;
 // gathered neck at the tie
 s+=`<ellipse cx="${f1(T[0]+1)}" cy="${f1(T[1]+6)}" rx="8" ry="10" fill="${tone(.5,1,0,.2)}"/></g>`;
 const rc=shade(col,.06);
 return s+satinBow(T[0]+1,T[1]+4,.42,rc,'dpbow',[[[T[0]-2,T[1]+8],[T[0]-5,T[1]+34],[T[0]-3,T[1]+62]],[[T[0]+4,T[1]+8],[T[0]+10,T[1]+36],[T[0]+15,T[1]+66]]])}
// white fabric stretched over the ring: elastic gathered rim, soft folds running to a knot low on the ring, drape pooling on the floor
function ringCloth(cx,cy,r){const c='#FBF9F6',sh='#D9D4CC',gx=cx+10,gy=cy+r*.8;let s=`<clipPath id="clring"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>`;
 s+=`<g clip-path="url(#clring)"><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#clothbase)"/><g filter="url(#soft)">`;
 for(let i=0;i<22;i++){const a=(152+i*11)*Math.PI/180,x=cx+r*Math.cos(a),y=cy+r*Math.sin(a),mx=cx+(x-cx)*.42,my=cy+(y-cy)*.1-6;
  s+=`<path d="M${f1(x)} ${f1(y)} Q${f1(mx)} ${f1(my)} ${f1(gx)} ${f1(gy)}" fill="none" stroke="${i%2?sh:'#FFFFFF'}" stroke-width="${f1(7+((i*5)%8))}" stroke-linecap="round" opacity="${i%2?.55:.9}"/>`}
 s+=`<ellipse cx="${f1(cx-r*.38)}" cy="${f1(cy-r*.42)}" rx="${f1(r*.42)}" ry="${f1(r*.22)}" fill="#fff" opacity=".7" transform="rotate(-28 ${f1(cx-r*.38)} ${f1(cy-r*.42)})"/></g>`;
 s+=`<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#clothvol)"/></g>`;
 // gathered elastic rim
 s+=`<circle cx="${cx}" cy="${cy}" r="${r-1}" fill="none" stroke="#EFEBE5" stroke-width="7"/>`;
 let p='';for(let d=0;d<360;d+=3.2){const t=d*Math.PI/180,o=(Math.round(d/3.2)%2)?1.5:-1.5;p+=`M${f1(cx+(r-5)*Math.cos(t))} ${f1(cy+(r-5)*Math.sin(t))}L${f1(cx+(r+2.5)*Math.cos(t+o*.004))} ${f1(cy+(r+2.5)*Math.sin(t+o*.004))}`}
 s+=`<path d="${p}" stroke="${sh}" stroke-width="1.1" opacity=".75"/><circle cx="${cx}" cy="${cy}" r="${r+2.5}" fill="none" stroke="#fff" stroke-width="1.2" opacity=".9"/>`;
 // drape from the knot to the floor
 const L=gx-104,Rr=gx+78,F=FLOOR;
 s+=`<ellipse cx="${f1(gx-12)}" cy="${F+5}" rx="104" ry="9" fill="#3A2A20" opacity=".12"/>`;
 s+=`<path d="M${gx-12} ${f1(gy+2)} C${gx-24} ${f1(gy+40)} ${gx-62} ${F-40} ${L} ${F+2} Q${L+28} ${F+12} ${gx-30} ${F+8} Q${gx+20} ${F+13} ${Rr} ${F+3} C${gx+50} ${F-34} ${gx+24} ${f1(gy+38)} ${gx+12} ${f1(gy+2)}Z" fill="url(#drape)"/>`;
 s+=`<g filter="url(#soft)" opacity=".85">`;for(const[dx,w,o]of[[-88,9,.5],[-60,7,.9],[-36,8,.5],[-10,6,.9],[18,8,.5],[44,7,.9],[66,6,.45]])s+=`<path d="M${gx+dx*.08} ${f1(gy+8)} Q${f1(gx+dx*.45)} ${f1((gy+F)/2)} ${f1(gx+dx)} ${F+6}" fill="none" stroke="${o>.6?'#FFFFFF':sh}" stroke-width="${w}" opacity="${o}"/>`;s+='</g>';
 s+=`<path d="M${L} ${F+2} Q${L+28} ${F+12} ${gx-30} ${F+8} Q${gx+20} ${F+13} ${Rr} ${F+3}" fill="none" stroke="${sh}" stroke-width="1.2" opacity=".8"/>`;
 // twisted knot
 s+=`<g transform="translate(${gx} ${f1(gy)})"><ellipse cx="-7" cy="-2" rx="13" ry="8" fill="#F4F1EC" stroke="${sh}" stroke-width=".8" transform="rotate(-20)"/><ellipse cx="7" cy="1" rx="12" ry="8" fill="#FBF9F6" stroke="${sh}" stroke-width=".8" transform="rotate(18)"/><ellipse cx="0" cy="2" rx="8" ry="7" fill="#EFEBE5" stroke="${sh}" stroke-width=".8"/><path d="M-5 -1 Q0 4 5 0" fill="none" stroke="${sh}" stroke-width="1"/></g>`;
 return s}
function mirrorSvg(M,st,mini){const w=M.x1-M.x0,h=M.bot-M.top,k=M.k,fr=4.2*k,m=st.mirror,cx=(M.x0+M.x1)/2;const A={x0:M.x0,x1:M.x1,top:M.top,bot:M.bot},I={x0:M.x0+fr,x1:M.x1-fr,top:M.top+fr,bot:M.bot-fr};
 let s=floorShadow(cx,w*.62)+`<path d="${archD(A)}" transform="translate(2.5 -1)" fill="#000" opacity=".14"/><path d="${archD(A)}" fill="#FBFAF8" stroke="#DCD6CF" stroke-width=".8"/>`;
 s+=`<clipPath id="clm${M.side}"><path d="${archD(I)}"/></clipPath><g clip-path="url(#clm${M.side})"><rect x="${I.x0}" y="${I.top}" width="${w}" height="${h}" fill="url(#glass)"/><rect x="${I.x0}" y="${f1(I.top+h*.64)}" width="${w}" height="${f1(h*.4)}" fill="#5A4B40" opacity=".55"/>`;
 s+=`<path d="M${f1(I.x0+w*.15)} ${I.top} l${f1(w*.22)} 0 l${f1(-w*.55)} ${f1(h*.6)} l${f1(-w*.22)} 0Z" fill="#fff" opacity=".1"/><path d="M${f1(I.x0+w*.5)} ${I.top} l${f1(w*.08)} 0 l${f1(-w*.55)} ${f1(h*.62)} l${f1(-w*.08)} 0Z" fill="#fff" opacity=".08"/></g>`;
 if(mini)return s;
 const col=m.col,IW=(I.x1-I.x0)*.84;
 s+=linesSvg(m.lines,cx,I.top+h*.29,IW,m.font,col,{name:30*k,big:54*k,small:13*k,italic:17*k,date:13*k},true).s;
 if(m.l4)s+=linesSvg([{k:'name',t:m.l4}],cx,I.top+h*.62,IW,m.font,col,{name:24*k},true).s;
 return s}
// gold frame (or white cylinder) pedestals with a cake or a flower dome on top
function pedSlots(st){if(isBiz(st.base))return[];const n=(st.base==='mirror'||st.base==='sign')?Math.min(st.peds.n,2):st.peds.n;if(!n)return[];const p=PPM[st.base],w=.3*p,hs=st.base==='sign'?[.6,.48,.4]:[.92,.74,.58];
 const G=garland(st).list,blocks=[];// [x0,x1,yProtect]: a pedestal (with its topper) may stand in front only if its top stays below yProtect
 if(st.base==='sign'){const B=board(st);blocks.push([B.x-2,B.x+B.w+2,B.y+B.h])}
 const mirBlock=M=>{const h=M.bot-M.top,m=st.mirror;blocks.push([M.x0+4,M.x1-4,m.l4?M.top+h*.7:hasLines(m)?M.top+h*.5:M.top+h*.2])};
 if(hasAddon(st)||st.base==='mirror')mirBlock(mirrorGeom(st));
 if(['arch1','arch2'].includes(st.base)&&hasLines(st.vin)){const a=AR[st.base].big,sm=AR[st.base].small,V=st.vin,y0=V.pos==='top'?a.top+(a.x1-a.x0)*.62:V.pos==='low'?a.bot-96:a.top+(a.bot-a.top)*.46;blocks.push([a.x0+18,(sm?Math.min(a.x1,sm.x0):a.x1)-18,y0+st.vin.lines.length*24])}
 if(st.base==='arch2'&&hasLines(st.vin2)){const{x0,x1,y}=vin2Box(st);blocks.push([x0-6,x1+6,y+56])}
 const topH=st.peds.top==='none'?4:w*.95;
 const cost=(x,h)=>{let c=0;const yt=FLOOR-h-topH;for(const b of G){const ov=Math.min(b.x+b.r*.7,x+w/2)-Math.max(b.x-b.r*.7,x-w/2);if(ov>0&&b.y+b.r>FLOOR-h-w*.6)c+=ov*(b.y<FLOOR-h?2.5:1)}for(const[a0,a1,yp]of blocks)if(x+w/2>a0&&x-w/2<a1&&yt<yp)c+=400;return c+Math.max(0,Math.abs(x-200)-118)*.32};
 const at=Array.isArray(st.peds.at)?st.peds.at:[];if(at.length===n&&at.every(x=>typeof x==='number')){const pat=n===2?[1,.66]:n===3?[.8,1,.64]:[1];return at.map((x,i)=>({x:Math.max(w/2+4,Math.min(400-w/2-4,x)),h:pat[i]*hs[0]*p,w,i}))}
 // try the planned heights; if a tall one finds no clean spot, a shorter pedestal may still fit in front of the lower part
 const out=[],lim=w*1.6;for(let i=0;i<n;i++){let best=null;
  for(const hh of[hs[i],hs[Math.min(i+1,2)]*.9,.45]){const h=hh*p;for(let x=w/2+6;x<=400-w/2-6;x+=4){if(out.some(q=>Math.abs(q.x-x)<w*1.25))continue;const c=cost(x,h);if(!best||c<best.c)best={x,c,h}}if(best&&best.c<lim)break}
  if(!best||best.c>=400)break;out.push({x:best.x,h:best.h,w})}
 out.sort((a,b)=>a.x-b.x);const pat=out.length===2?[1,.66]:out.length===3?[.8,1,.64]:[1];out.forEach((q,i)=>{q.h=Math.min(q.h,pat[i]*hs[0]*p);q.i=i});
 return out}
function pedestalsSvg(st){const P=st.peds;if(!P.n)return'';let s='';const sl=pedSlots(st);
 sl.forEach((q,i)=>{const{x,w}=q,h=q.h,y=FLOOR-h,top=P.top==='none'?null:P.top==='cake'?'cake':P.top==='flowers'?'flw':(i===sl.reduce((bi,z,j)=>z.h>sl[bi].h?j:bi,0)?'cake':'flw');s+=`<g data-i="${q.i??i}" data-x="${f1(x)}"><rect x="${f1(x-w/2-4)}" y="${f1(y-w)}" width="${f1(w+8)}" height="${f1(h+w)}" fill="transparent"/>`;s+=floorShadow(x,w*.7);
  if(P.kind==='white'){s+=`<rect x="${f1(x-w/2)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="url(#plinth)"/><ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(w/2)}" ry="${f1(w*.11)}" fill="#FBF7F2" stroke="url(#goldv)" stroke-width="1.4"/>`}
  else{const b=Math.max(1.6,w*.04),d=w*.18,g='#C9A36A',gd='#9C7A43';
   s+=`<rect x="${f1(x-w/2+d)}" y="${f1(y-d*.55)}" width="${f1(b*.8)}" height="${f1(h)}" fill="${gd}"/><rect x="${f1(x+w/2+d-b)}" y="${f1(y-d*.55)}" width="${f1(b*.8)}" height="${f1(h)}" fill="${gd}"/>`;
   s+=`<path d="M${f1(x-w/2)} ${FLOOR-1} L${f1(x-w/2+d)} ${f1(FLOOR-1-d*.55)} L${f1(x+w/2+d)} ${f1(FLOOR-1-d*.55)} L${f1(x+w/2)} ${FLOOR-1}Z" fill="none" stroke="${gd}" stroke-width="${f1(b)}"/>`;
   s+=`<path d="M${f1(x-w/2)} ${f1(y)} L${f1(x-w/2+d)} ${f1(y-d*.55)} L${f1(x+w/2+d)} ${f1(y-d*.55)} L${f1(x+w/2)} ${f1(y)}Z" fill="#fff" fill-opacity=".45" stroke="${g}" stroke-width="${f1(b)}"/>`;
   s+=`<rect x="${f1(x-w/2-b/2)}" y="${f1(y)}" width="${f1(b)}" height="${f1(h)}" fill="url(#goldv)"/><rect x="${f1(x+w/2-b/2)}" y="${f1(y)}" width="${f1(b)}" height="${f1(h)}" fill="url(#goldv)"/><rect x="${f1(x-w/2)}" y="${FLOOR-b-1}" width="${f1(w)}" height="${f1(b)}" fill="url(#goldv)"/>`}
  const ty=y-(P.kind==='white'?0:w*.05);
  if(top==='cake')s+=cakeSvg(x,ty,w,st);if(top==='flw')s+=flowerDome(x,ty,w,st,i);s+='</g>'});return s}
function cakeSvg(x,y,w,st){const base=st.cols.find(c=>!METAL.includes(c)&&lum(c)>.12&&lum(c)<.84)||st.cols.find(c=>lum(c)>=.84)||'#F2C1CB',c=shade(base,.55),e=shade(base,-.05),R=w*.42,R2=w*.3,h1=w*.42,h2=w*.34;
 let s=`<g><rect x="${f1(x-R)}" y="${f1(y-h1)}" width="${f1(R*2)}" height="${f1(h1)}" rx="3" fill="${c}" stroke="${shade(c,-.1)}" stroke-width=".6"/><rect x="${f1(x-R2)}" y="${f1(y-h1-h2)}" width="${f1(R2*2)}" height="${f1(h2)}" rx="3" fill="${c}" stroke="${shade(c,-.1)}" stroke-width=".6"/>`;
 s+=`<path d="M${f1(x-R)} ${f1(y-h1+4)} q${f1(R/4)} 5 ${f1(R/2)} 0 q${f1(R/4)} 5 ${f1(R/2)} 0 q${f1(R/4)} 5 ${f1(R/2)} 0 q${f1(R/4)} 5 ${f1(R/2)} 0" fill="none" stroke="${e}" stroke-width="1.4"/>`;
 const rr=w*.085;for(const[dx,dy]of[[-.7,-.2],[-.55,-.45],[-.78,-.62],[-.4,-.75],[-.2,-1.02]])s+=roseSvg(x+dx*R,y-h1*(.5-dy*.6),rr,shade(base,.15),dx*200);
 return s+'</g>'}
const METAL_FLO={'#C9A36A':'#E8D3A6','#C3C6CB':'#ECECEF','#D8A39A':'#EDBFB2','#DCC9A4':'#F0E4C8'};
function matchPal(st){const o=[];for(const x of st.cols||[]){const f=METAL_FLO[x]||(lum(x)<.12?shade(x,.32):lum(x)<.3?shade(x,.14):x);if(!o.includes(f))o.push(f)}if(!o.length)o.push('#FFFDF8','#F1E9DD');if(o.length<2)o.push('#FFFDF8');return o.slice(0,4)}
function flPal(st,k){return k==='match'?matchPal(st):(FLOWERS[k]&&FLOWERS[k][1])||FLOWERS.mix[1]}
function flowerDome(x,y,w,st,i){const fl=flPal(st,st.flowers),R=w*.62,rr=w*.15,Q=rnd(hash('fd'+i+st.seed));let s=leafSvg(x-R*.95,y-R*.15,200,rr*2.2,'#7E9A6C')+leafSvg(x+R*.95,y-R*.15,-20,rr*2.2,'#8AA078')+leafSvg(x-R*.6,y-R*.05,160,rr*1.8)+leafSvg(x+R*.6,y-R*.05,20,rr*1.8);
 const pos=[[0,-.62],[-.42,-.46],[.42,-.46],[-.72,-.18],[.72,-.18],[-.22,-.2],[.22,-.22],[0,-.92],[-.4,-.82],[.4,-.82],[-.5,.02],[.5,.02],[0,.02]];
 pos.sort((a,b)=>a[1]-b[1]).forEach(([dx,dy],j)=>{s+=roseSvg(x+dx*R,y+dy*R,rr*(.92+Q()*.16),fl[(j+i)%fl.length],Q()*360)});return s}
function easelSvg(st){const B=board(st),wood='#C9A27A',dk='#A57F58',top=B.y-28,cx=B.x+B.w/2;
 let s=floorShadow(cx,B.w*.62);
 s+=`<path d="M${cx-3} ${top} L${cx+3} ${top} L${cx+6} ${FLOOR} L${cx-6} ${FLOOR}Z" fill="${dk}" opacity=".8"/>`;
 s+=`<path d="M${cx-8} ${top} L${cx-2} ${top} L${B.x-12} ${FLOOR} L${B.x-24} ${FLOOR}Z" fill="${wood}" stroke="${dk}" stroke-width=".8"/><path d="M${cx+2} ${top} L${cx+8} ${top} L${B.x+B.w+24} ${FLOOR} L${B.x+B.w+12} ${FLOOR}Z" fill="${wood}" stroke="${dk}" stroke-width=".8"/>`;
 s+=`<rect x="${cx-7}" y="${top-6}" width="14" height="10" rx="2" fill="${wood}" stroke="${dk}" stroke-width=".8"/>`;
 // board
 s+=`<rect x="${B.x+3}" y="${B.y+4}" width="${B.w}" height="${B.h}" fill="#000" opacity=".12"/>`;
 s+=`<clipPath id="clboard"><rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}"/></clipPath><rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" fill="#FCFAF7"/>`;
 s+=`<g clip-path="url(#clboard)">${signArt(st,B)}</g>`;
 s+=`<rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" fill="none" stroke="#E6DDD2" stroke-width="1"/>`;
 s+=`<rect x="${B.x-14}" y="${B.y+B.h-2}" width="${B.w+28}" height="9" rx="2" fill="${wood}" stroke="${dk}" stroke-width=".8"/>`;
 s+=signText(st,B);return s}
function signArt(st,B){const g=st.sign;if(g.bg==='img'&&g.img){const cx=B.x+B.w/2,cy=B.y+B.h/2,t=g.tf;return`<image href="${g.img}" x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" preserveAspectRatio="xMidYMid slice" transform="translate(${f1(cx+t.x)} ${f1(cy+t.y)}) scale(${t.s}) translate(${f1(-cx)} ${f1(-cy)})"/>`}
 if(g.bg==='sbow'){const cx=B.x+B.w/2,cy=B.y+14,k=B.w/190;return satinBow(cx,cy,k,'#E8B4BE','sbsign',[[[cx-4,cy+6],[cx-30*k,cy+40*k],[B.x+12,B.y+B.h*.5]],[[cx+4,cy+6],[cx+30*k,cy+40*k],[B.x+B.w-12,B.y+B.h*.55]]])}
 if(g.bg==='bow'){const cx=B.x+B.w/2,cy=B.y+B.h*(st.orient==='portrait'?.24:.26),k=B.w/170;return waterBow(cx,cy,k)}
 if(g.bg==='greenery'){const k=B.w/150;return greenCorner(B.x+4,B.y+6,.6,k*.95,11)+greenCorner(B.x+B.w-4,B.y+B.h-6,3.75,k*.95,15)}
 if(g.bg==='gold')return`<rect x="${B.x+8}" y="${B.y+8}" width="${B.w-16}" height="${B.h-16}" fill="none" stroke="url(#goldv)" stroke-width="1.6"/><rect x="${B.x+12}" y="${B.y+12}" width="${B.w-24}" height="${B.h-24}" fill="none" stroke="url(#goldv)" stroke-width=".6"/>`;
 return''}
function signText(st,B){const g=st.sign;const bgc=g.bg==='img'?'#777777':'#FCFAF7';const col=g.tcol==='auto'?(g.bg==='img'?'#FFFFFF':'#3A2E2A'):g.tcol;const ink=fillFor(col);
 const por=st.orient==='portrait',fam=FONTS[g.font][0];
 // keep the text in the part of the board the garland leaves free
 let xl=B.x+8,xr=B.x+B.w-8;const tc=(g.bg==='bow'||g.bg==='sbow')?B.y+B.h*(por?.6:.66):B.y+B.h/2,tT=tc-(por?40:36),tB=tc+(por?40:36),mid=B.x+B.w/2;
 for(const b of garland(st).list){if(b.y+b.r*.8<tT||b.y-b.r*.8>tB)continue;if(b.x>mid)xr=Math.min(xr,b.x-b.r*.8-2);else xl=Math.max(xl,b.x+b.r*.8+2)}
 if(xr-xl<B.w*.42){const c0=(xl+xr)/2;xl=Math.max(B.x+6,c0-B.w*.21);xr=xl+B.w*.42}
 const w=(xr-xl)*.94,cx=(xl+xr)/2;
 const R=por?{name:40,big:46,small:11.5,italic:12.5,date:11}:{name:44,big:50,small:12.5,italic:13.5,date:12};
 const s=linesSvg(g.lines,cx,tc,w,g.font,col,R).s;
 return s}
// big number built from 5" balloons: the digit is rasterised once, then filled with a hex grid of balloons
const MOSAIC=new Map();
// fat digit skeletons (unit box, x 0..1, y 0..1), stroked with round caps: the shape of real balloon-mosaic number frames
const DIGSK={0:'O',1:[[[.18,.24],[.58,.03],[.58,.97]]],2:[[[.06,.27],[.24,.05],[.72,.04],[.94,.26],[.86,.5],[.08,.96],[.96,.96]]],3:[[[.08,.12],[.5,.03],[.9,.2],[.84,.42],[.46,.49],[.86,.56],[.94,.8],[.56,.97],[.06,.88]]],
 4:[[[.72,.97],[.72,.03],[.04,.7],[.97,.7]]],5:[[[.92,.04],[.18,.04],[.1,.46],[.56,.4],[.92,.6],[.88,.86],[.5,.97],[.06,.88]]],6:[[[.84,.06],[.46,.03],[.14,.3],[.07,.64],[.26,.95],[.66,.97],[.93,.76],[.8,.5],[.42,.46],[.1,.64]]],
 7:[[[.04,.04],[.96,.04],[.38,.97]]],8:'8',9:'9'};
// giant inflatable foil number (~1 m) — puffy satin shape built from fat digit strokes, optionally on a small tower of balloons
function crPath(P){if(P.length<3)return`M${P.map(q=>f1(q[0])+' '+f1(q[1])).join(' L')}`;let d=`M${f1(P[0][0])} ${f1(P[0][1])}`;for(let i=0;i<P.length-1;i++){const p0=P[i-1]||P[i],p1=P[i],p2=P[i+1],p3=P[i+2]||p2;d+=` C${f1(p1[0]+(p2[0]-p0[0])/6)} ${f1(p1[1]+(p2[1]-p0[1])/6)} ${f1(p2[0]-(p3[0]-p1[0])/6)} ${f1(p2[1]-(p3[1]-p1[1])/6)} ${f1(p2[0])} ${f1(p2[1])}`}return d}
function digitPaths(ch,ox,oy,DW,H){const M=(u,v)=>[ox+u*DW,oy+v*H],E=(cx,cy,rx,ry)=>`M${f1(cx-rx)} ${f1(cy)} a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(2*rx)} 0 a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(-2*rx)} 0`;let sk=DIGSK[ch];
 if(sk==='O')return[E(ox+DW*.5,oy+H*.5,DW*.4,H*.44)];if(sk==='8')return[E(ox+DW*.5,oy+H*.25,DW*.3,H*.2),E(ox+DW*.5,oy+H*.7,DW*.38,H*.25)];
 if(sk==='9')sk=DIGSK[6].map(l=>l.map(([u,v])=>[1-u,1-v]));return sk.map(l=>crPath(l.map(([u,v])=>M(u,v))))}
// giant number balloon (foil, ~80 cm): fat rounded digit strokes lit by an SVG lighting filter, so it reads as an inflated balloon.
// gold / silver / rose gold / blue chrome get a mirror-like chrome finish (banded gradient + hard specular); other colours a soft satin finish
const NUMCHROME={'#C9A36A':['Злато хром',['#6B4B16','#E5BD63','#A57A2C','#FFE3A0','#8C6420','#D2A64C']],'#C3C6CB':['Сребро хром',['#5E6268','#F2F4F7','#8C9096','#FFFFFF','#73777D','#D9DCE0']],'#D8A39A':['Розево злато хром',['#7A4A42','#F6CFC5','#B27A6F','#FFE6DF','#91594F','#E8B3A8']],'#4F7DB8':['Сина хром',['#1C355E','#A9CBF2','#3E6AA6','#E3F0FF','#28497A','#7FA7DA']]};
// Manrope 800 digits as outlines (size 100, baseline 0): the number is a shape, so every copy of the picture shows it the same
const DIG={"0":[67.4,"M33.7 1.5Q25.7 1.5 19.7 -1.9Q13.7 -5.2 10.4 -11.2Q7 -17.2 7 -25.2V-46.8Q7 -54.8 10.4 -60.8Q13.7 -66.8 19.7 -70.2Q25.7 -73.5 33.7 -73.5Q41.7 -73.5 47.7 -70.2Q53.7 -66.8 57.1 -60.8Q60.4 -54.8 60.4 -46.8V-25.2Q60.4 -17.2 57.1 -11.2Q53.7 -5.2 47.7 -1.9Q41.7 1.5 33.7 1.5ZM33.7 -11.4Q37.3 -11.4 40.2 -13.1Q43.1 -14.8 44.8 -17.7Q46.5 -20.6 46.5 -24.2V-47.9Q46.5 -51.5 44.8 -54.4Q43.1 -57.3 40.2 -59Q37.3 -60.7 33.7 -60.7Q30.1 -60.7 27.2 -59Q24.3 -57.3 22.6 -54.4Q20.9 -51.5 20.9 -47.9V-24.2Q20.9 -20.6 22.6 -17.7Q24.3 -14.8 27.2 -13.1Q30.1 -11.4 33.7 -11.4Z"],"1":[45.4,"M19.5 0V-57.2L6 -48.9V-63.9L19.5 -72H33.4V0Z"],"2":[60.4,"M5 -0.1V-11.9L35.2 -38.7Q38.6 -41.7 40 -44.4Q41.4 -47 41.4 -49.3Q41.4 -52.6 40.1 -55.2Q38.7 -57.8 36.2 -59.2Q33.8 -60.7 30.5 -60.7Q27.1 -60.7 24.4 -59.1Q21.8 -57.6 20.4 -55Q18.9 -52.4 19 -49.4H5Q5 -56.8 8.2 -62.2Q11.5 -67.6 17.3 -70.6Q23.1 -73.5 30.8 -73.5Q37.9 -73.5 43.4 -70.4Q49 -67.4 52.2 -61.9Q55.4 -56.4 55.4 -49.1Q55.4 -43.8 53.9 -40.2Q52.4 -36.7 49.5 -33.7Q46.5 -30.8 42.2 -27L22.7 -9.9L21.6 -12.9H55.4V-0.1Z"],"3":[59.1,"M28 1.3Q22.6 1.3 17.7 -0.9Q12.8 -3.1 9.2 -7Q5.6 -11 4 -16.3L17.2 -19.8Q18.2 -15.9 21.3 -13.7Q24.4 -11.5 28 -11.5Q31.1 -11.5 33.7 -13Q36.2 -14.5 37.8 -17.1Q39.3 -19.6 39.3 -22.7Q39.3 -27.4 36.1 -30.7Q33 -34 28 -34Q26.5 -34 25.1 -33.6Q23.7 -33.1 22.4 -32.4L16.3 -43.1L39.2 -62.1L40.2 -59.2H6.8V-72H51.8V-59.2L34 -42L33.9 -45.8Q40.1 -44.9 44.4 -41.5Q48.7 -38.1 50.9 -33.2Q53.1 -28.2 53.1 -22.7Q53.1 -15.9 49.7 -10.5Q46.2 -5.1 40.5 -1.9Q34.8 1.3 28 1.3Z"],"4":[61.5,"M36.3 0V-11.2H5V-23.9L27.7 -72H43.3L20.6 -23.9H36.3V-41.9H50.1V-23.9H56.5V-11.2H50.1V0Z"],"5":[58.9,"M28.4 1.5Q23 1.5 18.2 -0.8Q13.4 -3 9.9 -7Q6.5 -11 5 -16.3L18.1 -19.8Q18.8 -17.2 20.4 -15.4Q22.1 -13.6 24.3 -12.5Q26.6 -11.5 28.9 -11.5Q32 -11.5 34.6 -13Q37.1 -14.5 38.7 -17.1Q40.2 -19.6 40.2 -22.7Q40.2 -25.8 38.7 -28.4Q37.1 -30.9 34.6 -32.4Q32 -33.9 28.9 -33.9Q25.1 -33.9 22.7 -32.6Q20.3 -31.4 19.1 -30.2L7.6 -33.7L9.8 -72H49.1V-59.3H17.3L22.1 -63.8L20.6 -39.1L18.3 -41.9Q21 -44.1 24.5 -45.1Q27.9 -46.1 30.9 -46.1Q37.7 -46.1 42.9 -43.1Q48.1 -40.1 51 -34.8Q53.9 -29.5 53.9 -22.7Q53.9 -15.9 50.4 -10.4Q46.8 -5 41 -1.7Q35.2 1.5 28.4 1.5Z"],"6":[62.2,"M32.1 1.5Q25 1.5 19.3 -1.9Q13.6 -5.2 10.3 -11.2Q7 -17.2 7 -25V-45.9Q7 -54.4 10.3 -60.6Q13.6 -66.8 19.6 -70.1Q25.6 -73.4 33.7 -73.4Q39 -73.4 43.7 -71.8Q48.5 -70.3 52.4 -66.6L42.7 -56.9Q40.9 -58.7 38.6 -59.7Q36.2 -60.7 33.7 -60.7Q29.8 -60.7 26.9 -58.9Q24.1 -57.1 22.5 -54.1Q20.9 -51.2 20.9 -47.9V-37.2L18.6 -39.7Q21.7 -42.9 25.8 -44.5Q29.9 -46.2 34.2 -46.2Q41 -46.2 46.2 -43.2Q51.4 -40.1 54.3 -34.8Q57.2 -29.5 57.2 -22.7Q57.2 -15.9 53.8 -10.4Q50.3 -5 44.6 -1.7Q38.9 1.5 32.1 1.5ZM32.1 -11.5Q35.2 -11.5 37.8 -13Q40.4 -14.5 41.9 -17.1Q43.4 -19.6 43.4 -22.7Q43.4 -25.8 41.9 -28.4Q40.4 -31 37.9 -32.5Q35.3 -34 32.2 -34Q29.1 -34 26.5 -32.5Q24 -31 22.4 -28.4Q20.9 -25.8 20.9 -22.7Q20.9 -19.7 22.4 -17.2Q23.9 -14.6 26.5 -13.1Q29 -11.5 32.1 -11.5Z"],"7":[54.4,"M10.6 0 34.8 -59.2H4V-72H49.4V-59.2L25.3 0Z"],"8":[62.3,"M31.1 1.5Q23.8 1.5 18.1 -1.5Q12.5 -4.5 9.2 -9.7Q6 -14.9 6 -21.6Q6 -27.3 8.6 -32.4Q11.2 -37.4 16 -40.6L15.7 -36.4Q12.1 -40 10 -43.9Q7.9 -47.9 7.9 -52.8Q7.9 -59.1 10.9 -63.7Q13.9 -68.4 19.1 -70.9Q24.3 -73.5 31.1 -73.5Q37.9 -73.5 43.1 -70.9Q48.4 -68.4 51.3 -63.7Q54.3 -59.1 54.3 -52.8Q54.3 -47.9 52.4 -43.9Q50.4 -40 46.4 -36.3V-40.5Q51.2 -37.5 53.7 -32.4Q56.3 -27.3 56.3 -21.6Q56.3 -14.9 53.1 -9.7Q49.8 -4.5 44.1 -1.5Q38.4 1.5 31.1 1.5ZM31.1 -11.3Q35.9 -11.3 38.9 -13.9Q41.9 -16.5 41.9 -21.6Q41.9 -26.7 38.9 -29.3Q35.9 -32 31.1 -32Q26.3 -32 23.4 -29.3Q20.4 -26.7 20.4 -21.6Q20.4 -16.5 23.4 -13.9Q26.3 -11.3 31.1 -11.3ZM31.1 -44.9Q35 -44.9 37.5 -46.8Q39.9 -48.8 39.9 -52.8Q39.9 -56.9 37.5 -58.8Q35 -60.8 31.1 -60.8Q27.2 -60.8 24.8 -58.8Q22.3 -56.9 22.3 -52.8Q22.3 -48.8 24.8 -46.8Q27.2 -44.9 31.1 -44.9Z"],"9":[62.2,"M30.1 -73.4Q37.2 -73.4 42.9 -70.1Q48.6 -66.7 51.9 -60.7Q55.2 -54.8 55.2 -46.9V-26Q55.2 -17.5 51.9 -11.3Q48.6 -5.2 42.6 -1.8Q36.6 1.5 28.5 1.5Q23.2 1.5 18.5 -0.1Q13.8 -1.7 9.8 -5.3L19.5 -15Q21.3 -13.2 23.7 -12.2Q26.1 -11.2 28.5 -11.2Q32.4 -11.2 35.3 -13Q38.1 -14.9 39.7 -17.8Q41.3 -20.7 41.3 -24V-34.7L43.6 -32.2Q40.6 -29.1 36.5 -27.4Q32.4 -25.7 28 -25.7Q21.2 -25.7 16 -28.8Q10.9 -31.8 7.9 -37.1Q5 -42.4 5 -49.2Q5 -56 8.4 -61.5Q11.9 -67 17.6 -70.2Q23.3 -73.4 30.1 -73.4ZM30.1 -60.4Q27 -60.4 24.4 -58.9Q21.9 -57.4 20.3 -54.9Q18.8 -52.3 18.8 -49.2Q18.8 -46.1 20.3 -43.5Q21.8 -41 24.4 -39.4Q26.9 -37.9 30 -37.9Q33.1 -37.9 35.7 -39.4Q38.2 -41 39.8 -43.5Q41.3 -46.1 41.3 -49.2Q41.3 -52.2 39.8 -54.8Q38.3 -57.3 35.8 -58.9Q33.2 -60.4 30.1 -60.4Z"]};
/** A digit outline moved to x,y and scaled by k (absolute M L H V Q C Z only, as the font tools write it). */
function digPath(d,k,x,y){let c='',i=0;return d.replace(/[A-Za-z]|-?[\d.]+/g,t=>{if(/[A-Za-z]/.test(t)){c=t;i=0;return t}const v=+t,ox=c==='V'?false:c==='H'?true:i%2===0;i++;return ' '+f1(ox?x+v*k:y+v*k)})}
function foilNumSvg(st,n){const ppm=PPM[st.base]||160,base=st.numBase===true,r10=Math.min(10*.0254*ppm/2,19),tierH=r10*1.55,standH=base?tierH*3+r10*.4:0;
 // The real digit (Manrope 800, the shape printed on foil numbers), puffed by a thick round stroke of the same colour,
 // lit as a pillow, with the welded seam along its edge and the little valve at the bottom: a ~80 cm foil number balloon.
 const H=Math.min(.8*ppm,FLOOR-48-standH,n.length>1?108:124),fs=H/.72,sw=fs*.13,ls=-fs*.03,k=fs/100,ch=[...n].filter(c=>DIG[c]),W=ch.reduce((a,c)=>a+DIG[c][0]*k,0)+(ch.length-1)*ls;
 const cs=st.cols.filter(c=>!METAL.includes(c)),ms=st.cols.find(c=>METAL.includes(c));let col=st.numCol==='auto'||!st.numCol?(ms||cs[0]||'#C9A36A'):st.numCol;if(col==='#DCC9A4')col='#C9A36A';
 const CH=NUMCHROME[col];
 const hw=Math.max(W/2+sw,base?r10*2.6:0),cx=st.base==='mirror'?30+hw:10+hw,yb=FLOOR-standH,bl=yb-sw*.55-7,top=bl-H;NB={x0:cx-hw,x1:cx+hw,y0:top-sw,y1:FLOOR};
 let gx=cx-W/2;const glyph=ch.map(c=>{const t=`<path d="${digPath(DIG[c][1],k,gx,bl)}"/>`;gx+=DIG[c][0]*k+ls;return t}).join('');
  const T=a=>`<g stroke-linejoin="round" ${a}>${glyph}</g>`;
 const fx=f1(cx-W/2-sw*2),fy=f1(top-sw*2),fw=f1(W+sw*4),fh=f1(H+sw*4);
 // Smooth, no texture: an edge, the colour and a lighter middle stacked as strokes, blended by one blur that is
 // kept inside the shape, plus a soft shine up-left. Chrome colours get their banded mirror gradient.
 let defs=`<filter id="softN" filterUnits="userSpaceOnUse" x="${fx}" y="${fy}" width="${fw}" height="${fh}" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="${f1(sw*.2)}" result="bl"/><feComposite in="bl" in2="SourceAlpha" operator="in"/></filter>`+
  `<filter id="glowN" filterUnits="userSpaceOnUse" x="${fx}" y="${fy}" width="${fw}" height="${fh}"><feGaussianBlur stdDeviation="${f1(sw*.12)}"/></filter>`;
 const g=CH?CH[1]:[shade(col,.36),shade(col,.1),col,shade(col,-.12),shade(col,.14),shade(col,-.2)];
 defs+=`<linearGradient id="foilN" gradientUnits="userSpaceOnUse" x1="${f1(cx-W/2)}" y1="${f1(top)}" x2="${f1(cx+W*.3)}" y2="${f1(bl+sw)}">${g.map((c,i)=>`<stop offset="${f1(i/(g.length-1))}" stop-color="${c}"/>`).join('')}</linearGradient>`;
 const edge=CH?CH[1][0]:shade(col,-.4),core=CH?CH[1][3]:shade(col,.3);
 let s=defs+
  `<g>`+T(`fill="${edge}" stroke="${edge}" stroke-width="${f1(sw)}"`)+T(`fill="url(#foilN)" stroke="url(#foilN)" stroke-width="${f1(sw*.8)}" opacity=".7"`)+T(`fill="url(#foilN)" stroke="url(#foilN)" stroke-width="${f1(sw*.6)}"`)+T(`fill="${core}" stroke="${core}" stroke-width="${f1(sw*.2)}" opacity="${CH?.3:.28}"`)+T(`fill="${core}" stroke="none" opacity="${CH?.25:.22}"`)+
   `<clipPath id="clipN"><g>${glyph}</g></clipPath><g clip-path="url(#clipN)"><g filter="url(#glowN)" transform="translate(${f1(-sw*.22)} ${f1(-sw*.3)})">${T(`fill="none" stroke="#fff" stroke-opacity="${CH?.8:.6}" stroke-width="${f1(sw*.34)}"`)}</g></g>`+
  `</g>`+
  `<rect x="${f1(cx-3.5)}" y="${f1(bl+sw*.42)}" width="7" height="${f1(Math.min(7,yb-bl-sw*.42))}" rx="1.6" fill="${edge}" opacity=".85"/>`;
 if(base){const all=st.cols.length?st.cols:['#F7F2EC'],tc=[all[0],all[1]||all[0],all[2]||all[1]||all[0]];let b='';const tiers=[[3,0],[3,1],[2,2]];
  tiers.forEach(([k,t],ti)=>{const y=FLOOR-r10*.95-ti*tierH,c=tc[ti],ix=Math.max(0,st.cols.indexOf(c));
   for(let j=0;j<k;j++){const x=cx+(j-(k-1)/2)*r10*1.62;b+=`<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(r10)}" ry="${f1(r10*1.04)}" fill="url(#b${ix})"/>`}});
  s=b+s}else s=floorShadow(cx,W*.45)+s;
 return s}
let NUMBOX=null,NB=null;
function numbersSvg(st,edit){NUMBOX=null;NB=null;const raw=numbersRaw(st);if(!raw||!NB)return raw;const P=st.numPos||{dx:0,dy:0,s:1},ax=(NB.x0+NB.x1)/2,ay=NB.y1,s=P.s||1;
 NUMBOX={x0:ax+P.dx-(ax-NB.x0)*s,x1:ax+P.dx+(NB.x1-ax)*s,y0:ay+P.dy-(ay-NB.y0)*s,y1:ay+P.dy,ax,ay};
 let o=`<g transform="translate(${f1(ax+P.dx)} ${f1(ay+P.dy)}) scale(${f1(s)}) translate(${f1(-ax)} ${f1(-ay)})">${raw}</g>`;
 if(edit&&S.propSel===-2)o+=`<rect x="${f1(NUMBOX.x0-6)}" y="${f1(NUMBOX.y0-6)}" width="${f1(NUMBOX.x1-NUMBOX.x0+12)}" height="${f1(NUMBOX.y1-NUMBOX.y0+12)}" rx="8" fill="none" stroke="#8E1330" stroke-width="1.6" stroke-dasharray="5 4"/>`;return o}
function numbersRaw(st){const n=(st.num||'').replace(/[^0-9]/g,'').slice(0,2);if(!n)return'';if(st.numKind==='balloon')return foilNumSvg(st,n);const c=st.numCol;const x=st.base==='sign'?(st.orient==='portrait'?332:350):st.base==='mirror'?64:st.base==='ring'?70:42,size=n.length>1?96:118;
 const anchor=st.base==='sign'?'middle':'start';{const w=size*.6*n.length,xa=anchor==='middle'?x-w/2:x;NB={x0:xa,x1:xa+w,y0:FLOOR-2-size*.74,y1:FLOOR}}
 return`<linearGradient id="foil" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${shade(c,.55)}"/><stop offset=".35" stop-color="${c}"/><stop offset=".55" stop-color="${shade(c,-.25)}"/><stop offset=".8" stop-color="${shade(c,.3)}"/><stop offset="1" stop-color="${shade(c,-.15)}"/></linearGradient>`+
 `<text x="${x}" y="${FLOOR-2}" text-anchor="${anchor}" font-family="Manrope" font-weight="800" font-size="${size}" fill="url(#foil)" stroke="${shade(c,-.3)}" stroke-width="1.6" stroke-linejoin="round" letter-spacing="-4">${n}</text>`+
 `<text x="${x}" y="${FLOOR-2}" text-anchor="${anchor}" font-family="Manrope" font-weight="800" font-size="${size}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width=".8" letter-spacing="-4" transform="translate(-1.5 -1.5)">${n}</text>`}
function decorFX(st,G){let s='';const KOs=keepOuts(st);const R=rnd(hash('fx'+st.seed+st.base+st.style[st.base]));const list=G.list;
 const fl=st.flowers==='none'?null:flPal(st,st.flowers);
 if(fl){const want=Math.round({light:5,full:8,lush:12}[st.dens]*(st.base==='sign'?1:1.3));const cand=list.filter(b=>b.sz>=10);let n=0;
  for(let i=0;i<cand.length&&n<want;i++){const b=cand[Math.floor(R()*cand.length)];const a=R()*Math.PI*2,x=b.x+Math.cos(a)*b.r*.82,y=b.y+Math.sin(a)*b.r*.82;if(y>FLOOR-6||KOs.some(k=>x>k.x0-4&&x<k.x1+4&&y>k.y0-4&&y<k.y1+4))continue;
   const rr=G.r5*1.05;s+=leafSvg(x,y,(a*180/Math.PI)+50,rr*1.5,'#9FB08C')+leafSvg(x,y,(a*180/Math.PI)-60,rr*1.3,'#8FA47F')+roseSvg(x,y,rr,fl[n%fl.length],R()*360);n++}}
 if(st.ribbons){const warm=st.cols.find(c=>{const[r,g,b]=hex2rgb(c);return!METAL.includes(c)&&r-g>28&&r>180});const rc=st.rcol==='auto'?(warm?shade(warm,.3):'#EFE3CF'):st.rcol;const cand=list.filter(b=>b.sz>=10&&b.z>-.3&&b.y<FLOOR-24).sort((p,q)=>(q.y<FLOOR-60)-(p.y<FLOOR-60)||R()-.5);const want=Math.min(7,Math.round(clamp(list.length/12,2,7)*{light:.7,full:.85,lush:1}[st.dens]));let placed=0;const used=[];
  for(const b of cand){if(placed>=want)break;const x=b.x+(R()-.5)*b.r*.6,y=b.y+b.r*.55,L=Math.min(86,FLOOR-y-4);if(L<14||KOs.some(k=>x>k.x0-8&&x<k.x1+8&&y+L>k.y0&&y<k.y1)||used.some(u=>Math.abs(u[0]-x)<16&&Math.abs(u[1]-y)<40))continue;used.push([x,y]);placed++;
   const w=6+R()*5;s+=`<path d="M${f1(x)} ${f1(y)} c${w} ${f1(L*.18)} ${-w} ${f1(L*.32)} 0 ${f1(L*.5)} s${w} ${f1(L*.32)} 0 ${f1(L*.5)}" fill="none" stroke="${rc}" stroke-width="2.6" stroke-linecap="round" opacity=".97"/><path d="M${f1(x+3)} ${f1(y)} c${w} ${f1(L*.2)} ${-w} ${f1(L*.3)} 1 ${f1(L*.44)}" fill="none" stroke="${shade(rc,-.12)}" stroke-width="2" opacity=".85"/>`+
   `<g transform="translate(${f1(x)} ${f1(y)})"><ellipse cx="-6.5" cy="-1" rx="7.5" ry="4" fill="${rc}" stroke="${shade(rc,-.15)}" stroke-width=".5" transform="rotate(-18)"/><ellipse cx="6.5" cy="-1" rx="7.5" ry="4" fill="${rc}" stroke="${shade(rc,-.15)}" stroke-width=".5" transform="rotate(18)"/><path d="M-2 1 L-7 9 M2 1 L7 9" stroke="${rc}" stroke-width="2.4" stroke-linecap="round"/><circle r="2.8" fill="${shade(rc,-.1)}"/></g>`}}
 return s}
function floPal(st){return st.flo.pal==='match'?matchPal(st):FLOPAL[st.flo.pal][1]}
function tulipSvg(x,y,z,c,rot){const d=shade(c,-.18),l=shade(c,.28);return`<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot|0}) scale(${f1(z)})"><path d="M0 1.6C-4 1-4.300-4-2.900-7.600L0-5.200 2.900-7.600C4.300-4 4 1 0 1.600Z" fill="${d}"/><path d="M0 1.800C-3.700 1.400-4.400-3.400-2.700-7-.9-5-.2-2 0 1.800Z" fill="${c}"/><path d="M0 1.800C3.700 1.400 4.400-3.400 2.700-7 .9-5 .2-2 0 1.800Z" fill="${shade(c,-.07)}"/><path d="M0 1.800C-1.900-.8-1.900-4.700 0-7.400 1.900-4.700 1.900-.8 0 1.800Z" fill="${l}"/></g>`}
// flower sprays: eucalyptus and olive reaching past the ends, big heads in the middle, small ones and gypsophila at the tips
function flowersSvg(st){const L=(st.fstrokes||{})[st.base]||[];if(!L.length)return'';const pal=floPal(st),kind=st.flo.kind;let green='',heads=[];
 L.forEach((pts,si)=>{if(pts.length<2)return;const seg=[];let tot=0;for(let i=1;i<pts.length;i++){const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);seg.push(l);tot+=l}if(tot<6)return;
  const at=d=>{let i=0;while(i<seg.length-1&&d>seg[i]){d-=seg[i];i++}const a=pts[i],b=pts[i+1],t=seg[i]?d/seg[i]:0,dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy)||1;return{x:a[0]+dx*t,y:a[1]+dy*t,tx:dx/n,ty:dy/n}};
  let R=rnd(hash('fl'+st.seed+si));const W=t=>Math.pow(Math.max(0,Math.sin(Math.PI*t)),.6);
  for(let d=5,k=0;d<tot-3;d+=9,k++){R=rnd(hash('fb'+st.seed+si+'|'+k));const q=at(d),w=W(d/tot),ang=Math.atan2(q.ty,q.tx)+(k%2?1:-1)*(.75+R()*.55);green+=branch(q.x,q.y,ang,24+w*16+R()*10,.86,hash('g'+si+k),k%3===1?'olive':'euca')}
  for(const[e,sg]of[[2,-1],[tot-2,1]]){const q=at(e),b=Math.atan2(q.ty,q.tx)+(sg<0?Math.PI:0);for(let k=0;k<3;k++)green+=branch(q.x,q.y,b+(k-1)*.62+(R()-.5)*.2,k===1?44:32,.9,hash('e'+si+k+sg),k===1?'euca':'olive')}
  let j=0;for(let d=4;d<tot-3;d+=8.500){R=rnd(hash('fh'+st.seed+si+'|'+d));const t=d/tot,w=W(t),q=at(d),n=w>.8?3:w>.5?2:1;for(let i=0;i<n;i++,j++){const off=n===1?(R()-.5)*8:(i/(n-1)-.5)*w*25+(R()-.5)*5,x=q.x-q.ty*off+(R()-.5)*3,y=q.y+q.tx*off+(R()-.5)*3,sg=off<0?-1:1,tu=kind==='tulip'?R()<.82:kind==='mix'?j%3===1:false;
    heads.push({x,y,z:(tu?1.500+w*.7:5.200+w*4.600)*(.88+R()*.24),c:pal[(j*2+(R()<.3?1:0))%pal.length],k:tu?'t':'r',rot:tu?Math.atan2(q.tx*sg-.6,-q.ty*sg+(R()-.5)*.8)*180/Math.PI+90:R()*360,o:tu?R()*.6:w*.7+R()*.5})}}
  R=rnd(hash('fg'+st.seed+si));for(let k=0;k<tot/7;k++){const q=at(R()*tot),off=(R()*2-1)*24;heads.push({x:q.x-q.ty*off,y:q.y+q.tx*off,k:'g',o:R()*.5})}});
 heads.sort((a,b)=>a.o-b.o);
 return`<g filter="url(#bowsh)">${green}${heads.map(h=>h.k==='g'?`<g fill="#fff"><circle cx="${f1(h.x)}" cy="${f1(h.y)}" r="1.700"/><circle cx="${f1(h.x+3.400)}" cy="${f1(h.y-2)}" r="1.400"/><circle cx="${f1(h.x-1.400)}" cy="${f1(h.y-3.600)}" r="1.300"/></g>`:h.k==='t'?tulipSvg(h.x,h.y,h.z,h.c,h.rot):roseSvg(h.x,h.y,h.z,h.c,h.rot)).join('')}</g>`}
// candidate sprays per base; the suggestion scores them against the current balloons and text and offers the freest one first, cycling on each tap
function flowerCands(st){const b=st.base,arc=(cx,cy,r,a0,a1)=>{const q=[],st_=a1>a0?4:-4;for(let a=a0;st_>0?a<=a1:a>=a1;a+=st_)q.push([cx+r*Math.cos(a*Math.PI/180),cy+r*Math.sin(a*Math.PI/180)]);return q};
 if(b==='ring'){const{cx,cy,r}=RING,A=(a0,a1)=>arc(cx,cy,r,a0,a1);return[[A(146,234),A(-44,6)],[A(-34,54),A(186,214)],[A(236,304)],[A(196,256),A(16,64)],[A(-74,-14),A(124,164)],[A(96,156),A(-56,-16)],[A(150,210),A(-30,30)]]}
 if(AR[b]){const a=AR[b].big,rr=(a.x1-a.x0)/2,cx=(a.x0+a.x1)/2,cy=a.top+rr,A=(a0,a1)=>arc(cx,cy,rr,a0,a1);if(b==='arch2'){const q=AR.arch2.small,qr=(q.x1-q.x0)/2,Q=(a0,a1)=>arc((q.x0+q.x1)/2,q.top+qr,qr,a0,a1);return[[A(196,262)],[A(236,304)],[A(278,340)],[A(196,250),Q(276,344)],[Q(250,330)],[A(184,232),Q(290,350)]]}const side=(x,y0,y1)=>[[x,y0],[x+(x<cx?-2:2),(y0+y1)/2],[x,y1]];
  return[[A(196,262),side(a.x1,a.bot-150,a.bot-80)],[A(278,344),side(a.x0,a.bot-150,a.bot-80)],[A(236,304)],[side(a.x0,cy-10,cy+80),side(a.x1,a.bot-130,a.bot-70)],[A(184,232),A(308,356)],[side(a.x0,a.bot-120,a.bot-40),A(292,340)]]}
 if(b==='sign'){const B=board(st),TL=[[B.x+4,B.y+B.h*.34],[B.x+2,B.y+B.h*.14],[B.x+10,B.y+2],[B.x+B.w*.42,B.y-2]],BR=[[B.x+B.w-2,B.y+B.h*.66],[B.x+B.w+2,B.y+B.h*.88],[B.x+B.w*.6,B.y+B.h+2]],TR=[[B.x+B.w-4,B.y+B.h*.34],[B.x+B.w-2,B.y+B.h*.14],[B.x+B.w-10,B.y+2],[B.x+B.w*.58,B.y-2]],BL=[[B.x+2,B.y+B.h*.66],[B.x-2,B.y+B.h*.88],[B.x+B.w*.4,B.y+B.h+2]];
  return[[TL,BR],[TR,BL],[[[B.x+B.w*.2,B.y-2],[B.x+B.w*.5,B.y-6],[B.x+B.w*.8,B.y-2]]],[TL],[TR],[BR,TL.slice(1)]]}
 if(b==='mirror'){const M=mirrorGeom(st),rr=(M.x1-M.x0)/2,cx=(M.x0+M.x1)/2,cy=M.top+rr;return[[arc(cx,cy,rr+3,194,256)],[arc(cx,cy,rr+3,284,346)],[arc(cx,cy,rr+3,236,304)],[[[M.x0,M.bot-90],[M.x0-3,M.bot-50],[M.x0+4,M.bot-10]]]]}
 return[]}
function flowerPreset(st){const C=flowerCands(st);if(!C.length)return[];const G=garland(st),KO=keepOuts(st);
 const score=set=>{let sc=0;for(const pts of set)for(const[x,y]of pts){for(const b of G.list)if(Math.hypot(b.x-x,b.y-y)<b.r+8)sc+=b.r>12?1.2:.6;for(const k of KO)if(x>k.x0-10&&x<k.x1+10&&y>k.y0-10&&y<k.y1+10)sc+=3}return sc};
 const order=C.map((c,i)=>[score(c)+i*.01,i]).sort((p,q)=>p[0]-q[0]);st.floPreI=((st.floPreI??-1)+1)%order.length;return C[order[st.floPreI][1]].map(p=>p.map(q=>[...q]))}
function propsSvg(st,edit){let s='';(st.props||[]).forEach((p,i)=>{if(!p.img)return;const h=p.h,w=h*p.ar,x=p.x-w/2,y=FLOOR+3-h-(p.lift||0);
  if(!p.lift)s+=floorShadow(p.x,w*.46);s+=`<g data-k="${i}"${p.flip?` transform="translate(${f1(2*p.x)} 0) scale(-1 1)"`:''}><image href="${p.img}" x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" preserveAspectRatio="xMidYMax meet"${st.propEdge?' filter="url(#cutedge)"':''}/></g>`;
  if(edit&&i===st.propSel)s+=`<rect x="${f1(x-6)}" y="${f1(y-6)}" width="${f1(w+12)}" height="${f1(h+12)}" rx="8" fill="none" stroke="#8E1330" stroke-width="1.6" stroke-dasharray="5 4"/>`});return s}
function doorBow(st){if(st.base!=='door'||!st.biz.bow)return'';const cx=200,cy=208,k=.95;return satinBow(cx,cy,k,st.biz.bowcol,'sbdoor',[[[cx-5,cy+8],[cx-18,cy+70],[cx-34,FLOOR-80],[cx-56,FLOOR-4]],[[cx+5,cy+8],[cx+20,cy+72],[cx+34,FLOOR-70],[cx+58,FLOOR-2]]])}
const DEFS=`<radialGradient id="shadow"><stop offset="0" stop-color="#3A2A20" stop-opacity=".28"/><stop offset="1" stop-color="#3A2A20" stop-opacity="0"/></radialGradient>
<linearGradient id="goldv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3DFAE"/><stop offset=".45" stop-color="#C9A36A"/><stop offset=".7" stop-color="#9C7A43"/><stop offset="1" stop-color="#E4C88D"/></linearGradient>
<linearGradient id="goldring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6E3B4"/><stop offset=".3" stop-color="#C9A36A"/><stop offset=".55" stop-color="#8E6E3C"/><stop offset=".8" stop-color="#E9CF96"/><stop offset="1" stop-color="#B38B4F"/></linearGradient>
<linearGradient id="goldtxt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9D29C"/><stop offset=".5" stop-color="#C9A36A"/><stop offset="1" stop-color="#A9844C"/></linearGradient>
<linearGradient id="plinth" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#E9E0D4"/><stop offset=".4" stop-color="#FFFDF9"/><stop offset="1" stop-color="#D9CDBE"/></linearGradient>
<linearGradient id="curtainSheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
<filter id="water" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter>
<linearGradient id="woodlight" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient>
<radialGradient id="clothvol" cx="45%" cy="38%" r="65%"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></radialGradient>
<radialGradient id="clothbase" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".6" stop-color="#F7F4EF"/><stop offset="1" stop-color="#E6E1D9"/></radialGradient><linearGradient id="drape" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#F6F3EE"/><stop offset="1" stop-color="#E4DED5"/></linearGradient><filter id="soft" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.6"/></filter>
<filter id="bowsh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="1.2" dy="2.6" stdDeviation="2.2" flood-color="#3A1A12" flood-opacity=".22"/></filter><filter id="wc" x="-15%" y="-15%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="4"/><feGaussianBlur stdDeviation=".7"/></filter>
<filter id="neonglow" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur in="SourceGraphic" stdDeviation="1.4" result="a"/><feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b"/><feComponentTransfer in="b" result="b2"><feFuncA type="linear" slope=".45"/></feComponentTransfer><feMerge><feMergeNode in="b2"/><feMergeNode in="a"/></feMerge></filter><filter id="cutedge" x="-12%" y="-8%" width="124%" height="118%"><feMorphology in="SourceAlpha" operator="dilate" radius="2.4" result="d"/><feFlood flood-color="#FFFFFF"/><feComposite in2="d" operator="in" result="edge"/><feGaussianBlur in="d" stdDeviation="2.6" result="b"/><feOffset in="b" dx="1.6" dy="2.4" result="o"/><feFlood flood-color="#3A1A12" flood-opacity=".25"/><feComposite in2="o" operator="in" result="sh"/><feMerge><feMergeNode in="sh"/><feMergeNode in="edge"/><feMergeNode in="SourceGraphic"/></feMerge></filter><linearGradient id="shopwin" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#5E6A73"/><stop offset=".55" stop-color="#454E55"/><stop offset="1" stop-color="#3A3F44"/></linearGradient><linearGradient id="shopdoor" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#6C7A84"/><stop offset=".6" stop-color="#4C565D"/><stop offset="1" stop-color="#3E4449"/></linearGradient>
<linearGradient id="glass" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#9DAFBF"/><stop offset=".45" stop-color="#7C8C99"/><stop offset=".62" stop-color="#6B6E70"/><stop offset="1" stop-color="#5C5048"/></linearGradient>`;
/** What stands behind the balloons, the balloons themselves (with their colours) and what stands in front. */
function layers(st,opt={}){const G=opt.bare?{list:[],cnt:{18:0,12:0,10:0,5:0},r5:5,r10:10,r12:12}:garland(st),mini=opt.mini;
 let defs=DEFS;st.cols.forEach((c,i)=>{defs+=balloonGrad('b'+i,c,false)+balloonGrad('d'+i,c,true)});
 const part=(p,x)=>x?`<g data-p="${p}">${x}</g>`:'';
 let base='';
 if(st.base==='ring')base=ringSvg(st);
 else if(st.base==='sign')base=easelSvg(st);
 else if(st.base==='mirror')base=mirrorSvg(mirrorGeom(st),st,mini);
 else if(isBiz(st.base))base='';
 else{const A=AR[st.base];base=part('pbig',archPanel('big',A.big,st,mini))+(mini?'':part('text',vinylSvg(st)))+(A.small?part('psmall',archPanel('small',A.small,st,mini))+(mini?'':part('text2',vin2Svg(st))):'')}
 const balls=G.list.map((b,i)=>({x:b.x,y:b.y,r:b.r,z:b.z,c:colourOf(i,b,st),rot:(((b.n??i)*47)%60)-30,i:b.n??i}));
 const bows=['arch1','arch2'].includes(st.base)?panelBow('big',AR[st.base].big,st)+(AR[st.base].small?panelBow('small',AR[st.base].small,st):''):'';
 const back=part('base',base)+(mini?'':part('neon',neonSvg(st)))+(!mini&&hasAddon(st)?part('mirror',mirrorSvg(mirrorGeom(st),st)):'');
 const front=part('bow',bows)+(mini===true?'':part('flowers',flowersSvg(st))+part('bow',doorBow(st))+part('props',propsSvg(st,false))+part('peds',pedestalsSvg(st))+part('roses',decorFX(st,G))+part('num',numbersSvg(st,false)));
 return{defs:`<defs>${defs}</defs>`,room:sceneBack(st),back,balls,front,G}}
function ballsSvg(balls,st){return balls.map(b=>`<ellipse cx="${f1(b.x)}" cy="${f1(b.y)}" rx="${f1(b.r)}" ry="${f1(b.r*1.04)}" transform="rotate(${b.rot} ${f1(b.x)} ${f1(b.y)})" fill="url(#${b.z<-.42?'d':'b'}${Math.max(0,st.cols.indexOf(b.c))})"/>`).join('')}

// pictures of figures: cut to their edge, a plain background taken away
function trimURL(data,W,H){let x0=W,y0=H,x1=-1,y1=-1;const d=data.data;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(d[(y*W+x)*4+3]>16){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
 if(x1<0){x0=0;y0=0;x1=W-1;y1=H-1}const c=document.createElement('canvas');c.width=x1-x0+1;c.height=y1-y0+1;const t=document.createElement('canvas');t.width=W;t.height=H;t.getContext('2d').putImageData(data,0,0);c.getContext('2d').drawImage(t,-x0,-y0);return{url:c.toDataURL('image/png'),ar:c.width/c.height}}
function removeBg(src,W,H){const out=new ImageData(new Uint8ClampedArray(src.data),W,H),d=out.data;let r=0,g=0,b=0,n=0;const add=i=>{r+=d[i];g+=d[i+1];b+=d[i+2];n++};for(let x=0;x<W;x+=2){add(x*4);add(((H-1)*W+x)*4)}for(let y=0;y<H;y+=2){add(y*W*4);add((y*W+W-1)*4)}r/=n;g/=n;b/=n;
 const tol=46,dist=i=>Math.abs(d[i]-r)+Math.abs(d[i+1]-g)+Math.abs(d[i+2]-b),seen=new Uint8Array(W*H),q=[];const push=p=>{if(!seen[p]&&dist(p*4)<tol*1.7){seen[p]=1;q.push(p)}};
 for(let x=0;x<W;x++){push(x);push((H-1)*W+x)}for(let y=0;y<H;y++){push(y*W);push(y*W+W-1)}
 while(q.length){const p=q.pop(),x=p%W,y=(p-x)/W;d[p*4+3]=dist(p*4)<tol?0:Math.min(d[p*4+3],110);if(d[p*4+3]===0){if(x>0)push(p-1);if(x<W-1)push(p+1);if(y>0)push(p-W);if(y<H-1)push(p+W)}}return out}
// ---------- the door to the rest of the shop ----------
// Everything outside works with a plain design object; these set it as the current one for a moment.
function withS(st,fn){const old=S;S=st;try{return fn()}finally{S=old}}
/** Ids are per picture: several drawings live on one page. */
const own=(svg,k)=>svg.replace(/id="([^"]+)"/g,`id="${k}$1"`).replace(/url\(#([^)]+)\)/g,`url(#${k}$1)`).replace(/href="#([^"]+)"/g,`href="#${k}$1"`);
let UID=0;
/** The ready garland and the drawn lines as lines only: what the detailed editor understands. */
export const asLines=st=>withS(st,()=>{const l=st.style[st.base]==='free'?[]:baseSpines(st).map(sp=>sp.pts.filter((_,i)=>i%3===0||i===sp.pts.length-1).map(p=>[Math.round(p[0]),Math.round(p[1])]));return[...l,...(st.strokes[st.base]||[])]});
export const newDesign=()=>DEFAULT();
export const mergeDesign=d=>{const n=normalize(d);if(n){n.wall=/^#[0-9a-f]{6}$/i.test(d.wall||'')?d.wall:n.wall;if(!['paper','garden','night'].includes(n.scene))n.scene=n.scene==='garden'?'garden':n.scene==='night'?'night':'paper'}return n};
export const cloneDesign=st=>{const im=[st.panel.big.img,st.panel.small.img,st.sign.img,st.ringPrint.img,(st.props||[]).map(p=>[p.img,p.orig,p.cut])],c=JSON.parse(JSON.stringify(st,(k,v)=>k==='img'||k==='orig'||k==='cut'?undefined:v));
 c.panel.big.img=im[0];c.panel.small.img=im[1];c.sign.img=im[2];c.ringPrint.img=im[3];c.props.forEach((p,i)=>{[p.img,p.orig,p.cut]=im[4][i]});return c};
export const withoutPictures=st=>stripImgs(cloneDesign(st));
/** The three layers of the big scene, each a piece of SVG with its own ids. */
export function drawLayers(st){return withS(st,()=>{const l=layers(st);return{room:l.room,back:l.back,front:l.front,frontKey:l.front+(st.numBase?st.cols.join():''),defs:l.defs,balls:l.balls,cnt:l.G.cnt,box:NUMBOX}})}
/** One layer as the inside of an <svg>, with ids nobody else has. */
/** Only the balloons: enough while a line is being drawn. */
export const ballsOf=st=>withS(st,()=>garland(st).list.map((b,i)=>({x:b.x,y:b.y,r:b.r,z:b.z,c:colourOf(i,b,st),rot:(((b.n??i)*47)%60)-30,i:b.n??i})));
export const seal=(svg)=>own(svg,'q'+(++UID)+'_');
/** A small picture of a design (choices in the dock). */
export function drawMini(st,opt={}){return withS(st,()=>{const l=layers(st,{mini:opt.full?false:'mini',bare:opt.bare}),k='m'+(++UID)+'_';return own(l.defs+(opt.room===false?'':l.room)+l.back+`<g>${ballsSvg(l.balls,st)}</g>`+l.front,k)})}
export const countBalloons=st=>withS(st,()=>garland(st));
export const sprayFlowers=st=>withS(st,()=>flowerPreset(st));
export const ideasFor=(st,surf)=>withS(st,()=>textIdeas(surf,st.txt));
export const rawNumber=st=>withS(st,()=>{numbersRaw(st);return NB});
export const freeSideOf=st=>withS(st,()=>freeSide(st));
export const boardOf=st=>board(st);
/** Where each pedestal stands now (x in units), one number per pedestal. */
export const pedPlaces=st=>withS(st,()=>{const n=(st.base==='mirror'||st.base==='sign')?Math.min(st.peds.n,2):st.peds.n,x=pedSlots(st).map(q=>q.x);while(x.length<n)x.push(Math.min(380,(x[x.length-1]??170)+60));return x.slice(0,n)});
export const mirrorOf=st=>mirrorGeom(st);
export const petals=(c,x,y,r)=>roseSvg(x,y,r,c,20);
export{FLOOR,AR,RING,COLGROUPS,COLS,METAL,MIXES,BOWCOLS,DRAPECOLS,PRINTFILLS,CLOTHS,FONTS,TEXTCOL,BASES,STYLES,SIZES,ARTS,NEONC,NUMCHROME,PEDKINDS,PEDTOPS,FLOKINDS,FLOPAL,FLOWERS,EVS,hasLines,isBiz,hasAddon,lum,shade,hex2rgb,rnd,hash,fmtDate,ordMk,ordEn,possEn,satinBow,removeBg,trimURL,stripImgs};
