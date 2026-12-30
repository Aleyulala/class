/* izle-1.js: Plus UI sitelerinin ortak tam ekran görüntüleyicisi (resim, video, ses, YouTube, çerçeve, siteye özel içerik).
   Derlemesiz tek dosya; görünüşü izle-1.css'te. Kullanımı: plusIzle.ac(liste, sira, ayar). Geçmişe (Geri tuşuna) dokunmaz: onu site yönetir. */
(()=>{
 'use strict';
 if(window.plusIzle)return;
 const SURUM='1.0.0',D=document,KE=D.documentElement,BET=D.currentScript;
 const{min,max,abs,round,floor,hypot}=Math;
 const sik=(v,a,b)=>max(a,min(b,v)),rAF=requestAnimationFrame,saat=()=>performance.now();
 const on=(e,t,f,o)=>{for(const x of t.split(' '))e.addEventListener(x,f,o);};
 const dene=f=>{try{return f()}catch{/* bu tarayıcı bilmiyor ya da izin vermiyor */}};
 const snf=(e,ad,v)=>e.classList.toggle('iz-'+ad,!!v),odak=e=>e?.focus?.({preventScroll:true}),kare=e=>e.getBoundingClientRect(),canli_=(e,v)=>{e.style.willChange=v?'transform':''};
 const EGRI='cubic-bezier(.2,0,0,1)',BIRAK='pointerup pointercancel';
 const ARA=16;/* iki resim arasındaki boşluk */

 /* == yandaki izle-1.css; sayfanın ilk stili olmalı ki @layer iz her kuralı geçsin == */
 let stil=null;
 if(window.plusIzleStil!==false&&BET?.src&&!D.querySelector('link[href*="izle-1.css"]')){
 try{
  const a=new URL('izle-1.css',BET.src);a.search=new URL(BET.src).search;
  stil=D.createElement('link');stil.rel='stylesheet';stil.href=a.href;D.head.prepend(stil)
 }catch{/* adres okunamadı: stili site bağlar */}
 }

 /* == küçük yardımcılar == */
 const el=(ad,sinif,oz,...ic)=>{
 const e=D.createElement(ad);if(sinif)e.className=sinif;if(oz instanceof Node){ic.unshift(oz);oz=0}
 for(const[k,v]of Object.entries(oz||{}))if(v!=null&&v!==false){if(k==='yazi')e.textContent=v;else e.setAttribute(k,v===true?'':v);}
 e.append(...ic.filter(Boolean));return e
 };
 const ye=(ad,yazi,sinif)=>el(ad,sinif,{yazi});
 /* kendi çizdiğimiz ince simgeler; "*" ile başlayan parça dolu boyanır, "." ile başlayan kalın noktadır */
 const SIM={
 geri:'M19.5 12H5|M11 5.5 4.5 12l6.5 6.5',x:'M6 6l12 12|M18 6 6 18',uc:'.M12 5.5h.01|.M12 12h.01|.M12 18.5h.01',
 tam:'M4 9V5a1 1 0 0 1 1-1h4|M15 4h4a1 1 0 0 1 1 1v4|M20 15v4a1 1 0 0 1-1 1h-4|M9 20H5a1 1 0 0 1-1-1v-4',
 kucult:'M9 4v4a1 1 0 0 1-1 1H4|M20 9h-4a1 1 0 0 1-1-1V4|M15 20v-4a1 1 0 0 1 1-1h4|M4 15h4a1 1 0 0 1 1 1v4',
 kayan:'M10 19H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3|M14 13.5h6a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-3.5a1 1 0 0 1 1-1z',
 buyut:'M14 5h5v5|M19 5l-6.5 6.5|M10 19H5v-5|M5 19l6.5-6.5',
 boy:'M20 11 11 20|M20 16l-4 4|M20 6 6 20',
 uzak:'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z|M15.2 15.2 20 20|M8 10.5h5',
 yakin:'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z|M15.2 15.2 20 20|M8 10.5h5|M10.5 8v5',
 dondur:'M19.5 12a7.5 7.5 0 1 1-2.4-5.5|M19.5 3.5v4.3h-4.3',yine:'M4.5 12a7.5 7.5 0 1 0 2.4-5.5|M4.5 3.5v4.3h4.3',
 indir:'M12 4v11|M7.5 10.8 12 15.3l4.5-4.5|M5 20h14',
 paylas:'M3.7 12a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0|M15.7 5.8a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0|M15.7 18.2a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0|M8 10.9l7.9-4|M8 13.1l7.9 4',
 bilgi:'M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z|M12 11.2V16|.M12 8.1h.01',
 oynat:'*M8.2 5.4v13.2c0 .5.55.8.97.54l10.3-6.6a.64.64 0 0 0 0-1.08l-10.3-6.6a.64.64 0 0 0-.97.54z',dur:'*M7.5 5.5h2.5v13H7.5z|*M14 5.5h2.5v13H14z',
 onceki:'M6.5 6v12|*M17.5 6.8v10.4L9.8 12z',sonraki:'M17.5 6v12|*M6.5 6.8v10.4l7.7-5.2z',
 geri10:'M12 5a7.7 7.7 0 1 1-7.7 7.7|M12.2 2.2 9.3 5l2.9 2.8|M9.4 11.3l1.5-1v5|M14.2 10.3c1 0 1.5.9 1.5 2.5s-.5 2.5-1.5 2.5-1.5-.9-1.5-2.5.5-2.5 1.5-2.5z',
 ileri10:'M12 5a7.7 7.7 0 1 0 7.7 7.7|M11.8 2.2 14.7 5l-2.9 2.8|M9.4 11.3l1.5-1v5|M14.2 10.3c1 0 1.5.9 1.5 2.5s-.5 2.5-1.5 2.5-1.5-.9-1.5-2.5.5-2.5 1.5-2.5z',
 ses:'M4 9.5v5h3.3L12 18.5v-13L7.3 9.5z|M15.3 9a4.2 4.2 0 0 1 0 6|M17.8 6.5a7.7 7.7 0 0 1 0 11',sessiz:'M4 9.5v5h3.3L12 18.5v-13L7.3 9.5z|M16 9.5l5 5|M21 9.5l-5 5',
 sol:'M14.5 6l-6 6 6 6',sag:'M9.5 6l6 6-6 6',bag:'M10 13.5a4 4 0 0 0 5.7.4l2.7-2.7a4 4 0 0 0-5.7-5.7l-1.2 1.2|M14 10.5a4 4 0 0 0-5.7-.4l-2.7 2.7a4 4 0 0 0 5.7 5.7l1.2-1.2',
 dis:'M14 4h6v6|M20 4l-9 9|M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4',yazi:'M6 3.5h8.5L18.5 7.5v13H6z|M9 11.5h6|M9 15.5h6',
 slayt:'M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z|*M10.2 8.8v6.4L15 12z',
 doldur:'M5 5h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z|M9.5 9.5 7 12l2.5 2.5|M14.5 9.5 17 12l-2.5 2.5',
 tekrar:'M5 11V9a3 3 0 0 1 3-3h11|M16.2 3.2 19 6l-2.8 2.8|M19 13v2a3 3 0 0 1-3 3H5|M7.8 20.8 5 18l2.8-2.8',
 hiz:'M5 18.5a9 9 0 1 1 14 0|M12 14l4-4.5',tik:'M5 12.5l4.5 4.5L19 7.5',
 resim:'M5 4.5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1z|M4.5 17l4.8-5 3.6 3.7 2.3-2.2 4.3 4|M15 9a1.2 1.2 0 1 0 2.4 0A1.2 1.2 0 1 0 15 9',
 nota:'M9 17.5V6l10.5-2v11.5|M4 17.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0|M14.5 15.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0',
 };
 const sim=ad=>{
 const N='http://www.w3.org/2000/svg',s=D.createElementNS(N,'svg');
 ozn(s,'viewBox','0 0 24 24');ozn(s,'class','iz-i');ozn(s,'aria-hidden','true');
 for(const d of SIM[ad].split('|')){const p=D.createElementNS(N,'path'),o={'*':'iz-dl','.':'iz-nk'}[d[0]];if(o)ozn(p,'class',o);ozn(p,'d',o?d.slice(1):d);s.append(p)}
 return s
 };
 const dg=(s,ad,is,sinif='',yazi)=>{
 const b=el('button','iz-b '+sinif,{type:'button','aria-label':yazi?null:ad,title:yazi?null:ad},s&&sim(s),yazi&&ye('span',yazi,'iz-by'));
 on(b,'click',e=>{e.stopPropagation();is?.(e)});b.izS=s;return b
 };
 const dgYaz=(b,s,ad)=>{if(s&&b.izS!==s){b.izS=s;b.querySelector('.iz-i')?.replaceWith(sim(s))}if(ad&&b.title!==ad){b.title=ad;ozn(b,'aria-label',ad)}};
 const gor=(e,v)=>{if(e.hidden===!!v)e.hidden=!v;};
 const cagir=(f,...a)=>{if(typeof f==='function')try{return f(...a)}catch(h){console.error('plusIzle:',h)}};
 const sz=t=>{t=max(0,floor(t||0));const s=floor(t/3600),d=floor(t%3600/60),n=String(t%60).padStart(2,'0');return s?`${s}:${String(d).padStart(2,'0')}:${n}`:`${d}:${n}`};
 const okunur=t=>{t=floor(t||0);const d=floor(t/60);return(d?d+' dakika ':'')+t%60+' saniye'};
 const kaba=()=>matchMedia('(pointer:coarse)').matches;
 const az=()=>KE.classList.contains('noMotion')||matchMedia('(prefers-reduced-motion:reduce)').matches;
 const oz=(e,k,v)=>e.style.setProperty(k,v,'important'),dgs=(e,k,v)=>e.style.setProperty('--iz-'+k,v),ozn=(e,k,v)=>e.setAttribute(k,String(v));

 /* == defter (yalnız bu cihazda) == */
 const oku=(k,y)=>{try{const v=JSON.parse(localStorage.getItem('plus-izle-'+k));return v&&typeof v==='object'&&!Array.isArray(v)?v:y}catch{return y}};
 const koy=(k,v)=>{dene(()=>localStorage.setItem('plus-izle-'+k,JSON.stringify(v)))};
 const yerAd=o=>(o.tur==='youtube'?'yt:'+o.yt:/^https?:/.test(o.url)?o.url.replace(/#.*$/,'').slice(0,400):'');
 const yerOku=o=>{const k=yerAd(o),d=oku('yer',{});return k&&Object.hasOwn(d,k)&&d[k]?.z>0?+d[k].z:0};
 function yerYaz(o,z,s,bitti){
 const k=yerAd(o);if(!k||!(s>60))return;const d=oku('yer',{});
 if(bitti||z>=s-15||z<5){if(!Object.hasOwn(d,k))return;delete d[k]}else d[k]={z:round(z),s:round(s),t:Date.now()};
 const a=Object.keys(d);if(a.length>60)for(const x of a.sort((p,q)=>(d[p]?.t||0)-(d[q]?.t||0)).slice(0,a.length-60))delete d[x];
 koy('yer',d)
 }

 /* == gelen veri: güvenilmez; adresler burada süzülür == */
 const TUR={resim:'Resim',video:'Video',ses:'Ses',youtube:'YouTube videosu',cerceve:'Video',ozel:'Belge'};
 const SUNUCU=new Set(['www.youtube.com','www.youtube-nocookie.com','www.blogger.com','www.tiktok.com','www.instagram.com','www.facebook.com','player.vimeo.com','drive.google.com']);
 const YT='https://www.youtube.com';
 const url=u=>{try{return new URL(u,location.href)}catch{return null}};
 const adres=u=>{
 if(typeof u!=='string'||!(u=u.trim()))return'';
 if(/^data:/i.test(u))return/^data:(image|video|audio)\//i.test(u)?u:'';
 const a=url(u);return a&&(a.protocol==='https:'||a.protocol==='blob:'||(a.protocol==='http:'&&a.origin===location.origin))?a.href:''
 };
 const bag=u=>{const a=typeof u==='string'&&u.trim()?url(u.trim()):null;return a&&/^https?:$/.test(a.protocol)?a.href:''};
 const yz=(v,u=300)=>(typeof v==='string'||typeof v==='number'?String(v).replace(/\s+/g,' ').trim().slice(0,u):'');
 function duzelt(h){
 const b=h&&typeof h==='object'?h:{},tur=typeof b.tur==='string'&&Object.hasOwn(TUR,b.tur)?b.tur:'resim';
 /* R resim, V video, S ses, C çerçeve (YouTube dahil), Z siteye özel */
 const o={asil:h,tur,R:tur==='resim',V:tur==='video',S:tur==='ses',C:tur==='youtube'||tur==='cerceve',Z:tur==='ozel',url:adres(b.url),kucuk:adres(b.kucuk),ad:yz(b.ad),alt:yz(b.alt,4000),yazar:yz(b.yazar,120),tarih:yz(b.tarih,80),git:bag(b.git),gitAd:yz(b.gitAd,60),en:+b.en>0?+b.en:0,boy:+b.boy>0?+b.boy:0,
  dik:b.dik===true,yt:/^[\w-]{11}$/.test(b.yt)?b.yt:'',basla:+b.basla>0?+b.basla:0,dosyaAdi:yz(b.dosyaAdi,120).replace(/[\\/:*?"<>|]+/g,'_'),eylemler:Array.isArray(b.eylemler)?b.eylemler.filter(x=>x&&typeof x.is==='function'&&yz(x.ad)):[],kur:typeof b.kur==='function'?b.kur:null,getir:typeof b.getir==='function'?b.getir:null,yedek:typeof b.yedek==='function'?b.yedek:null};
 if(!o.dik&&o.en&&o.boy>o.en&&tur!=='resim')o.dik=true;
 if(tur==='cerceve'){const a=o.url&&url(o.url);if(!a||a.protocol!=='https:'||!SUNUCU.has(a.hostname))o.bozuk='Bu içerik burada açılamıyor';}
 else if(tur==='youtube'){if(!o.yt)o.bozuk='Video adresi okunamadı';}
 else if(tur==='ozel'?!o.kur:!o.url&&!o.getir)o.bozuk=tur==='resim'?'Resim açılamadı':'Bu içerik açılamadı';
 return o
 }
 const linki=o=>o.git||(o.tur==='youtube'?(o.yt?YT+'/watch?v='+o.yt:''):bag(o.url));
 const iner=o=>!!o.url&&!o.C;
 /* Blogger boyu adrestedir: /s1600/ad.jpg, /w640-h360-c/ad.jpg, …=s72-c; kesme ekleri atılır */
 const BLG=/^https:\/\/blogger\.googleusercontent\.com\/img\//i;
 const boyla=(u,px)=>{
 if(!BLG.test(u))return u;const b='s'+px;
 if(/=[swh]\d+[\w-]*$/i.test(u))return u.replace(/=[swh]\d+[\w-]*$/i,'='+b);
 if(/\/[swh]\d+(?:-[\w-]*)?\/[^/]*$/i.test(u))return u.replace(/\/[swh]\d+(?:-[\w-]*)?\/([^/]*)$/i,`/${b}/$1`);
 return/\/[\w-]{30,}$/.test(u)?u+'='+b:u
 };
 const ekranBoyu=()=>{const g=max(W,Y)*min(devicePixelRatio||1,3)*.9;return[800,1200,1600,2048].find(x=>x>=g)||2560};

 /* == hareket: hepsi yarıda yakalanabilir == */
 const DURGUN={dur(){}};
 /* EGRI'nin sayısı */
 const egri=k=>{let a=0,b=1,t=k;for(let i=0;i<14;i++){if(.6*t*(1-t)**2+t**3<k)a=t;else b=t;t=(a+b)/2}return t*t*(3-2*t)};
 function akit(f){let c=true,id=0;const t0=saat(),d=t=>{if(c&&f(max(0,t-t0))!==false)id=rAF(d);else c=false;};id=rAF(d);return{dur(){c=false;cancelAnimationFrame(id)}}}
 function canlan(ms,adim,son){
 if(!ms||az()){adim(1);son?.();return DURGUN}
 return akit(t=>{const k=min(1,t/ms);adim(k<1?egri(k):1);if(k===1){son?.();return false}})
 }
 /* yay: bırakılan hızla sürer, sallanmadan hedefe oturur */
 function yay(x,v,h,adim,son,esik=.3,w=17){
 if(az()){adim(h);son?.();return DURGUN}
 const c=x-h,q=v*1000+w*c;
 return akit(t=>{t/=1000;const y=(c+q*t)*Math.exp(-w*t);if((abs(y)<esik&&abs(v)*Math.exp(-w*t)*1000<esik*60)||t>1.6){adim(h);son?.();return false}adim(h+y)})
 }
 const lastik=(d,u)=>(d<0?-1:1)*(1-1/(abs(d)*.55/u+1))*u;/* uçta direnç */

 /* == durum == */
 let L=[],n=0,idx=0,A={},acikMi=false,kayanMi=false,kapaniyor=null,acan=null,dz='dik',W=0,Y=0,p=0,cubukVar=true,fare=false,bkGizledi=false,slaytZ=0,slaytta=false,SU=null,gz=0,KA=null,buyukKayan=false;
 const sl=new Map();/* sıra → sayfa */
 let kok,ic,zemin,sahne,ray,ust,bsl,syi,alt,serit,srt,sag,sol,oks,den,ort,dib,cub,sat,sure,hizB,alan_,gez,kart,bil,canli,tut,atl,etk,yuk,ssy,kb,kbAd,sesK,ayr,mnu,B={};
 const cur=()=>sl.get(idx),O=()=>L[idx];
 const olay=()=>{const o=O();D.dispatchEvent(new CustomEvent('plus-izle',{detail:{acik:acikMi,kayan:kayanMi,i:idx,oge:o?.asil,oynuyor:!!(acikMi&&SU?.oynuyor)}}))};

 /* == kabuk == */
 function yap(){
 const d=(c,o,...i)=>el('div',c,o,...i);
 kok=d('iz');if('showPopover'in kok)ozn(kok,'popover','manual');kok.hidden=true;
 zemin=d('iz-zmn');ray=d('iz-ray');sahne=d('iz-shn',ray);
 B={
  kapat:dg('geri','Kapat (Esc)',()=>kapat()),onceki:dg('onceki','Önceki',()=>git(idx-1)),sonraki:dg('sonraki','Sonraki',()=>git(idx+1)),
  uzak:dg('uzak','Uzaklaştır (−)',()=>adimla(-1)),yakin:dg('yakin','Yakınlaştır (+)',()=>adimla(1)),dondur:dg('dondur','Döndür (R)',()=>dondur()),indir:dg('indir','İndir',()=>indir()),paylas:dg('paylas','Paylaş',()=>paylas()),
  ayr:dg('bilgi','Ayrıntılar (I)',()=>ayrinti()),tam:dg('tam','Tam ekran (F)',()=>tamDegis()),kayan:dg('kayan','Küçük pencere',()=>kayanYap(true)),menu:dg('uc','Diğer',()=>menu()),
  s10:dg('geri10','10 saniye geri (J)',()=>atla(-10)),oyn:dg('oynat','Oynat (K)',()=>oynatDur(),'iz-oy'),i10:dg('ileri10','10 saniye ileri (L)',()=>atla(10)),o2:dg('onceki','Önceki',()=>git(idx-1)),s2:dg('sonraki','Sonraki',()=>git(idx+1)),
  ses:dg('ses','Sesi kapat (M)',()=>sustur()),kayan2:dg('kayan','Küçük pencere',()=>kayanYap(true)),tam2:dg('tam','Tam ekran (F)',()=>tamDegis()),
  kOyn:dg('oynat','Oynat',()=>oynatDur()),kBoy:dg('boy','Boyunu değiştir',()=>kayanBoy()),kBuy:dg('buyut','Büyüt',()=>kayanYap(false)),kKap:dg('x','Kapat',()=>kapat()),
 };
 for(const k of['ayr','menu'])ozn(B[k],'aria-expanded','false');
 bsl=d('iz-ad');syi=d('iz-sy');
 ust=d('iz-ust',{role:'toolbar','aria-label':'Araçlar'},B.kapat,d('iz-bs',bsl,syi),B.onceki,B.sonraki,B.uzak,B.yakin,B.dondur,B.indir,B.paylas,B.ayr,B.tam,B.kayan,B.menu);
 srt=d('iz-srt');serit=d('iz-srd',{role:'group','aria-label':'Bütün ögeler'},srt);
 const eyl=d('iz-ey',{},...[['paylas','Paylaş',paylas],['indir','İndir',indir],['dondur','Döndür',()=>dondur()],['bilgi','Ayrıntılar',()=>ayrinti()]].map(([s,a,f])=>(B['e_'+s]=dg(s,a,f,'iz-e',a))));
 alt=d('iz-alt',serit,eyl);
 sol=dg('sol','Önceki (←)',()=>git(idx-1));sag=dg('sag','Sonraki (→)',()=>git(idx+1));oks=d('iz-oks',sol,sag);
 /* oynatma denetimleri; dik ekranda YouTube'un altındaki alana geçer */
 cub=kaydirac('iz-cub','Konum',{balon:true,bas:()=>{cub.oyn=SU?.oynuyor},sur:(k,son)=>{const S=SU?.sure;if(S)sar(k*S,son);},adim:y=>atla(5*y,true),metin:k=>sz(k*(SU?.sure||0))});
 sesK=kaydirac('iz-ssl','Ses düzeyi',{dikey:true,sur:k=>sesle(k),adim:y=>sesle(sik((SU?.duzey||0)+y*.05,0,1)),metin:k=>'%'+round(k*100)});
 sure=dg('','Kalan süreyi göster',()=>{KA=!KA;denYaz()},'iz-sr');hizB=dg('','Oynatma hızı',()=>hizSec(),'iz-hz');
 ort=d('iz-ort',B.o2,B.s10,B.oyn,B.i10,B.s2);sat=d('iz-sat',sure,el('i','iz-bos'),B.ses,sesK.kutu,hizB,B.kayan2,B.tam2);
 dib=d('iz-dib',cub.kutu,sat);den=d('iz-den',{role:'group','aria-label':'Oynatma'},ort,dib);
 alan_=d('iz-aln');gez=d('iz-gez',dg('sol','Önceki',()=>git(idx-1),'iz-e2','Önceki'),dg('sag','Sonraki',()=>git(idx+1),'iz-e2','Sonraki'));
 kart=d('iz-krt',{role:'group','aria-label':'Sıradaki',hidden:true});bil=d('iz-bil');canli=d('iz-cnl',{role:'status','aria-live':'polite'});
 tut=d('iz-tuk',dg('','Üst çubuğu göster',()=>{cubuk(true);sayac()}));atl=d('iz-atl',{'aria-hidden':'true'});etk=d('iz-etk',{'aria-hidden':'true'});yuk=d('iz-yuk',{'aria-hidden':'true'});ssy=d('iz-ssy',{'aria-hidden':'true'});
 kbAd=d('iz-kad');kb=d('iz-kb',{role:'toolbar','aria-label':'Küçük pencere'},kbAd,B.kOyn,B.kBoy,B.kBuy,B.kKap);
 ayr=yaprak('iz-ayr','Ayrıntılar');mnu=yaprak('iz-mnu','Diğer');
 ic=d('iz-ic',{role:'dialog','aria-modal':'true',tabindex:'-1'},zemin,sahne,yuk,oks,alan_,gez,alt,den,ust,tut,atl,etk,ssy,kart,kb,ayr.kutu,mnu.perde,mnu.kutu,bil,canli);
 kok.append(ic);tamF=ic.requestFullscreen||ic.webkitRequestFullscreen;

 on(sahne,'pointerdown',bas);on(sahne,'pointermove',kay);on(sahne,BIRAK,birak);
 surdur(ort,()=>den.parentNode===ic);surdur(alan_,()=>true,1);
 on(sahne,'dragstart',e=>e.preventDefault());on(sahne,'contextmenu',e=>{if(g?.tip==='touch'&&O().V)e.preventDefault();});
 on(ic,'wheel',tekerlek,{passive:false});on(ic,'pointerdown',dalga,true);on(ic,'touchmove',e=>{if(!kayanMi&&e.cancelable&&!e.target.closest('.iz-yg,.iz-aln,.iz-ozl'))e.preventDefault();},{passive:false});
 on(ic,'pointermove',e=>{if(e.pointerType!=='mouse'||abs(e.movementX)+abs(e.movementY)<1)return;fare=true;snf(ic,'fare',1);if(!kayanMi){if(!cubukVar&&!slaytta)cubuk(true);sayac()}});
 on(ic,'focusin',e=>{if(e.target!==ic&&!cubukVar&&!kayanMi&&e.target.matches(':focus-visible')&&e.target.closest('.iz-ust,.iz-alt,.iz-den'))cubuk(true);sayac()});
 /* sitenin kendi ok gezintisi odağı arkadaki sayfaya kaçırırsa geri alınır; üstte açılan pencereye karışılmaz */
 on(D,'focusin',e=>{const h=e.target,u=h.closest?.('dialog[open],[popover]');if(!acikMi||kayanMi||ic.contains(h)||(u&&!u.contains(kok)))return;const r=e.relatedTarget;odak(r&&r!==ic&&ic.contains(r)&&gorunur(r)?r:ic)});
 /* odak ya da eski tarayıcı kutuyu kaydırırsa yerine alınır (yenilerde overflow: clip) */
 on(ic,'scroll',e=>{const h=e.target;if(h.matches?.('.iz-ic,.iz-shn,.iz-oge,.iz-srd'))h.scrollLeft=h.scrollTop=0;},true);
 seritKur();kayanKur();
 new ResizeObserver(olc).observe(sahne);on(window,'resize',()=>{if(acikMi&&kayanMi)kayanYer(0);});
 on(window,'message',ileti);
 on(D,'fullscreenchange webkitfullscreenchange',tamDegisti);
 on(D,'visibilitychange',()=>{if(D.hidden)yerSakla();else if(wlIste)uyanik(true);});on(window,'pagehide',yerSakla)
 }
 /* Material dalgası: basılan yerden yayılan soluk halka */
 function dalga(e){
 const b=e.target.closest?.('.iz-b');tusla=false;if(!b||az()||e.button>0)return;
 const r=kare(b),c=2*hypot(max(e.clientX-r.left,r.right-e.clientX),max(e.clientY-r.top,r.bottom-e.clientY)),h=el('i','iz-dlg');
 for(const[k,v]of[['width',c],['height',c],['left',e.clientX-r.left-c/2],['top',e.clientY-r.top-c/2]])oz(h,k,v+'px');
 b.append(h);h.animate([{transform:'scale(.2)',opacity:.2},{transform:'scale(1)',opacity:.14,offset:.6},{transform:'scale(1)',opacity:0}],{duration:380,easing:EGRI}).onfinish=()=>h.remove()
 }

 /* == ölçü ve yerleşim == */
 const tamKap=o=>tamda()&&(dz!=='dik'||o.dik);/* çerçeve bütün ekranı mı kaplar */
 function olc(){
 if(!acikMi)return;const w=sahne.clientWidth,h=sahne.clientHeight;if(!w||!h)return;
 const buyuk=abs(w-W)>W*.15||abs(h-Y)>Y*.15;W=w;Y=h;
 duzenle();if(buyuk&&g)vazgec();
 }
 function duzenle(yum){
 if(!acikMi)return;const o=O(),t=o.tur;
 const y=kayanMi?'kayan':Y<500&&W>Y&&(kaba()||W<880)?'yan':W>=880?'pc':'dik';
 if(y!==dz){dz=y;if(mnu.hal)mnu.kapat();if(ayr.hal)ayr.yerles();}
 const dik=dz==='dik',pc=dz==='pc',T=tamda(),cok=n>1,R=t==='resim',C=o.C,V=t==='video',altta=dik&&C&&!tamKap(o)&&!o.dik,S=ic.dataset,iyi=!cur()?.hataVar,Rp=pc&&R&&iyi,on_=cok&&!dik&&(C||o.Z);
 S.dz=dz;S.tur=t;sW=serit.clientWidth||sW;snf(ic,'tek',!cok);snf(ic,'tamda',T);snf(ic,'kap',C&&tamKap(o));snf(ic,'altta',altta);
 const V1={onceki:on_,sonraki:on_,uzak:Rp,yakin:Rp,dondur:Rp,indir:pc&&iyi&&iner(o),paylas:pc&&!!linki(o),ayr:pc,tam:!V&&(T||t!=='ses')&&!!tamF,kayan:C&&!o.bozuk,menu:true,o2:cok,s2:cok,kOyn:!!SU?.bilgi,kayan2:!C,tam2:V?!!(tamF||SU?.m?.webkitEnterFullscreen):altta&&!!tamF,e_paylas:!!linki(o),e_indir:iyi&&iner(o),e_dondur:iyi};
 for(const k in V1)gor(B[k],V1[k]);
 for(const k of['onceki','o2'])B[k].disabled=idx===0;for(const k of['sonraki','s2'])B[k].disabled=idx===n-1;
 gez.firstChild.disabled=sol.disabled=idx===0;gez.lastChild.disabled=sag.disabled=idx===n-1;
 gor(oks,pc&&cok&&R);const gz_=dik&&cok&&!tamKap(o)&&(t==='ozel'||(C&&(o.dik||t==='cerceve'||!iyi||!!SU?.gec)));gor(gez,gz_);snf(ic,'gezv',gz_);gor(alan_,altta);gor(sesK.kutu,pc&&!C);
 for(const k of['tam','tam2'])dgYaz(B[k],T?'kucult':'tam',T?'Küçült (F)':'Tam ekran (F)');
 const ev=altta?alan_:ic;if(den.parentNode!==ev)altta?alan_.prepend(den):ic.insertBefore(den,ust);
 gor(den,!kayanMi&&!!SU&&!o.bozuk&&!cur()?.hataVar&&(altta?!SU.gec:!C));snf(den,'bekle',altta&&!SU?.bilgi);
 for(const s of sl.values())yerles(s,yum);
 if(altta){const a=alan(cur());oz(alan_,'top',a[3]+'px')}
 rayCiz();denYaz();denetle();odakBak()
 }
 /* ögenin yeri [sol, üst, sağ, alt]: resim çubuklar görünürken aralarına sığar, gizlenince ekranı kaplar */
 function alan(s){
 const o=s.o,a=[0,0,W,Y];if(kayanMi){a[3]=Y-48;return a}
 const yanda=ayr.hal&&dz!=='dik';if(yanda)a[2]=W-ayr.en;const u=ust.offsetHeight;
 if(o.R){
  const pc=dz==='pc'&&!tamda();
  if(pc||(dz==='dik'&&cubukVar&&!slaytta)){a[1]=u;a[3]=Y-alt.offsetHeight;if(pc&&n>1){a[0]=64;a[2]-=64}}
  if(!yanda&&ayr.h>0)a[3]=min(a[3],Y-min(ayr.h,ayr.yarim));
 }else if(o.C||o.Z){
  const k=kart.hidden?0:kart.offsetHeight+16;
  if(o.C&&tamKap(o)){a[3]=Y-k;return a}
  a[1]=u;if(dz==='dik'&&o.C&&!o.dik)a[3]=u+round(min(W*9/16,Y*.55));else a[3]=Y-(dz==='dik'&&n>1?64:0)-k;
 }else if(o.S){a[1]=u;a[3]=Y-(den.hidden?0:den.offsetHeight)}
 return a
 }
 function yerles(s,yum){
 s.e.style.left=s.i*(W+ARA)+'px';snf(s.e,'simdi',s.i===idx);s.e.inert=s.i!==idx;/* yandaki sayfa odak almaz */
 let w,h,a;const R=s.o.R;
 if(R){const yn=s.don%180!==0,a=s.nw||3,b=s.nh||2;let f=min(W/(yn?b:a),Y/(yn?a:b));if(s.kesin)f=min(f,2);w=a*f;h=b*f}else{a=alan(s);w=a[2]-a[0];h=a[3]-a[1]}
 s.k.style.left=(R?(W-w)/2:a[0])+'px';s.k.style.top=(R?(Y-h)/2:a[1])+'px';
 if(abs(w-s.w)>.01||abs(h-s.h)>.01){if(R&&s.w&&(yum||s.bk))s.s*=s.w/w;s.w=w;s.h=h;oz(s.k,'width',w+'px');oz(s.k,'height',h+'px')}
 if(s.acilis||(g?.s===s&&g.m!=='bek'&&g.m!=='son'))return;
 const r=dinlen(s);if(!s.bk)gotur(s,r.s,r.x,r.y,yum?220:0);else if(s.s<=r.s*1.02)kucul(s,0);/* ekran döndü, artık sığıyor */else{const k=min(s.s,enCok(s)),q=sinirla(s,k,s.x,s.y);gotur(s,k,q[0],q[1],0)}
 }
 const komsular=()=>{for(const s of sl.values())if(s.i!==idx)yerles(s);};
 /* 1× duruşu: kalan alana bütünüyle sığan ölçek ve ekranın ortasına en yakın yer */
 function dinlen(s){
 if(!s.o.R)return{s:1,x:0,y:0};const a=alan(s);
 const yn=s.don%180!==0,bw=yn?s.h:s.w,bh=yn?s.w:s.h,q=min(1,(a[2]-a[0])/bw,max(60,a[3]-a[1])/bh);
 const y=(o,u,c,d)=>(2*u>d-c-.5?(c+d)/2:sik(o,c+u,d-u)),X=ayr.hal&&dz!=='dik'?(a[0]+a[2])/2:W/2;/* sağda sütun açıkken kalan alanın ortası */
 return{s:q,x:y(X,bw*q/2,a[0],a[2])-W/2,y:y(Y/2,bh*q/2,a[1],a[3])-Y/2}
 }
 /* büyükken gezilebilecek sınır: resmin kenarı ekranın içine girmez */
 function sinirlar(s,k){
 const yn=s.don%180!==0,bw=(yn?s.h:s.w)*k,bh=(yn?s.w:s.h)*k,vw=W-(ayr.hal&&dz!=='dik'?ayr.en:0),vh=Y-(dz==='dik'?min(ayr.h,ayr.yarim):0);
 const f=(b,v,w)=>(b<=v?[(v-w)/2,(v-w)/2]:[v-(b+w)/2,(b-w)/2]);return[f(bw,vw,W),f(bh,vh,Y)]
 }
 const sinirla=(s,k,x,y)=>{const b=sinirlar(s,k);return[sik(x,...b[0]),sik(y,...b[1])]};
 function ciz(s){s.k.style.transform=`translate(${s.x}px,${s.y}px) rotate(${s.a}deg) scale(${s.s})`}
 function gotur(s,k,x,y,ms,son){
 s.anim?.dur();s.anim=null;const a=[s.s,s.x,s.y,s.a],b=[k,x,y,s.don];if(!ms||a.every((v,i)=>abs(v-b[i])<.001))ms=0;
 if(!ms){[s.s,s.x,s.y,s.a]=b;ciz(s);canli_(s.k);son?.();return}
 canli_(s.k,1);
 s.anim=canlan(ms,t=>{[s.s,s.x,s.y,s.a]=a.map((v,i)=>v+(b[i]-v)*t);ciz(s)},()=>{s.anim=null;canli_(s.k);son?.()})
 }

 /* == sayfalar == */
 function sayfaKur(i){
 if(sl.has(i)||i<0||i>=n)return sl.get(i);const o=L[i],s={i,o,e:el('div','iz-oge iz-t-'+o.tur),k:el('div','iz-k'),w:0,h:0,s:1,x:0,y:0,a:0,don:0,nw:o.en,nh:o.boy,bk:false,anim:null,olu:false};
 s.e.append(s.k);ray.append(s.e);sl.set(i,s);
 if(o.bozuk)hata(s,o.bozuk);else if(!o.url&&o.getir)getirt(s);else if(o.R)resimYukle(s);else if(!o.Z)posterKur(s);
 yerles(s);return s
 }
 /* dosyası sonradan gelen öge (sitenin cihazda sakladığı ek): adresi gelince kurulur */
 function adresle(o){return o.istek||=(async()=>o.getir())().then(u=>{o.url=adres(u);if(!o.url)throw 0;}).finally(()=>{o.istek=null})}
 function getirt(s){
 const o=s.o;s.bekliyor=true;if(!o.R)posterKur(s);
 adresle(o).then(()=>{if(s.olu)return;s.bekliyor=false;if(o.R)resimYukle(s);if(s.i===idx){duzenle();if(p===idx)oturdu();}},h=>{s.bekliyor=false;hata(s,yz(h?.message,160)||'Bu içerik açılamadı')})
 }
 function sayfaSok(s){s.olu=true;s.anim?.dur();medyaBitir(s);s.e.remove();sl.delete(s.i)}
 function sayfalar(){
 for(const j of[idx,idx+1,idx-1])sayfaKur(j);
 for(const s of[...sl.values()])if(s.i!==idx&&abs(s.i-p)>=1){if(abs(s.i-idx)>1)sayfaSok(s);else if(s.bk||s.don){s.bk=false;s.don=0;yerles(s)}}/* ayrılan resim ancak ekrandan çıkınca düzelir */
 }
 const img=(u,alt)=>{const e=el('img','iz-r',{alt:alt||'',draggable:'false',decoding:'async',referrerpolicy:'no-referrer'});for(const k of['width','height'])oz(e,k,'100%');oz(e,'max-width','none');oz(e,'max-height','none');e.src=u;return e};
 function resimYukle(s){
 const o=s.o,u=boyla(o.url,ekranBoyu());let k=o.kucuk;
 if(!k&&s.i===idx){const e=kaynakResmi();k=e?adres(e.currentSrc||e.src||''):'';if(e?.naturalWidth&&!s.nw){s.nw=e.naturalWidth;s.nh=e.naturalHeight}}
 if(k&&k!==u){const a=s.r1=img(k);on(a,'load',()=>{if(s.olu||s.nw||!a.naturalWidth)return;s.nw=a.naturalWidth;s.nh=a.naturalHeight;yerles(s);denetle()});on(a,'error',()=>a.remove());s.k.append(a)}
 buyukYukle(s,u)
 }
 /* büyük resim çözülünce küçüğün üstüne konur; oran aynıysa hiçbir şey kıpırdamaz */
 function buyukYukle(s,u,asil){
 const im=img(u,s.o.ad||'Resim');im.fetchPriority=s.i===idx?'high':'low';s.istek=im;
 const oldu=()=>{
  if(s.olu||s.istek!==im)return;s.istek=null;const w=im.naturalWidth||s.nw||3,h=im.naturalHeight||s.nh||2,ayni=s.nw&&abs(s.nw/s.nh-w/h)<.02*w/h;
  s.nw=w;s.nh=h;s.kesin=!/^data:image\/svg|\.svg(\?|$)/i.test(u);s.hazir=true;s.hataVar=false;const eski=[...s.k.children];s.k.append(im);s.e.querySelector('.iz-hta')?.remove();rAF(()=>rAF(()=>{for(const e of eski)e.remove();}));
  yerles(s,!ayni&&!s.acilis);if(s.i===idx){denetle();if(ayr.hal)ayrDoldur();if(slaytta)slaytSay();}
 };
 im.decode().then(oldu,()=>{if(im.complete&&im.naturalWidth)oldu();else if(!s.olu&&s.istek===im){s.istek=null;if(!asil)u===s.o.url?hata(s,'Resim açılamadı'):buyukYukle(s,s.o.url);/* istenen boy yoksa verilen adres */}})
 }
 function posterKur(s){
 const o=s.o,a=o.kucuk&&img(o.kucuk);
 if(o.S){const c=sim('nota'),k=el('div','iz-kp',{},a||c);if(a)on(a,'error',()=>a.replaceWith(c));s.k.append(s.p=k,el('div','iz-sad',ye('b',o.ad||'Ses'),o.yazar&&ye('span',o.yazar)))}
 else if(a){on(a,'error',()=>a.remove());s.k.append(s.p=a)}
 }
 function hata(s,yazi){
 if(s.olu)return;if(s.o.yedek&&s.o.url)return belgele(s);s.hataVar=true;if(s.bk)kucul(s,0);s.e.querySelector('.iz-hta')?.remove();const o=s.o,d=o.tur==='cerceve'?'':linki({...o,git:''}),k=el('div','iz-hta',{role:s.i===idx?'alert':null},sim(o.S?'nota':'resim'),ye('b',yazi));
 if(!o.bozuk)k.append(dg('yine','Yeniden dene',()=>{k.remove();s.hataVar=false;if(o.R){denetle(true);buyukYukle(s,boyla(o.url,ekranBoyu()))}else{medyaBitir(s);medyaKur(s)}if(s.i===idx)duzenle();odak(ic)},'iz-e2 iz-dolu','Yeniden dene'));
 if(d)k.append(dg('dis','Yeni sekmede aç',()=>disAc(d),'iz-e2','Yeni sekmede aç'));
 s.e.append(k);if(s.i===idx&&acikMi){duzenle();cubuk(true)}
 }
 /* tarayıcının açamadığı dosya: site kendi belge görünümünü verdiyse öge ona döner (biçimi, nedeni ve bilgileri orada yazar) */
 function belgele(s){
 const o=s.o,simdi=s.i===idx;o.kur=o.yedek;o.yedek=null;o.tur='ozel';o.R=o.V=o.S=o.C=false;o.Z=true;sayfaSok(s);sayfaKur(s.i);
 if(simdi&&acikMi){duzenle(true);if(p===idx)oturdu();cubuk(true);olay()}
 }
 /* yükleniyor halkası, gecikmeyle */
 let yukZ=0;
 function denetle(yeni){clearTimeout(yukZ);const s=cur(),b=()=>{const c=cur();return acikMi&&c&&!c.hataVar&&(c.o.R?!c.hazir:!!c.bekliyor)};if(!s||(!yeni&&!b()))return snf(yuk,'var');if(!yuk.classList.contains('iz-var'))yukZ=setTimeout(()=>snf(yuk,'var',!!b()),350);}

 /* == şeritte ve sayfalar arasında gezinme == */
 let rayA=null,tusla=false;/* son giriş klavyeden mi */
 function rayCiz(){ray.style.transform=`translate(${-p*(W+ARA)}px,0)`;if(!sg)seritCiz(p);}
 function rayGit(v){rayA?.dur();canli_(ray,1);rayA=yay(p,v,idx,x=>{p=x;rayCiz()},()=>{rayA=null;canli_(ray);sayfalar();oturdu()},.5/(W+ARA))}
 /* sayfa yerine oturunca: oynatılacak öge kurulur */
 function oturdu(){const s=cur();if(acikMi&&s&&!s.hataVar)medyaKur(s);}
 /** başka ögeye geç. hiz: parmağın hızı (sayfa/ms); an: canlandırmadan */
 function git(i,{hiz=0,an=false}={}){
 i=sik(round(+i||0),0,n-1);if(acikMi&&i!==idx&&katIn(()=>git(i,{hiz,an})))return;if(!acikMi||i===idx){if(acikMi&&p!==idx)rayGit(hiz);return}
 const once=cur(),uzak=abs(i-idx)>1;if(once)medyaBitir(once);
 idx=i;bkGizledi=!cubukVar&&!!cur()?.bk;if(kayanMi||D.hidden)an=true;/* gizli sekmede kare döngüsü durur: beklenmez */
 if(an||uzak||az()){rayA?.dur();rayA=null;p=i}
 sayfalar();gecti();
 if(p===i){rayCiz();if(uzak&&!an&&!az())cur().e.animate([{opacity:0},{opacity:1}],140);oturdu()}else rayGit(hiz);
 }
 function gecti(){
 const o=O();birakKaydirac();if(!slaytta)kartKapat();kaynakGizle(null);baslikYaz();seritDoldur();if(mnu.hal)mnu.kapat();if(ayr.hal)ayrDoldur();
 alanDoldur();if(kayanMi)kayanYer(0);duzenle(true);if(tamda())yonKilit();if(!cubukVar&&!(o.R||o.Z))cubuk(true);sayac();const h=cur().e.querySelector('.iz-hta b');canli.textContent=`${idx+1} / ${n}${o.ad?': '+o.ad:''}${h?'. '+h.textContent:''}`;cagir(A.degisince,idx,o.asil);olay()
 }
 function baslikYaz(){const o=O(),a=o.ad||TUR[o.tur];bsl.textContent=kbAd.textContent=a;syi.textContent=ssy.textContent=n>1?`${idx+1} / ${n}`:'';ozn(ic,'aria-label',a)}

 /* küçük resim şeridi: kare 48px, seçili 88px */
 let sg=null,sp=0,sW=0,sGenis=[],sAnim=null;
 function seritCiz(q){
 if(n<2)return;sp=q;const f=floor(q);for(const j of sGenis)if(j!==f&&j!==f+1)srt.children[j]?.style.removeProperty('--iz-g');
 sGenis=[];for(const j of[f,f+1])if(srt.children[j]){dgs(srt.children[j],'g',max(0,1-abs(j-q)).toFixed(3));sGenis.push(j)}
 srt.style.transform=`translateX(${sW/2-48*q-44}px)`
 }
 function seritYap(){
 srt.replaceChildren();sGenis=[];if(n<2)return;
 srt.append(...L.map((o,i)=>{const b=el('button','iz-sd',{type:'button',tabindex:'-1','aria-label':`${i+1}. öge${o.ad?': '+o.ad:''}`},el('span','iz-sk'));on(b,'click',()=>{if(!sg?.oldu)git(i);});return b}))
 }
 function seritDoldur(){
 if(n<2)return;const ks=srt.children,once=srt.querySelector('[aria-current]');if(once){once.removeAttribute('aria-current');once.tabIndex=-1}ozn(ks[idx],'aria-current','true');ks[idx].tabIndex=0;
 for(let j=max(0,idx-24);j<=min(n-1,idx+24);j++){const k=ks[j].firstChild,o=L[j];if(k.firstChild)continue;const u=o.kucuk||(o.R?boyla(o.url,320):''),cz=()=>k.replaceChildren(sim(o.S?'nota':o.Z?'yazi':(o.V||o.C)?'oynat':'resim'));if(!u||o.bozuk){cz();if(o.R&&!o.bozuk&&o.getir)adresle(o).then(()=>{if(L[j]===o&&k.isConnected)k.replaceChildren(img(o.url));},()=>{});continue}const a=img(u);on(a,'error',cz);k.append(a);if((o.V||o.C))k.append(sim('oynat'));}
 }
 function seritKur(){
 const hedef=q=>{const j=sik(round(q),0,n-1);if(j!==idx)git(j,{an:true});};
 on(serit,'pointerdown',e=>{if(e.button>0||n<2)return;slaytDur();sAnim?.dur();sAnim=null;sg={id:e.pointerId,x:e.clientX,p:sp,oldu:false};iz.length=0;ornek(e)});
 on(serit,'pointermove',e=>{if(!sg||e.pointerId!==sg.id||sg.son)return;const d=e.clientX-sg.x;ornek(e);if(!sg.oldu){if(abs(d)<8)return;sg.oldu=true;sg.x=e.clientX;dene(()=>serit.setPointerCapture(e.pointerId));return}let q=sg.p-d/48;q=q<0?lastik(q,2):q>n-1?n-1+lastik(q-n+1,2):q;seritCiz(q);hedef(q)});
 const son=e=>{
  if(!sg||e.pointerId!==sg.id)return;if(!sg.oldu){sg=null;if(sp!==p)seritCiz(p);return}
  sg.son=true;const v=-hiz().x/48,h=sik(round(sp+v*220),0,n-1),bitti=()=>{sAnim=null;const m=sg;setTimeout(()=>{if(sg===m)sg=null;});if(idx!==h)git(h,{an:true});seritCiz(h)};
  sAnim=yay(sp,v,h,q=>{seritCiz(q);hedef(q)},bitti,.004,14)
 };
 on(serit,BIRAK,son)
 }

 /* == parmak ve fare: sahnenin tek durum makinesi == */
 const P=new Map();let g=null,ky=null,iz=[],sonDokun=null,tekZ=0,zincir=null;
 const ornek=e=>{const t=e.timeStamp;iz.push([t,e.clientX,e.clientY]);while(iz.length>2&&t-iz[0][0]>90)iz.shift();};
 const hiz=t=>{const a=iz[0],b=iz[iz.length-1];if(!a||b[0]-a[0]<8||(t&&t-b[0]>90))return{x:0,y:0};return{x:(b[1]-a[1])/(b[0]-a[0]),y:(b[2]-a[2])/(b[0]-a[0])}};
 const orta=(x,y)=>[x-ky.left-W/2,y-ky.top-Y/2];/* sahnenin ortasına göre */
 function bas(e){
 if(e.button>0||!acikMi||e.target.closest('button,a,input,iframe,.iz-ozl'))return;
 if(kayanMi)return kayanTut(e);if(P.size>1)return;
 dene(()=>sahne.setPointerCapture(e.pointerId));
 if(slaytta){slaytDur();P.set(e.pointerId,[e.clientX,e.clientY]);g={m:'son'};return}
 ky=kare(sahne);P.set(e.pointerId,[e.clientX,e.clientY]);const s=cur();
 if(P.size===1){
  /* sayfa neredeyse oturduysa kendi yolunu bitirir; dokunuş her zamanki gibi yorumlanır */
  const akan=abs(p-idx)*(W+ARA)>24;if(akan){rayA?.dur();rayA=null}dur_(s);s.acilis?.();yakala(e.clientX,e.clientY,'bek',e.pointerType);g.akan=akan;iz=[];ornek(e);
  if(s.o.V&&SU?.oynuyor&&!g.akan)g.uzun=setTimeout(()=>{if(g?.m!=='bek'||P.size!==1)return;g.m='hizli';g.eski=SU.hiz;SU.hizla(2);etiket('2× hız')},500);
 }else{birakUzun();cekBit();dur_(s);if(g.m==='ayr')ayr.otur(0);if(!rayA&&abs(p-idx)>.001)rayGit(0);const[a,b]=[...P.values()],o=orta((a[0]+b[0])/2,(a[1]+b[1])/2);g={m:'iki',s,d:max(20,hypot(a[0]-b[0],a[1]-b[1])),o,k:s.s,x:s.x,y:s.y,tip:e.pointerType,oran:1};canli_(s.k,1)}
 }
 const dur_=s=>{s.anim?.dur();s.anim=s.hedef=null};
 /* yarıda kesilen hareketi bitirir: büyükse sınıra, değilse 1× duruşuna (ölçek, yer, açı birlikte) */
 function yerine(s,ms=200){if(s.bk)return otur(s);const r=dinlen(s);gotur(s,r.s,r.x,r.y,ms)}
 /* aşağı çekme nasıl biterse bitsin buradan geçer: çubuklar ve zemin geri gelir */
 let cekte=false,cekA=null;
 function cekBit(){if(!cekte)return;cekte=false;snf(ic,'cek');const a=+zemin.style.opacity;cekA=canlan(220,t=>zeminYaz(a+(1-a)*t))}
 /* ekran döndü: süren hareket geri alınır, parmak kalkana dek beklenir */
 function vazgec(){const s=cur(),m=g.m;birakUzun();cekBit();g={m:'son',s};if(m==='ayr')ayr.otur(ayr.hal);if(p!==idx)rayGit(0);if(s)yerine(s,0);}
 /* başlangıç değerleri: parmak sayısı değişince yeniden alınır, resim sıçramaz */
 function yakala(x,y,m,tip){const s=cur();g={m,s,x0:x,y0:y,p0:p,i0:idx,k:s.s,x:s.x,y:s.y,t:saat(),tip,uzun:0}}
 function birakUzun(){if(!g)return;clearTimeout(g.uzun);if(g.m==='hizli'){SU?.hizla(g.eski||1);etiket('')}}
 function kay(e){
 if(kayanMi)return;if(!P.has(e.pointerId)||!g)return;P.set(e.pointerId,[e.clientX,e.clientY]);const s=g.s;
 if(g.m==='iki'){
  if(P.size<2)return;const[a,b]=[...P.values()],o=orta((a[0]+b[0])/2,(a[1]+b[1])/2),q=hypot(a[0]-b[0],a[1]-b[1])/g.d;g.oran=q;if(!s.o.R||s.hataVar)return;
  const r=dinlen(s),en=enCok(s);let k=g.k*q;if(k<r.s)k=r.s*Math.pow(k/r.s,.45);else if(k>en)k=en*Math.pow(k/en,.3);
  s.s=k;s.x=o[0]-(g.o[0]-g.x)*(k/g.k);s.y=o[1]-(g.o[1]-g.y)*(k/g.k);if(!s.bk&&k>r.s*1.02)buyudu(s);ciz(s);return
 }
 ornek(e);let dx=e.clientX-g.x0,dy=e.clientY-g.y0;
 if(g.m==='bek'){
  if(hypot(dx,dy)<(g.tip==='mouse'?5:9))return;clearTimeout(g.uzun);g.m=karar(s,dx,dy);if(g.m==='sayfa'){rayA?.dur();rayA=null;g.p0=p}if(g.m==='sayfa'||g.m==='son')yerine(s);if(g.m==='son')return;
  const u=hypot(dx,dy),pay=min(1,(g.tip==='mouse'?5:9)/u);g.x0+=dx*pay;g.y0+=dy*pay;dx*=1-pay;dy*=1-pay;/* eşik payı: resim birden atlamaz */
  (g.m==='sayfa'?ray:s.k).style.willChange='transform';if(g.m==='cek'){cekA?.dur();cekte=true;snf(ic,'cek',1);if(s.o.R)kaynakGizle(kaynakResmi());}
 }
 if(g.m==='sayfa'){const q=g.p0-dx/(W+ARA);p=q<0?lastik(q,1):q>n-1?n-1+lastik(q-n+1,1):q;rayCiz()}
 else if(g.m==='gez'){const b=sinirlar(s,s.s),f=(v,[a,c],u)=>(v<a?a+lastik(v-a,u):v>c?c+lastik(v-c,u):v);s.x=f(g.x+dx,b[0],W*.6);s.y=f(g.y+dy,b[1],Y*.6);ciz(s)}
 else if(g.m==='cek'){const o=orta(g.x0,g.y0),q=1-min(.42,max(0,dy)/Y*.62);s.s=g.k*q;s.x=o[0]+dx-(o[0]-g.x)*q;s.y=o[1]+dy-(o[1]-g.y)*q;ciz(s);zeminYaz(1-min(1,max(0,dy)/(Y*.55)))}
 else if(g.m==='ayr')ayr.sur(g.h-dy);
 else if(g.m==='ses'){sesle(sik(g.v0-dy/(Y*.7),0,1));etiket('Ses %'+round((SU?.duzey||0)*100))}
 }
 function karar(s,dx,dy){
 const yatay=abs(dx)>abs(dy);if(g.akan){if(yatay||dy<1.5*abs(dx))return'sayfa';rayGit(0);/* sayfa akarken aşağı çekme */}
 if(s.bk){const b=sinirlar(s,s.s)[0];return yatay&&n>1&&(dx<0?g.x<=b[0]+1:g.x>=b[1]-1)?'sayfa':'gez'}
 if(yatay)return'sayfa';
 if(s.o.V&&tamda()&&dz!=='dik'&&g.x0-ky.left>W/2&&sesOlur()){g.v0=SU.duzey;return'ses'}
 g.h=ayr.h;if(ayr.hal&&dz==='dik')return'ayr';if(dy>0)return'cek';
 if(dz!=='dik'){if(!ayr.hal)ayrinti(true);return'son'}ayr.hazirla(ayrIcerik());return'ayr'
 }
 function birak(e){
 if(kayanMi||!P.has(e.pointerId))return;P.delete(e.pointerId);if(!g)return;const s=g.s,m=g.m;
 if(m==='iki'){
  if(!s.o.R||s.hataVar){if(!P.size){canli_(s.k);if(s.o.V&&!s.hataVar&&abs(g.oran-1)>.08)videoDoldur(g.oran>1);g=null}return}
  if(P.size){const q=[...P.values()][0],r=dinlen(s);if(s.s>r.s*1.02&&s.s<=enCok(s)){const t=g.tip;yakala(q[0],q[1],'gez',t);iz=[]}else{g={m:'son',s};otur(s)}return}
  g=null;otur(s);return
 }
 if(P.size)return;birakUzun();const kesik=e.type==='pointercancel',v=kesik?{x:0,y:0}:hiz(e.timeStamp),G=g,dy=e.clientY-g.y0;g=null;
 if(m==='bek'){yerine(s,160);if(G.akan)return rayGit(0);if(e.type==='pointerup'&&saat()-G.t<600)dokun(e,s,G.tip);}
 else if(m==='sayfa'){
  let h=round(p);if(abs(v.x)>.25)h=G.i0+(v.x<0?1:-1);/* sayfa yoldayken yeni fiske bir sonrakine geçer */h=sik(h,max(0,G.i0-1),min(n-1,G.i0+1));canli_(ray);
  const q=-v.x/(W+ARA);if(h===idx)rayGit(q);else git(h,{hiz:q});
 }else if(m==='gez'){if(s.s>enCok(s)*1.01)otur(s);else suz(s,v);}
 else if(m==='cek'){if(!kesik&&dy>0&&(dy>min(140,Y*.2)||v.y>.55)&&v.y>-.2)return kapat();cekBit();yerine(s,240)}/* sistem parmağı keserse kapanmaz */
 else if(m==='ayr')ayr.birak(v.y);else if(m==='ses')setTimeout(etiket,500,'');
 }
 /* sahnenin dışındaki kutudan (video düğmeleri, çerçevenin altı) başlayan sürükleme: eşik aşılınca sahneye devredilir, aşılmazsa düğme her zamanki gibi basılır */
 function surdur(kutu,olur,yalnizYan){
 let b=null,yut=false;on(kutu,'pointerdown',e=>{yut=false;b=e.button>0||!e.isPrimary||g||kayanMi||!olur()?null:e});
 on(kutu,'pointermove',e=>{if(!b||e.pointerId!==b.pointerId)return;const x=abs(e.clientX-b.clientX),y=abs(e.clientY-b.clientY);if(hypot(x,y)<(e.pointerType==='mouse'?5:9))return;const i=b;b=null;if(yalnizYan&&y>x)return;yut=true;bas({button:0,target:sahne,pointerId:i.pointerId,clientX:i.clientX,clientY:i.clientY,pointerType:i.pointerType,timeStamp:i.timeStamp});kay(e)});
 on(kutu,BIRAK,()=>{b=null});on(kutu,'click',e=>{if(yut&&e.detail){e.preventDefault();e.stopPropagation()}yut=false;/* detail 0: klavye */},true)
 }
 const zeminYaz=v=>{zemin.style.opacity=v};
 /* bırakınca süzülme; sınırda kenara oturur */
 function suz(s,v){
 const b=sinirlar(s,s.s),T=325,ek=(x,vx,[a,c])=>{const h=x+vx*T;if(az())return()=>sik(x,a,c);if(h>=a&&h<=c)return t=>h-vx*T*Math.exp(-t/T);const k=sik(h,a,c),w=.013,d=x-k,q=vx+w*d;return t=>k+(d+q*t)*Math.exp(-w*t)};
 const fx=ek(s.x,v.x,b[0]),fy=ek(s.y,v.y,b[1]);canli_(s.k,1);
 s.anim=akit(t=>{s.x=fx(t);s.y=fy(t);if(t>1900||az()){s.x=sik(s.x,...b[0]);s.y=sik(s.y,...b[1]);ciz(s);s.anim=null;canli_(s.k);return false}ciz(s)})
 }
 /* iki parmak kalkınca yerine ya da kenara oturur */
 function otur(s){
 const r=dinlen(s);if(s.s<=r.s*1.02)return kucul(s);const k=min(s.s,enCok(s)),o=g?.o||[0,0];let x=s.x,y=s.y;if(k!==s.s){x=o[0]-(o[0]-x)*k/s.s;y=o[1]-(o[1]-y)*k/s.s}
 const q=sinirla(s,k,x,y);gotur(s,k,q[0],q[1],220);asilIste(s)
 }

 /* == büyütme == */
 const enCok=s=>{const t=dinlen(s).s;return max(4*t,min(16,(s.nw||0)/(s.w||1)*2))};
 function buyudu(s){s.bk=true;if(cubukVar&&dz!=='pc'&&!ayr.hal){cubuk(false);bkGizledi=true}}
 function kucul(s,ms=240){s.bk=false;if(bkGizledi){bkGizledi=false;cubuk(true,true)}const r=dinlen(s);gotur(s,r.s,r.x,r.y,ms)}
 function yakinlas(s,k,x,y,ms){if(!s?.o.R||s.hataVar)return;const r=dinlen(s);k=min(k,enCok(s));if(k<=r.s*1.02)return kucul(s,ms);
 /* aynı noktada art arda büyütme sınırlanmamış yerden sürer: imlecin altı kaymaz */
 const h=s.hedef&&s.anim?s.hedef:s,m=s.ham,b=m&&hypot(x-m.cx,y-m.cy)<4&&h.s===m.s&&h.x===m.qx&&h.y===m.qy?m:h,nx=x-(x-b.x)*k/b.s,ny=y-(y-b.y)*k/b.s;if(!s.bk)buyudu(s);const q=sinirla(s,k,nx,ny);s.hedef={s:k,x:q[0],y:q[1]};s.ham={cx:x,cy:y,s:k,x:nx,y:ny,qx:q[0],qy:q[1]};gotur(s,k,q[0],q[1],ms,()=>{s.hedef=null;asilIste(s)})}
 const simdiki=s=>(s.anim&&s.hedef?s.hedef.s:s.s);
 function adimla(y){const s=cur();yakinlas(s,simdiki(s)*(y>0?1.5:1/1.5),0,0,200)}
 /* 2×'ten fazlada Blogger resminin asıl boyu istenir */
 function asilIste(s){if(!s.bk||s.asil||!BLG.test(s.o.url)||simdiki(s)<2*dinlen(s).s)return;s.asil=true;buyukYukle(s,boyla(s.o.url,0),true)}
 const doluOran=s=>{const yn=s.don%180!==0;return max(W/(yn?s.h:s.w),Y/(yn?s.w:s.h))};
 function dondur(){const s=cur();if(!s?.o.R||s.hataVar)return;s.don+=90;s.bk=false;yerles(s,true)}
 function videoDoldur(v){const s=cur();s.dolu=v;snf(s.k,'dol',v);bildir(v?'Ekranı dolduruyor':'Ekrana sığdırıldı',{ms:1400})}

 /* == dokunuş: tek = çubuklar, çift = büyüt / 10 sn == */
 function dokun(e,s,tip){
 const[x,y]=orta(e.clientX,e.clientY),t=saat(),V=s.o.V;
 if(V&&tip==='mouse'){oynatDur();if(sonDokun&&t-sonDokun.t<350){sonDokun=null;tamDegis()}else sonDokun={t,x,y};return}
 if(V&&zincir&&t<zincir.t&&zincir.yon===(x<0?-1:1))return ciftVideo(x);
 if(sonDokun&&t-sonDokun.t<320&&hypot(x-sonDokun.x,y-sonDokun.y)<48){
  clearTimeout(tekZ);sonDokun=null;if(V)return ciftVideo(x);if(!s.o.R)return;
  if(s.bk)return kucul(s,260);const r=dinlen(s),ufak=s.kesin&&s.nw<s.w*min(devicePixelRatio||1,2)*.9;return yakinlas(s,ufak?sik(doluOran(s),r.s*1.5,r.s*4):r.s*2.5,x,y,260)
 }
 sonDokun={t,x,y};clearTimeout(tekZ);tekZ=setTimeout(()=>{sonDokun=null;if(!acikMi||g)return;if(ayr.hal&&dz==='dik')return ayr.kapat();bkGizledi=false;if(!cubukVar||gizlenebilir(true))cubuk(!cubukVar);sayac()},270)
 }
 function ciftVideo(x){const yon=x<0?-1:1,z=zincir&&zincir.yon===yon&&saat()<zincir.t?zincir:{yon,n:0};z.n+=10;z.t=saat()+700;zincir=z;atla(10*yon,true);atl.dataset.yon=yon<0?'sol':'sag';atl.replaceChildren(sim(yon<0?'geri10':'ileri10'),ye('b',(yon<0?'−':'+')+z.n+' sn'));snf(atl,'var',1);snf(ic,'atla',1);clearTimeout(z.z);z.z=setTimeout(()=>{snf(atl,'var');snf(ic,'atla');if(zincir===z)zincir=null;},700)}
 const etiket=y=>{if(y)etk.textContent=y;snf(etk,'var',!!y)};
 let tkr=0;
 function tekerlek(e){
 if(kayanMi||e.target.closest('.iz-yg,.iz-aln,.iz-ozl'))return;e.preventDefault();const s=cur(),d=e.deltaMode?e.deltaY*30:e.deltaY;
 if(e.target.closest('.iz-srd')){tkr+=d||e.deltaX;if(abs(tkr)>=50){git(idx+(tkr>0?1:-1));tkr=0}return}
 if(!s?.o.R||g)return;if(!e.ctrlKey&&abs(e.deltaX)>abs(d))return;ky=kare(sahne);const[x,y]=orta(e.clientX,e.clientY);
 yakinlas(s,simdiki(s)*Math.exp(-sik(d,-120,120)*(e.ctrlKey?.01:.0028)),x,y,abs(d)<40?0:130)
 }

 /* == çubuklar == */
 /* odaktaki düğme gizlendi ya da kaldırıldıysa odak pencerede kalır */
 function odakBak(){const f=D.activeElement;if(!acikMi||kayanMi||f===ic)return;if(!f||f===D.body||(ic.contains(f)&&(f.disabled||!gorunur(f))))odak(ic);}
 function cubuk(v,sessiz){if(kayanMi||v===cubukVar)return;cubukVar=v;snf(ic,'gizli',!v);if(dz==='dik'&&O().R)for(const s of sl.values())if(!s.bk&&!(sessiz&&s.i===idx))yerles(s,s.i===idx);if(!v&&D.activeElement?.closest?.('.iz-ust,.iz-alt,.iz-den,.iz-oks'))odak(ic);}
 function gizlenebilir(elle){
 if(mnu.hal||g||cub.basili||!kart.hidden)return false;const o=O();if(cur()?.hataVar||o.Z||o.S)return false;if(o.C)return tamKap(o);if(o.V&&!SU?.oynuyor)return!!elle&&!!SU&&!SU.bitti;if(elle)return true;
 if(ayr.hal)return false;const f=D.activeElement;return!(f&&f!==ic&&ic.contains(f)&&f.matches(':focus-visible')&&f.closest('.iz-ust,.iz-alt,.iz-den,.iz-oks'))
 }
 function sayac(){clearTimeout(gz);if(!acikMi||kayanMi||!cubukVar)return;const o=O(),ms=o.R?(fare?2500:0):3000;if(ms)gz=setTimeout(()=>(gizlenebilir()?cubuk(false):sayac()),ms);}
 /* bildirim görünen alt çubuğun üstünde durur */
 function bilYer(){const t=O().tur,e=!cubukVar||kayanMi||(ayr.hal&&dz==='dik')?null:t==='resim'?(dz==='yan'?serit:alt):!den.hidden&&den.parentNode===ic?(t==='video'?dib:den):gez;dgs(bil,'bl',(e?.offsetHeight||0)+(dz==='yan'?4:12)+'px')}
 const bilKapat=()=>{if(acikMi&&bil.contains(D.activeElement))odak(ic);snf(bil,'var')};
 function bildir(yazi,{ad,is,ms=3200}={}){clearTimeout(bil.z);bil.replaceChildren(ye('span',yazi),...(ad?[dg('',ad,()=>{bilKapat();is()},'iz-ba',ad)]:[]));bilYer();snf(bil,'var',1);canli.textContent=yazi;bil.z=setTimeout(bilKapat,ms)}

 /* == slayt gösterisi: yalnız resimler, 4 saniyede bir == */
 const resimSay=()=>L.reduce((a,o)=>a+(o.R&&!o.bozuk),0);
 function slayt(){if(slaytta)return slaytDur();if(!O().R||resimSay()<2)return;slaytta=true;ayr.kapat(true);mnu.kapat();const s=cur();if(s.bk)kucul(s,200);snf(ic,'slt',1);cubuk(false);uyanik(true);slaytSay()}
 function slaytSay(){clearTimeout(slaytZ);if(!slaytta||!cur()||(!cur().hazir&&!cur().hataVar))return;slaytZ=setTimeout(()=>{let j=idx;do j=(j+1)%n;while(!L[j].R||L[j].bozuk);git(j);slaytSay()},4000)}
 function slaytDur(){if(!slaytta)return;slaytta=false;clearTimeout(slaytZ);snf(ic,'slt');uyanik(false);cubuk(true);sayac()}

 /* == kaydıraç: ilerleme çubuğu ve ses düzeyi aynı parça == */
 function kaydirac(sinif,ad,A1){
 const dolu=el('i','iz-kd'),yuklu=el('i','iz-ky'),top=el('i','iz-kt'),bal=A1.balon&&el('span','iz-kbl'),yol=el('span','iz-kyl',yuklu,dolu,top),kutu=el('div','iz-kyd '+sinif,{role:'slider',tabindex:'0','aria-label':ad,'aria-valuemin':'0','aria-valuemax':'100','aria-valuenow':'0'},yol,bal);
 let son=0;const k={kutu,basili:false,yaz(d,y,m){if(k.basili)return;koyD(d);yuklu.style.transform=`scaleX(${sik(y||0,0,1)})`;if(m&&kutu.getAttribute('aria-valuetext')!==m){ozn(kutu,'aria-valuetext',m);ozn(kutu,'aria-valuenow',round(d*100))}}};
 const koyD=d=>{d=sik(d||0,0,1);dolu.style.transform=`scaleX(${d})`;top.style.left=d*100+'%'},yer=e=>{const r=kare(yol);return sik((e.clientX-r.left)/r.width,0,1)};
 const balon=d=>{if(!bal)return;bal.textContent=A1.metin(d);const w=yol.offsetWidth,y=bal.offsetWidth/2;bal.style.left=yol.offsetLeft+sik(d*w,y-8,w-y+8)+'px'};
 on(kutu,'pointerdown',e=>{if(e.button>0)return;e.stopPropagation();dene(()=>kutu.setPointerCapture(e.pointerId));k.basili=true;snf(kutu,'bs1',1);A1.bas?.();const d=yer(e);koyD(d);balon(d);A1.sur(d,false);son=e.timeStamp});
 on(kutu,'pointermove',e=>{const d=yer(e);if(!k.basili){if(e.pointerType==='mouse'){snf(kutu,'ust1',1);balon(d)}return}koyD(d);balon(d);if(e.timeStamp-son>130){son=e.timeStamp;A1.sur(d,false)}});
 k.birak=()=>{k.basili=false;snf(kutu,'bs1')};
 on(kutu,'pointerleave',()=>snf(kutu,'ust1'));on(kutu,'lostpointercapture',()=>{if(k.basili)k.birak();});
 on(kutu,BIRAK,e=>{if(!k.basili)return;k.birak();A1.sur(yer(e),true);sayac()});
 /* dikey: ses yukarı / aşağı okla değişir; sağ / sol komşu düğmeye gider (kumandada çıkmaz sokak olmaz) */
 const[arti,eksi]=A1.dikey?['ArrowUp','ArrowDown']:['ArrowRight','ArrowLeft'];
 kutu.izTus=t=>{if(t===arti||t===eksi)A1.adim(t===arti?1:-1);else if(t==='Home'||t==='End')A1.sur(t==='Home'?0:1,true);else return false;return true};
 return k
 }

 const birakKaydirac=()=>{cub.birak();sesK.birak()};

 /* == oynatılanlar == */
 let sessizT=false,hizT=1;/* okurun seçimi: pencere açık kaldıkça sonraki ögede de sürer */
 const YEREL=/^(blob|data):/i;
 const medyaSur=m=>({
 m,bilgi:true,get konum(){return m.currentTime||0},get sure(){return Number.isFinite(m.duration)?m.duration:0},get sonsuz(){return m.duration===Infinity},get canli(){return this.sonsuz&&!YEREL.test(m.src)},get oynuyor(){return!m.paused&&!m.ended},get bitti(){return m.ended},
 get yuklu(){const b=m.buffered;for(let i=b.length;i--;)if(b.start(i)<=m.currentTime+.5)return b.end(i);return 0},get hiz(){return m.playbackRate},get duzey(){return m.muted?0:m.volume},
 oynat(){m.play()?.catch?.(()=>denYaz())},dur(){m.pause()},git(t){if(this.sure)m.currentTime=sik(t,0,max(0,this.sure-.05));},hizla(h){m.playbackRate=h},sustur(v){m.muted=v;if(!v&&!m.volume)m.volume=.5;},seviye(v){m.volume=v;m.muted=v===0},
 });
 /* YouTube: yalnız iletiyle konuşulur; alanlar parça parça gelir, birleştirilir */
 const ytSur=f=>{
 const d={t:0,s:0,y:0,h:1,m:false,v:100,st:-1},yolla=(func,...args)=>{try{f.contentWindow?.postMessage(JSON.stringify({event:'command',func,args,id:1,channel:'widget'}),YT)}catch{/* çerçeve gitti */}};
 return{
  f,d,bilgi:false,gec:false,get konum(){return d.t},get sure(){return d.s},get oynuyor(){return d.st===1||d.st===3},get bitti(){return d.st===0},get yuklu(){return d.y*d.s},get hiz(){return d.h},get duzey(){return d.m?0:d.v/100},
  /* durum hemen yazılır: yanıt gecikirken ikinci basış ters işlemi yapar */oynat(){d.st=1;yolla('playVideo');hal()},dur(){d.st=2;yolla('pauseVideo');hal()},git(t,son=true){d.t=sik(t,0,d.s||t);yolla('seekTo',d.t,son);denYaz()},hizla(h){d.h=h;yolla('setPlaybackRate',h)},sustur(v){d.m=v;yolla(v?'mute':'unMute')},seviye(v){d.v=v*100;yolla('setVolume',d.v)},
 }
 };
 function ileti(e){
 const S=SU;if(!S?.f||e.source!==S.f.contentWindow||e.origin!==YT||typeof e.data!=='string')return;let j;try{j=JSON.parse(e.data)}catch{return}if(!j||typeof j!=='object')return;
 const d=S.d,i=j.info,once=d.st,say=v=>typeof v==='number'&&Number.isFinite(v);
 if(j.event==='onStateChange'&&say(i))d.st=i;
 else if((j.event==='infoDelivery'||j.event==='initialDelivery')&&i&&typeof i==='object'){if(say(i.currentTime)&&!cub.basili)d.t=i.currentTime;if(say(i.duration))d.s=i.duration;if(say(i.videoLoadedFraction))d.y=i.videoLoadedFraction;if(say(i.playbackRate))d.h=i.playbackRate;if(typeof i.muted==='boolean')d.m=i.muted;if(say(i.volume))d.v=i.volume;if(say(i.playerState))d.st=i.playerState;}
 else if(j.event!=='onReady')return;
 if(!S.bilgi&&!S.gec){S.bilgi=true;clearInterval(S.z);if(sessizT)S.sustur(true);if(hizT!==1)S.hizla(hizT);duzenle()}
 if(d.st!==once){if(d.st===0)bitti(S.s);else if(d.st===1)kartKapat();hal()}
 if(d.s&&saat()-(S.yz||0)>5000){S.yz=saat();yerSakla()}denYaz()
 }
 function medyaKur(s){
 const o=s.o;if(s.m||s.olu||o.bozuk||o.R||!acikMi||s.hataVar||(o.getir&&!o.url&&!o.Z))return;const bas_=A.basla>0&&s.i===A.ilk&&!A.basladi?+A.basla:o.basla;A.basladi=true;const ye=bas_?0:yerOku(o);
 if(o.Z)return ozelKur(s);
 if(o.C){
  const q=o.tur==='youtube'?`${YT}/embed/${o.yt}?autoplay=1&controls=1&rel=0&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`+(bas_||ye?'&start='+floor(bas_||ye):''):o.url;
  const f=s.m=el('iframe','iz-crc',{allow:'autoplay; fullscreen; encrypted-media; picture-in-picture; clipboard-write; web-share; accelerometer; gyroscope',allowfullscreen:true,referrerpolicy:'strict-origin-when-cross-origin',title:o.ad||TUR[o.tur]});oz(f,'width','100%');oz(f,'height','100%');
  /* yalıtılmış sayfa (COEP): başka sitenin oynatıcısı yalnız kimliksiz çerçevede açılır; bunu bilmeyen tarayıcıda yeni sekme önerilir */
  if(window.crossOriginIsolated){if(!('credentialless'in f)){s.m=null;hata(s,'Bu tarayıcı videoyu sayfanın içinde oynatamıyor');return}f.credentialless=true}
  SU=null;if(o.tur==='youtube'){
  const S=SU=ytSur(f);S.s=s;const dinle=()=>{try{f.contentWindow?.postMessage('{"event":"listening","id":1,"channel":"widget"}',YT)}catch{/* daha yüklenmedi */}};
  on(f,'load',()=>{if(SU!==S||S.z)return;dinle();S.z=setInterval(dinle,400);setTimeout(()=>{clearInterval(S.z);if(SU===S&&!S.bilgi){S.gec=true;duzenle()}},4000)});if(ye)kaldigin(s);
  }
  f.src=q;s.k.append(f);s.p?.remove();s.p=null;uyanik(true);duzenle();hal();return
 }
 const V=o.V,m=s.m=el(V?'video':'audio','iz-m',{playsinline:true,preload:'auto',poster:V&&o.kucuk?o.kucuk:null});m.playsInline=true;oz(m,'width','100%');oz(m,'height',V?'100%':'1px');const S=SU=medyaSur(m);S.s=s;const sv=oku('ses',{}).v;if(sv>=0&&sv<=1&&!kaba())m.volume=sv;
 m.muted=sessizT;m.defaultPlaybackRate=m.playbackRate=hizT;
 const dinle=(t,f)=>on(m,t,()=>{if(!s.olu&&s.m===m&&SU===S&&!S.olcu)f();});
 /* tarayıcıda kaydedilen dosyanın süresi yazılı değildir: bir kez sonuna gidilip öğrenilir, sonra baştan oynar */
 const olcul=()=>{if(!S.olcu)return;S.olcu=false;if(s.olu||s.m!==m)return;m.currentTime=bas_||0;S.oynat();denYaz()};
 on(m,'durationchange',()=>{if(S.olcu&&S.sure)olcul();});
 dinle('loadedmetadata',()=>{s.nw=m.videoWidth;s.nh=m.videoHeight;if(S.sonsuz&&YEREL.test(o.url)){S.olcu=true;m.currentTime=1e9;setTimeout(olcul,2000)}if(V&&s.nh>s.nw&&!o.dik){o.dik=true;if(tamda())yonKilit();}if(kayanMi)kayanYer(200);if(S.olcu){/* konum ölçümden sonra */}else if(bas_)S.git(bas_);else if(ye&&S.sure>60&&ye<S.sure-15){S.git(ye);kaldigin(s)}duzenle();if(ayr.hal)ayrDoldur();});
 dinle('error',()=>{if(m.getAttribute('src')){s.bekliyor=false;medyaBitir(s,true);hata(s,V?'Video açılamadı':'Ses açılamadı')}});
 dinle('waiting',()=>{s.bekliyor=true;denetle()});for(const t of['playing','canplay','seeked'])dinle(t,()=>{s.bekliyor=false;if(t==='playing'){s.p&&V&&s.p.remove();kartKapat()}denetle()});
 for(const t of['timeupdate','progress','durationchange','volumechange','ratechange'])dinle(t,()=>{denYaz();if(t==='timeupdate'&&saat()-(S.yz||0)>5000){S.yz=saat();yerSakla()}});
 for(const t of['play','pause'])dinle(t,()=>{hal();if(t==='pause'){yerSakla();if(!m.ended)cubuk(true);}});dinle('ended',()=>m.ended&&bitti(s));
 s.bekliyor=true;m.src=o.url;s.k.append(m);if(!V)m.hidden=true;S.oynat();duzenle();medyaOturumu(o);hal()
 }
 function ozelKur(s){
 const o=s.o,k=s.m=el('div','iz-ozl'),api={kapat,git,bildir:y=>bildir(yz(y)),tam:()=>tamDegis(),baslik:a=>{if(!s.olu){o.ad=yz(a);if(s.i===idx)baslikYaz();}},hata:y=>hata(s,yz(y)||'Bu içerik açılamadı'),adres:u=>{if(!s.olu){o.url=adres(u);if(s.i===idx)duzenle();}}};s.k.append(k);let r;SU=null;
 try{r=o.kur(k,api)}catch(h){console.error('plusIzle:',h);hata(s,'Bu içerik açılamadı');return}
 const al=x=>{if(typeof x?.bitir==='function'){if(s.olu||s.m!==k)cagir(x.bitir.bind(x));else s.bitir=x.bitir.bind(x);}};if(typeof r?.then==='function'){s.bekliyor=true;denetle();r.then(x=>{s.bekliyor=false;denetle();al(x)},()=>{s.bekliyor=false;if(s.m===k)hata(s,'Bu içerik açılamadı');})}else al(r);duzenle()
 }
 /* ögeden ayrılınca oynatılan şey gerçekten durur; çerçeve kaldırılır */
 function medyaBitir(s){
 const m=s.m;if(!m)return;if(SU?.s===s){yerSakla();clearInterval(SU.z);SU=null;if('mediaSession'in navigator)dene(()=>{const M=navigator.mediaSession;M.metadata=null;M.playbackState='none';for(const k of EYLEM)dene(()=>M.setActionHandler(k,null));});}
 s.m=null;s.bekliyor=false;if(s.bitir){cagir(s.bitir);s.bitir=null}if(m.pause){dene(()=>m.pause());m.removeAttribute('src');dene(()=>m.load())}m.remove();uyanik(slaytta);if(!s.olu&&!s.p?.isConnected&&(s.o.V||s.o.C))posterKur(s);
 }
 const yerSakla=()=>{if(SU?.sure&&O()&&!(O().R||O().Z)&&SU.konum>0)yerYaz(SU.s.o,SU.konum,SU.sure,SU.bitti);};
 /* bildirim çerçevenin ya da açık ayrıntının üstüne binecekse yazılmaz */
 const kaldigin=s=>(s.o.C&&(ayr.hal||(dz==='dik'&&s.o.dik&&(n<2||tamKap(s.o)))))||bildir('Kaldığın yerden sürüyor',{ad:'Baştan başla',ms:7000,is:()=>{if(SU?.s===s){SU.git(0);SU.oynat()}}});
 function hal(){const o=O();if(!acikMi)return;uyanik(slaytta||(!!SU&&!SU.gec?SU.oynuyor||(o.C&&!SU.bilgi):o.C&&!o.bozuk));denYaz();sayac();if('mediaSession'in navigator&&SU?.m)navigator.mediaSession.playbackState=SU.oynuyor?'playing':'paused';olay()}
 function oynatDur(){if(!SU)return;if(SU.bitti){kartKapat();SU.git(0);SU.oynat()}else if(SU.oynuyor)SU.dur();else SU.oynat();}
 /* bütün sarmalar buradan geçer: bitmiş videoda "Sıradaki" kartı kapanır, sarılan yerden oynar */
 function sar(t,son){const b=SU.bitti||!kart.hidden;if(b&&t>=SU.sure-1)return;SU.git(t,son);if(b){kartKapat();SU.oynat()}denYaz()}
 function atla(d,sessiz){if(!SU?.sure)return;sar(SU.konum+d);if(!sessiz)sayac();}
 function sustur(){if(SU){SU.sustur(sessizT=SU.duzey>0);denYaz()}}
 function hizla(h){if(SU){SU.hizla(hizT=h);denYaz()}}
 const sesOlur=()=>{const m=SU?.m;if(!m)return false;const v=m.volume,y=v>.5?v-.1:v+.1;m.volume=y;const o=abs(m.volume-y)<.02;m.volume=v;return o};
 function sesle(v){if(!SU)return;SU.seviye(v);sessizT=v===0;koy('ses',{v});denYaz()}
 function hizDegis(y){const H=[.25,.5,.75,1,1.25,1.5,1.75,2];if(!SU)return;const h=y>0?H.find(x=>x>SU.hiz+.01):[...H].reverse().find(x=>x<SU.hiz-.01);if(h){hizla(h);etiket(hzYaz(h));clearTimeout(etk.z);etk.z=setTimeout(etiket,700,'')}}
 const hzYaz=h=>String(h).replace('.',',')+'×';
 function denYaz(){
 if(!SU||!acikMi)return;const s=SU.sure,k=SU.konum,b=SU.bitti,o=SU.oynuyor;
 for(const x of[B.oyn,B.kOyn])dgYaz(x,b?'yine':o?'dur':'oynat',b?'Yeniden oynat':o?'Duraklat (K)':'Oynat (K)');for(const x of[B.s10,B.i10])gor(x,!SU.sonsuz);
 cub.yaz(s?k/s:0,s?SU.yuklu/s:0,`${okunur(k)}, toplam ${okunur(s)}`);snf(cub.kutu,'yok',!s);const y=SU.canli?'Canlı':s?(KA?'−'+sz(s-k):sz(k))+' / '+sz(s):sz(k);yazD(sure,y,`Süre ${y}, ${KA?'geçen':'kalan'} süreyi göster`,(KA?'Geçen':'Kalan')+' süreyi göster');
 dgYaz(B.ses,SU.duzey>0?'ses':'sessiz',SU.duzey>0?'Sesi kapat (M)':'Sesi aç (M)');sesK.yaz(SU.duzey,0,'%'+round(SU.duzey*100));const h=hzYaz(SU.hiz);yazD(hizB,h,'Oynatma hızı: '+h);snf(ic,'oynuyor',o)
 }
 const yazD=(b,y,ad,ip)=>{if(b.textContent!==y)b.textContent=y;if(b.getAttribute('aria-label')!==ad)ozn(b,'aria-label',ad);if(ip&&b.title!==ip)b.title=ip;};
 const EYLEM=['play','pause','seekbackward','seekforward','seekto','previoustrack','nexttrack'];
 function medyaOturumu(o){
 const M=navigator.mediaSession;if(!M||typeof MediaMetadata!=='function')return;try{M.metadata=new MediaMetadata({title:o.ad||TUR[o.tur],artist:o.yazar||'',artwork:o.kucuk&&!/^data:/.test(o.kucuk)?[{src:o.kucuk}]:[]})}catch{return}
 const H={play:()=>SU?.oynat(),pause:()=>SU?.dur(),seekbackward:()=>atla(-10),seekforward:()=>atla(10),seekto:e=>SU&&sar(e.seekTime),previoustrack:siradaki(-1)<0?null:()=>git(siradaki(-1)),nexttrack:siradaki()<0?null:()=>git(siradaki())};for(const k of EYLEM)dene(()=>M.setActionHandler(k,H[k]));
 }
 /* bitince 5 saniyelik "Sıradaki" kartı */
 const siradaki=(y=1)=>{for(let j=idx+y;j>=0&&j<n;j+=y)if(!(L[j].R||L[j].Z)&&!L[j].bozuk)return j;return-1};
 function bitti(s){
 if(!acikMi||s.i!==idx||katIn(()=>bitti(s)))return;yerYaz(s.o,0,SU?.sure||61,true);cubuk(true);hal();const j=siradaki();if(j<0||!kart.hidden)return;
 const o=L[j];let k=5;const say=ye('span','Sıradaki · 5'),gec=()=>{kartKapat();git(j)};kart.replaceChildren(el('span','iz-kr',{},o.kucuk?img(o.kucuk):sim(o.S?'nota':'oynat')),el('div','iz-ky2',{},say,ye('b',o.ad||TUR[o.tur])),dg('','İptal',()=>{kartKapat();if(!kayanMi)odak(B.oyn);},'iz-e2','İptal'),dg('','Şimdi oynat',gec,'iz-e2 iz-dolu','Şimdi oynat'));
 kart.hidden=false;bilKapat();snf(ic,'krtv',1);/* okur menüde, ayrıntıda, kartın düğmelerinde ya da parmağı ekrandayken beklenir */
 kartTus=false;kart.z=setInterval(()=>{if(mnu.hal||ayr.hal||g||(kartTus&&kart.contains(D.activeElement)))return;if(--k<=0)gec();else say.textContent='Sıradaki · '+k;},1000);canli.textContent='Sıradaki: '+(o.ad||TUR[o.tur]);duzenle();
 if(tusla&&!kayanMi&&!D.activeElement?.matches?.('iframe,.iz-y *'))odak(kart.querySelector('button'));
 }
 let kartTus=false;
 function kartKapat(){if(kart.hidden)return;clearInterval(kart.z);kart.hidden=true;snf(ic,'krtv');if(acikMi){duzenle();odakBak()}}
 /* dik ekranda YouTube'un altı */
 function alanDoldur(){
 for(const e of[...alan_.children])if(e!==den)e.remove();alan_.scrollTop=0;const o=O();if(!o.C)return;const k=[o.yazar,o.tarih].filter(Boolean).join(' · ');
 alan_.append(el('div','iz-ab',ye('b',o.ad||TUR[o.tur]),k&&ye('span',k),o.alt&&ye('p',o.alt),o.git&&gitBag(o)));const l=L.map((x,i)=>[x,i]).slice(idx+1,idx+31);if(!l.length)return;
 alan_.append(ye('div','Sıradaki','iz-abs'),...l.map(([x,i])=>{const b=dg('','',()=>git(i),'iz-sr2');ozn(b,'aria-label',x.ad||TUR[x.tur]);b.append(el('span','iz-kr',{},x.kucuk||x.R&&x.url?img(x.kucuk||boyla(x.url,320)):sim(x.S?'nota':x.Z?'yazi':'oynat')),el('span','iz-ky2',ye('b',x.ad||TUR[x.tur]),ye('span',x.Z&&x.git?'Bağlantı':TUR[x.tur])));return b}))
 }
 const gitBag=o=>el('a','iz-b iz-e2 iz-dolu',{href:o.git,target:url(o.git)?.origin===location.origin?null:'_blank',rel:'noopener'},sim('yazi'),ye('span',o.gitAd||'Yazıya git','iz-by'));

 /* == gerçek tam ekran: hep iç sarmalayıcı için; YouTube içeride ikincisini açabilir == */
 let tamF=null,tamOnce=false,tamOto=false,otoIste=false,cikisBiz=false,kilitli=false,tamIster=false,yenidenGir=null,kat=null;
 const fsE=()=>D.fullscreenElement||D.webkitFullscreenElement||null,tamda=()=>{const f=fsE();return!!f&&(f===ic||ic.contains(f))};
 function tamGir(oto){
 const f=tamF;if(!f){const m=SU?.m;if(!oto&&m?.webkitEnterFullscreen)dene(()=>m.webkitEnterFullscreen());return}
 tamIster=true;if(cikisBiz&&tamda()){yenidenGir=!!oto;return}/* önceki pencerenin çıkışı bitince girilir */
 otoIste=!!oto;try{f.call(ic,{navigationUI:'hide'})?.then?.(()=>{if(!acikMi||kayanMi)tamCik();},()=>{otoIste=false})}catch{otoIste=false}
 }
 const birKat=()=>{try{return(D.exitFullscreen||D.webkitExitFullscreen).call(D)}catch{/* zaten çıkıldı */}};
 function tamCik(){tamIster=false;yenidenGir=null;if(!tamda())return;cikisBiz=true;birKat()?.catch?.(()=>{cikisBiz=tamda()&&cikisBiz})}
 /* YouTube kendi tam ekranını açmışken çerçeveye dokunmadan önce o kattan çıkılır; is, çıkınca çalışır */
 function katIn(is){const f=fsE();if(!acikMi||kat||!f||f===ic||!ic.contains(f))return false;kat=is;birKat()?.catch?.(()=>{});setTimeout(()=>{if(kat===is)katBit();},900);return true}
 function katBit(){const f=kat;if(f){f();kat=null}}
 const tamDegis=()=>{if(kayanMi)return kayanYap(false);if(tamda())tamCik();else tamGir(false);};
 function tamDegisti(){
 const t=tamda();
 if(t&&(!acikMi||(fsE()===ic&&!tamIster&&!cikisBiz)))return tamCik();
 if(t&&!tamOnce){tamOnce=true;tamOto=otoIste;otoIste=false;yonKilit()}
 else if(t&&cikisBiz){birKat()?.catch?.(()=>{});return}/* iç içe tam ekran: bir kat daha var */
 else if(!t){const kapa=tamOnce&&tamOto&&!cikisBiz&&!kat,y=yenidenGir;tamOnce=tamOto=cikisBiz=false;yenidenGir=null;yonAc();if(acikMi&&y!==null)return tamGir(y);if(acikMi&&kapa)return kapat();}
 if(acikMi){duzenle();cubuk(true);sayac();if(fsE()===ic||!t)katBit();}
 }
 /* yan dönme yalnız dik olmayan görüntüde */
 function yonKilit(){const o=O();if(!(o.V||o.C)||o.dik||o.bozuk)return yonAc();kilitli=true;try{screen.orientation.lock('landscape')?.catch?.(()=>{})}catch{/* yok */}}
 function yonAc(){if(!kilitli)return;kilitli=false;dene(()=>screen.orientation.unlock())}
 let wl=null,wlIste=false,wlB=false;
 async function uyanik(v){
 wlIste=v;if(!v){const k=wl;wl=null;k?.release?.().catch?.(()=>{});return}if(wl||wlB||D.hidden||!navigator.wakeLock)return;
 wlB=true;try{const k=await navigator.wakeLock.request('screen');if(!wlIste)k.release();else{wl=k;k.addEventListener?.('release',()=>{if(wl===k)wl=null;})}}catch{/* pil azken verilmez */}wlB=false
 }

 /* == kayan küçük pencere: DOM'da hiçbir şey taşınmaz, yalnız kökün hâli değişir == */
 let kose='sag-alt',kx=0,kyy=0,kA=null,kg=null;
 function kayanYap(v){
 const o=O();if(!acikMi||v===kayanMi||(v&&(o.R||o.Z||o.bozuk)))return;
 if(v&&typeof A.kayanaGec==='function'){const b={zaman:SU?.konum||0,oynuyor:SU?SU.oynuyor||(o.C&&!SU.bilgi):true},f=A.kayanaGec;kapat();cagir(f,o.asil,b);return}
 if(v){cubuk(true);mnu.kapat(true);ayr.kapat(true);if(tamda())tamCik();otoIste=false}
 birakKaydirac();kayanMi=v;P.clear();g=null;clearTimeout(gz);rayA?.dur();rayA=null;p=idx;snf(kok,'kayan',v);sayfaKilit(!v);if(v)ic.removeAttribute('aria-modal');else ozn(ic,'aria-modal','true');ozn(ic,'role',v?'region':'dialog');
 if(v){kose=oku('kose',{}).k||kose;if(!/^(sag|sol)-(alt|ust)$/.test(kose))kose='sag-alt';W=0;kayanYer(0)}W=sahne.clientWidth;Y=sahne.clientHeight;duzenle();(v?B.kBuy:ic).focus({preventScroll:true});if(!v){sayfalar();sayac()}olay()
 }
 const kayanBoy=()=>{buyukKayan=!buyukKayan;kayanYer(200)};
 function kayanOlcu(){const vw=kok.clientWidth,vh=kok.clientHeight,o=O(),dar=vw<600,s=cur(),or=o.S?0:o.dik?16/9:o.V&&s?.nw?sik(s.nh/s.nw,.4,1.8):9/16;let w=or>1?(buyukKayan?260:216):dar?(buyukKayan?vw-24:248):buyukKayan?480:320;w=min(w,vw-24);let h=or?w*or:72;if(h>vh-120){h=max(72,vh-120);if(or)w=max(216,min(w,h/or));}return[round(w),round(h)+48,vw,vh]}
 function kayanYer(ms){
 const[w,h,vw,vh]=kayanOlcu(),alt_=parseFloat(getComputedStyle(kok).getPropertyValue('--iz-kayan-alt'))||12,hx=kose.startsWith('sag')?vw-w-12:12,hy=kose.endsWith('alt')?vh-h-alt_:12,x=kx,y=kyy,koyK=(a,b)=>{kx=a;kyy=b;dgs(ic,'x',a+'px');dgs(ic,'y',b+'px')};
 snf(ic,'dar',w<300);/* düğmeler sığsın: ada yer kalmaz */dgs(ic,'w',w+'px');dgs(ic,'h',h+'px');kA?.dur();kA=canlan(ms,t=>koyK(x+(hx-x)*t,y+(hy-y)*t))
 }
 function kayanTut(e){
 if(e.button>0||kg)return;kA?.dur();kg={id:e.pointerId,x:e.clientX,y:e.clientY,kx,ky:kyy,oldu:false,m:e.target.closest('.iz-shn')};iz=[];ornek(e)
 }
 function kayanKur(){
 on(kb,'pointerdown',kayanTut);
 on(window,'pointermove',e=>{if(!kg||e.pointerId!==kg.id)return;const dx=e.clientX-kg.x,dy=e.clientY-kg.y;ornek(e);if(!kg.oldu){if(hypot(dx,dy)<8)return;kg.oldu=true;snf(ic,'sur',1);dene(()=>ic.setPointerCapture(e.pointerId))}kx=kg.kx+dx;kyy=kg.ky+dy;dgs(ic,'x',kx+'px');dgs(ic,'y',kyy+'px')});
 const son=e=>{
  if(!kg||e.pointerId!==kg.id)return;const k=kg;kg=null;snf(ic,'sur');if(!kayanMi)return;if(!k.oldu){if(k.m&&O().V&&e.type==='pointerup')oynatDur();return}
  const v=hiz(e.timeStamp),[w,h,vw,vh]=kayanOlcu();kose=(kx+w/2+v.x*180>vw/2?'sag':'sol')+'-'+(kyy+h/2+v.y*180>vh/2?'alt':'ust');koy('kose',{k:kose});kayanYer(240)
 };
 on(window,BIRAK,son);on(ic,'click',e=>{if(e.target===ic)e.stopPropagation();})
 }

 /* == yaprak: alttan açılan pencere (ayrıntı, menü). Yukarı çekince tam boy, aşağı çekince önce eski boyu, sonra kapanır.
     Geniş ekranda ayrıntılar sağ sütun, menü düğmenin altında açılır liste olur == */
 function yaprak(sinif,ad){
 const bs=ye('b',ad,'iz-ybs'),bas_=el('div','iz-yb',el('i','iz-ytt'),bs,dg('x','Kapat',()=>y.kapat())),gv=el('div','iz-yg'),kutu=el('div','iz-y '+sinif,{hidden:true,role:'group','aria-label':ad},bas_,gv),M=sinif==='iz-mnu',perde=el('div','iz-prd',{hidden:true});
 let q=null,an=null,donus=null;
 const y={
  kutu,perde,gv,hal:0,h:0,yarim:0,en:360,
  mod:()=>(dz==='dik'?'alt':M?'acilir':'yan'),
  hazirla(i,baslik){an?.dur();if(baslik){bs.textContent=baslik;ozn(kutu,'aria-label',baslik)}gv.replaceChildren(...i);gv.scrollTop=0;kutu.hidden=false;kutu.dataset.mod=y.mod();y.en=dz==='yan'?320:360;y.olc();if(y.mod()==='alt')y.koy(y.h);},
  olc(){if(y.mod()!=='alt'){y.yarim=0;return}let d=0;for(const c of gv.children)d=max(d,c.offsetTop+c.offsetHeight);y.yarim=round(min(d+bas_.offsetHeight+16,Y*(M?.7:.6)))},
  koy(h){y.h=h;kutu.style.transform=`translateY(${Y-h}px)`;if(M)perde.style.opacity=sik(h/(y.yarim||1),0,1);else{const s=cur();if(s&&s.o.R&&!s.bk&&(!g||g.m==='ayr')&&acikMi){const r=dinlen(s);gotur(s,r.s,r.x,r.y,0)}}},
  ac(i,baslik){bilKapat();donus=D.activeElement;y.hazirla(i,baslik);y.otur(1);if(donus!==ic&&donus?.matches?.(':focus-visible')||M){const f=(M&&(gv.querySelector('[aria-checked=true]')||gv.querySelector('button')))||kutu.querySelector('button');f.focus({preventScroll:true});if(M)gv.scrollTop=f.offsetTop-(gv.clientHeight-f.offsetHeight)/2;}},
  yerles(){kutu.dataset.mod=y.mod();kutu.style.transform='';y.en=dz==='yan'?320:360;y.olc();if(y.mod()==='alt'){y.hal=1;y.koy(y.yarim)}else y.h=0;snf(ic,'yanda',!M&&y.mod()==='yan')},
  otur(h,v=0){
  const once=y.hal;y.hal=h;an?.dur();if(M){perde.hidden=!h;ozn(B.menu,'aria-expanded',!!h)}else{snf(ic,'ayrv',!!h);ozn(B.ayr,'aria-expanded',!!h)}snf(kutu,'ytm',h===2);dokunma();
  const bit=()=>{if(!y.hal){kutu.hidden=true;y.h=0;kutu.style.transform=''}if(!M&&acikMi)komsular();};
  if(y.mod()!=='alt'){y.h=0;kutu.style.transform='';if(!M)snf(ic,'yanda',!!h);if(once!==h&&!az()){const k=M?[{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'none'}]:[{transform:`translateX(${y.en}px)`},{transform:'none'}],c=kutu.animate(h?k:k.reverse(),{duration:h?200:150,easing:EGRI,fill:h?'none':'forwards'});c.onfinish=()=>{bit();c.cancel()}}else bit();if(M)perde.style.opacity=0;if(!M&&once!==h)duzenle(true);}
  else{const e=h===2?Y:h?y.yarim:0;an=yay(y.h,-v,e,y.koy,bit,.5,19);if(!M)sayac();}
  },
  kapat(an_){if(!y.hal&&kutu.hidden)return;const f=D.activeElement;if(kutu.contains(f))(donus?.isConnected&&donus!==D.body?donus:ic).focus({preventScroll:true});if(an_){an?.dur();y.hal=0;y.h=0;kutu.hidden=true;perde.hidden=true;kutu.style.transform='';ic.classList.remove(...(M?[]:['iz-ayrv','iz-yanda']));(M?B.menu:B.ayr).setAttribute('aria-expanded','false')}else y.otur(0);},
  sur(h){y.koy(sik(h,0,Y))},birak(v){const h=y.h,e=y.hal===2?Y:y.hal?y.yarim:0,d=h-e;let k=y.hal;if(d>60||(v<-.35&&d>4))k=min(2,k+(y.hal===0&&d>y.yarim*1.35?2:1));else if(d<-60||(v>.35&&d<-4))k=max(0,k-1);y.otur(k,v)},
 };
 const dokunma=()=>{gv.style.touchAction='none';if(y.hal===2||y.mod()!=='alt'){gv.style.touchAction='pan-y';if(gv.scrollTop<=0&&y.mod()==='alt')gv.style.touchAction='pan-down';}};
 on(gv,'scroll',dokunma,{passive:true});on(perde,'pointerdown',e=>{e.preventDefault();y.kapat()});
 on(gv,'focusin',e=>{if(y.hal===1&&y.mod()==='alt'&&e.target.matches(':focus-visible')){if(e.target.offsetTop+e.target.offsetHeight+bas_.offsetHeight>y.yarim)y.otur(2);}});
 on(kutu,'pointerdown',e=>{if(e.button>0||y.mod()!=='alt'||!y.hal||(e.pointerType==='mouse'&&gv.contains(e.target)))return;q={id:e.pointerId,y:e.clientY,x:e.clientX,h:y.h,oldu:false,gv:gv.contains(e.target)};iz=[];ornek(e)});
 on(kutu,'pointermove',e=>{if(!q||e.pointerId!==q.id)return;const d=e.clientY-q.y;ornek(e);if(!q.oldu){if(abs(d)<8)return;if(abs(e.clientX-q.x)>abs(d)||(q.gv&&y.hal===2&&(d<0||gv.scrollTop>0))){q=null;return}q.oldu=true;an?.dur();q.y=e.clientY;q.h=y.h;dene(()=>kutu.setPointerCapture(e.pointerId));return}y.sur(q.h-d)});
 on(kutu,BIRAK,e=>{if(!q||e.pointerId!==q.id)return;const o=q.oldu;q=null;if(o)y.birak(hiz(e.timeStamp).y);});
 return y
 }
 function ayrIcerik(){
 const o=O(),s=cur(),sr=(ad,d)=>d&&el('div','iz-as',ye('span',ad),ye('b',d)),w=o.R&&!s?.hazir?o.en:s?.nw||o.en,h=o.R&&!s?.hazir?o.boy:s?.nh||o.boy,u=o.url,m=/^data:\w+\/([\w.+-]+)/i.exec(u)||(/^blob:/.test(u)?null:/\.([a-z0-9]{2,5})(?:[?#]|$)/i.exec(u)||/\.([a-z0-9]{2,5})$/i.exec(o.dosyaAdi)),tr=o.tur==='youtube'?'YouTube videosu':m?m[1].replace(/\+xml$/,'').replace(/^jpg$/i,'jpeg').toUpperCase():TUR[o.tur],lk=linki(o);
 return[o.ad&&ye('div',o.ad,'iz-aa'),o.alt&&ye('p',o.alt,'iz-ap'),sr('Yayın',[o.yazar,o.tarih].filter(Boolean).join(' · ')),sr('Boyut',w&&h&&!o.C&&!o.S?`${round(w)} × ${round(h)}`:''),sr('Süre',SU?.sure?sz(SU.sure):''),sr('Tür',tr),
  el('div','iz-ae',{},o.git&&gitBag(o),lk&&dg('bag','Bağlantıyı kopyala',()=>kopyala(lk),'iz-e2','Bağlantıyı kopyala'),...o.eylemler.slice(0,12).map(x=>{const b=dg(typeof x.simge==='string'&&Object.hasOwn(SIM,x.simge)?x.simge:'','',()=>cagir(x.is,o.asil,API),'iz-e2',yz(x.ad,60));if(x.simge instanceof Element)b.prepend(x.simge.cloneNode(true));return b}))].filter(Boolean)
 }
 function ayrDoldur(){const t=ayr.gv.scrollTop;ayr.gv.replaceChildren(...ayrIcerik());ayr.gv.scrollTop=t;ayr.olc();if(ayr.hal===1&&ayr.mod()==='alt')ayr.koy(ayr.yarim);}
 function ayrinti(ac_){if(kayanMi||!O())return;if(ayr.hal&&ac_!==true)return ayr.kapat();slaytDur();mnu.kapat();if(!ayr.hal){cubuk(true);const s=cur();if(s?.bk)kucul(s,0);ayr.ac(ayrIcerik(),'Ayrıntılar')}}
 const mo=(s,ad,is,sec)=>{const b=dg(s,ad,()=>{mnu.kapat();is()},'iz-mi',ad);if(sec!=null){ozn(b,'role','menuitemradio');ozn(b,'aria-checked',!!sec)}return b};
 function menu(){
 if(mnu.hal)return mnu.kapat();slaytDur();const o=O(),s=cur(),R=o.R,pc=dz==='pc',l=[],u=linki({...o,git:''}),M=SU?.m;
 if(R&&!o.bozuk){if(resimSay()>1)l.push(mo('slayt','Slayt gösterisi',slayt));l.push(s?.bk?mo('doldur','Ekrana sığdır',()=>kucul(s)):mo('doldur','Ekranı doldur',()=>yakinlas(s,max(doluOran(s),dinlen(s).s*1.05),0,0,260)))}
 if(M){l.push(mo('hiz','Oynatma hızı: '+hzYaz(SU.hiz),()=>setTimeout(hizSec)),mo(M.loop?'tik':'tekrar','Tekrarla',()=>{M.loop=!M.loop;bildir(M.loop?'Tekrar açık':'Tekrar kapalı',{ms:1600})}));if(o.V)l.push(mo('doldur',s.dolu?'Ekrana sığdır':'Ekranı doldur',()=>videoDoldur(!s.dolu)));}
 if(!R&&!pc){if(iner(o))l.push(mo('indir','İndir',indir));if(linki(o))l.push(mo('paylas','Paylaş',paylas));l.push(mo('bilgi','Ayrıntılar',()=>ayrinti(true)))}
 if(linki(o))l.push(mo('bag','Bağlantıyı kopyala',()=>kopyala(linki(o))));if(u&&!(o.tur==='cerceve'&&o.bozuk))l.push(mo('dis','Yeni sekmede aç',()=>disAc(u)));if(!l.length)l.push(mo('bilgi','Ayrıntılar',()=>ayrinti(true)));
 mnu.ac(l,o.ad||'Diğer')
 }
 function hizSec(){if(!SU)return;const v=SU.hiz;mnu.ac([.25,.5,.75,1,1.25,1.5,1.75,2].map(h=>mo(abs(v-h)<.01?'tik':'',h===1?'Normal':hzYaz(h),()=>hizla(h),abs(v-h)<.01)),'Oynatma hızı')}

 /* == paylaş, kopyala, indir == */
 async function kopyala(t){let ok=1;try{await navigator.clipboard.writeText(t)}catch{ok=0}bildir(ok?'Bağlantı kopyalandı':'Bağlantı kopyalanamadı')}
 async function paylas(){
 const o=O(),u=linki(o);if(navigator.share)try{return await navigator.share({title:o.ad||D.title,url:u})}catch(h){if(h?.name==='AbortError')return;}kopyala(u)
 }
 function dosyaAdi(o,mime){let a=o.dosyaAdi;if(!a){const y=/^(data|blob):/i.test(o.url)?'':decodeURI_(url(o.url)?.pathname.split('/').pop()||'');a=/\.[a-z0-9]{2,5}$/i.test(y)?y:(o.ad||TUR[o.tur]).replace(/[\\/:*?"<>|\s]+/g,'_').slice(0,80)}if(!/\.[a-z0-9]{2,5}$/i.test(a)){const u=/^\w+\/([\w.+-]+)/.exec(mime||'');if(u)a+='.'+u[1].replace(/\+xml$/,'').replace('jpeg','jpg').replace('mpeg','mp3');}return a}
 const decodeURI_=x=>{try{return decodeURIComponent(x).replace(/[\\/:*?"<>|]+/g,'_')}catch{return''}};
 const tikla=(h,oz_)=>{const a=el('a','',{href:h,rel:'noopener noreferrer',...oz_});a.hidden=true;ic.append(a);a.click();a.remove()},disAc=u=>{if(bag(u))tikla(u,{target:'_blank'});};
 async function indir(){
 const o=O();if(!iner(o))return;const u=boyla(o.url,0);bildir('İndiriliyor…',{ms:60000});
 try{const r=await fetch(u,{credentials:'omit'});if(!r.ok)throw 0;const b=await r.blob(),h=URL.createObjectURL(b);tikla(h,{download:dosyaAdi(o,b.type)});setTimeout(()=>URL.revokeObjectURL(h),60000);bildir('İndirildi')}
 catch{if(bag(u)){disAc(o.url);bildir('Site izin vermedi, yeni sekmede açıldı')}else bildir('İndirilemedi');}
 }

 /* == klavye ve kumanda == */
 const gorunur=e=>(e.checkVisibility?e.checkVisibility({visibilityProperty:true,checkVisibilityCSS:true}):e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden');
 const odaklar=kutu=>[...kutu.querySelectorAll('button:not([disabled]),a[href],input,[tabindex="0"]')].filter(e=>e.tabIndex>=0&&gorunur(e));
 /* odağın gezdiği yer: açık menü, dik ekranda açık ayrıntı (altındakileri örter), yoksa bütün pencere */
 const kapsam=()=>(mnu.hal?mnu.kutu:ayr.hal&&dz==='dik'?ayr.kutu:ic);
 /* kumanda oku: o yöndeki en yakın düğme */
 function yonde(f,t){
 const a=kare(f),dk=t==='ArrowUp'||t==='ArrowDown',ar=t==='ArrowRight'||t==='ArrowDown'?1:-1,m=r=>[(r.left+r.right)/2,(r.top+r.bottom)/2],[ax,ay]=m(a);let en=null,eb=Infinity;
 for(const e of odaklar(kapsam())){if(e===f)continue;const[x,y]=m(kare(e)),ana=dk?(y-ay)*ar:(x-ax)*ar,yan=dk?abs(x-ax):abs(y-ay);if(ana<4||(!dk&&yan>24))continue;const u=ana+yan*(dk?.3:2);if(u<eb){eb=u;en=e}}return en
 }
 function tus(e){
 if(!acikMi||e.isComposing)return;const h=e.target instanceof Element?e.target:ic,t=e.key;if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(kayanMi){if(t==='Escape'&&ic.contains(h)){e.preventDefault();e.stopImmediatePropagation();kapat()}return}
 if(kart.contains(h))kartTus=true;
 if(t==='Tab'){e.stopImmediatePropagation();tusla=true;if(!cubukVar&&!slaytta)cubuk(true);const k=kapsam(),l=odaklar(k),i=l.indexOf(D.activeElement);if(!l.length)return e.preventDefault();if(!k.contains(D.activeElement)||(e.shiftKey?i<=0:i===l.length-1)){e.preventDefault();l[e.shiftKey?l.length-1:0].focus({preventScroll:true})}return}
 if(h.closest('input:not([type=range]),textarea,select,[contenteditable]:not([contenteditable=false])'))return;if(t!=='Escape'&&h.closest('.iz-ozl'))return;
 tusla=true;e.stopImmediatePropagation();if(basilan(e,h,t))e.preventDefault();
 }
 /* belge oklarla ve Page tuşlarıyla kayar; ucuna gelince oklar düğmelere iner */
 function belgeKay(t,art){
 const m=cur()?.m,z=m&&[m,...m.querySelectorAll('*')].find(x=>x.scrollHeight>x.clientHeight+1&&/auto|scroll/.test(getComputedStyle(x).overflowY));if(!z)return false;
 const b=z.clientHeight,y={ArrowDown:80,ArrowUp:-80,PageDown:b*.9,PageUp:-b*.9,Home:-1e9,End:1e9}[t];if(!y)return false;
 if(/^A/.test(t)&&(y<0?z.scrollTop<1:z.scrollTop+b>z.scrollHeight-2))return false;z.scrollBy({top:y,behavior:art||az()?'auto':'smooth'});return true
 }
 function basilan(e,h,t){
 const o=O(),s=cur(),M=o.V||o.S,bt=h!==ic&&ic.contains(h)&&h.closest('button,a,[role=slider]'),k=t==='ı'||t==='İ'?'i':t.length===1?t.toLocaleLowerCase('en'):t;/* Türkçe klavyede I tuşu ı yazar */if(slaytta&&k!==' '&&t!=='Escape')slaytDur();
 if(t==='Escape'){if(slaytta)slaytDur();else if(mnu.hal)mnu.kapat();else if(ayr.hal)ayr.kapat();else kapat();return true}
 if((t==='Enter'||t===' ')&&bt&&bt.tagName!=='DIV')return false;
 if(bt&&h.closest('.iz-y')){if(/^Arrow(Up|Down)$/.test(t)){const l=odaklar(h.closest('.iz-y')),i=l.indexOf(bt);l[sik(i+(t==='ArrowDown'?1:-1),0,l.length-1)]?.focus();return true}if(mnu.hal&&/^Arrow/.test(t))return true;}
 if(bt?.izTus?.(t))return true;
 if(o.Z&&!bt&&belgeKay(t,e.repeat))return true;
 if(/^Arrow/.test(t)){
  if(bt&&!(e.shiftKey&&M)){if(bt.closest('.iz-srd')&&/Left|Right/.test(t)){git(idx+(t==='ArrowRight'?1:-1));srt.children[idx].focus({preventScroll:true});return true}const y=yonde(bt,t);if(y)odak(y);else if(/Up|Down/.test(t))odak(ic);sayac();return true}
  if(/Up|Down/.test(t)){if(!cubukVar)cubuk(true);const l=odaklar(kapsam()),icte=kapsam()!==ic,a=t==='ArrowUp'?B.kapat:(!den.hidden&&B.oyn)||(n>1&&O().R&&srt.children[idx])||l.find(x=>x.closest('.iz-alt,.iz-gez,.iz-aln'))||B.tam;(!icte&&gorunur(a)?a:l[0])?.focus({preventScroll:true});sayac();return true}
  const y=t==='ArrowRight'?1:-1;if(M&&!e.shiftKey){atla(5*y);if(!cubukVar)cubuk(true);}else git(idx+y);return true
 }
 switch(k){
  case'Enter':if(SU?.bilgi)oynatDur();else if(o.R){if(!cubukVar||gizlenebilir(true))cubuk(!cubukVar);}return true;
  case' ':case'k':if(e.repeat)return true;if(SU)oynatDur();else if(o.R&&k===' ')slayt();return true;
  case'j':atla(-10);return true;case'l':atla(10);return true;case'm':sustur();return true;case'f':if(!e.repeat&&(!o.S||tamda()))tamDegis();return true;
  case'+':case'=':adimla(1);return true;case'-':case'_':adimla(-1);return true;case'0':if(s?.bk)kucul(s);return true;case'r':dondur();return true;case'i':ayrinti();return true;
  case'<':hizDegis(-1);return true;case'>':hizDegis(1);return true;case'Home':git(0);return true;case'End':git(n-1);return true;
 }
 return/^Page/.test(t)
 }

 /* == açılış ve kapanış == */
 /* arkadaki sayfa kaymaz; kaydırma çubuğunun yeri korunur */
 function sayfaKilit(v){if(v)dgs(KE,'oluk',innerWidth-KE.clientWidth+'px');snf(KE,'acik',v);if(!v)KE.style.removeProperty('--iz-oluk');}
 function kaynak(){const k=A.kaynak;let e=typeof k==='function'?cagir(k,idx):idx===A.ilk?k:null;if(!(e instanceof Element)||!e.isConnected)return null;return e}
 function kaynakResmi(){const e=kaynak();return!e?null:e.matches('img')?e:e.querySelector('img')}
 let gizli=null;
 function kaynakGizle(e){if(gizli&&gizli[0]!==e){gizli[0].style.visibility=gizli[1];gizli=null}if(e&&!gizli){gizli=[e,e.style.visibility];e.style.visibility='hidden'}}
 /* küçük resmin yeri: ölçek, kayma, kırpma payı */
 function kaynaktan(s){
 const e=kaynakResmi()||kaynak();if(!e||!s.o.R||!s.w||az())return null;const r=kare(e);ky=kare(sahne);if(r.width<8||r.height<8||r.bottom<4||r.right<4||r.top>innerHeight-4||r.left>innerWidth-4)return null;
 const yn=s.don%180!==0,w=yn?s.h:s.w,h=yn?s.w:s.h,f=e.matches('img')?getComputedStyle(e).objectFit:'cover',k=(f==='contain'||f==='scale-down'?min:max)(r.width/w,r.height/h),kx_=max(0,1-r.width/(w*k))/2,ky_=max(0,1-r.height/(h*k))/2;
 return{e,s:k,x:r.left+r.width/2-ky.left-W/2,y:r.top+r.height/2-ky.top-Y/2,c:yn?[kx_,ky_]:[ky_,kx_],r:parseFloat(getComputedStyle(e).borderTopLeftRadius)||0}
 }
 const kirp=(s,c,r,t)=>{s.k.style.clipPath=t<=0?'':`inset(${c[0]*100*t}% ${c[1]*100*t}% round ${r*t/(s.s||1)}px)`};
 function ac(liste,sira=0,ayar={}){
 const l=Array.isArray(liste)?liste:liste?[liste]:[];if(!l.length)return false;if(!kok)yap();if(kapaniyor)kapaniyor();const o0=duzelt(l[sik(round(+sira||0),0,l.length-1)]),ay=ayar&&typeof ayar==='object'?ayar:{},tamOl=!ay.kayan&&(ay.tam===true||(ay.tam!==false&&(o0.V||o0.C)&&!o0.bozuk)),kal=acikMi&&tamOl&&fsE()===ic&&!cikisBiz,vardi=acikMi&&!kayanMi;if(acikMi)kapat(true,kal);
 A={...ay};L=l.map(duzelt);n=L.length;idx=p=A.ilk=sik(round(+sira||0),0,n-1);acan=D.activeElement;KA=false;cubukVar=true;kayanMi=false;slaytta=false;bkGizledi=false;fare=false;g=null;P.clear();sessizT=false;hizT=1;zincir=sonDokun=null;dz='';W=Y=0;
 ic.className='iz-ic';kok.className='iz'+(az()?' iz-az':'');ozn(ic,'aria-modal','true');ozn(ic,'role','dialog');zeminYaz(1);kok.style.opacity='';
 /* açık <dialog>'un dışı dokunulmazdır: onun içine konur */
 let ev=D.body;dene(()=>ev=[...D.querySelectorAll('dialog[open]')].filter(x=>x.matches(':modal')).pop()||ev);if(kok.parentNode!==ev)ev.append(kok);
 if(stil&&!stil.sheet&&!stil.oldu){stil.oldu=1;kok.style.cssText='position:fixed;inset:0;background:#000;border:0;width:100%;height:100%';ic.style.visibility='hidden';const f=()=>{kok.style.cssText='';ic.style.visibility='';olc()};on(stil,'load',f);on(stil,'error',f);setTimeout(f,3000)}
 kok.hidden=false;dene(()=>kok.showPopover?.());acikMi=true;sayfaKilit(true);W=sahne.clientWidth;Y=sahne.clientHeight;
 seritYap();const s=sayfaKur(idx),o=s.o;baslikYaz();seritDoldur();alanDoldur();duzenle();
 if(A.kayan&&!(o.R||o.Z)&&typeof A.kayanaGec!=='function'){medyaKur(s);kayanYap(true);olay();return true}
 oturdu();if(kal){tamIster=true;tamOto=o.V||o.C;yonKilit()}else if(tamOl)tamGir(A.tam!==true||o.V||o.C);
 odak(ic);canli.textContent=n>1?`${idx+1} / ${n}`:'';
 const k=tamda()||A.tam===true?null:kaynaktan(s),r=dinlen(s);
 if(k){
  const c=k.c;kaynakGizle(k.e);s.s=k.s;s.x=k.x;s.y=k.y;ciz(s);kirp(s,c,k.r,1);zeminYaz(0);snf(ic,'cek',1);rAF(()=>rAF(()=>snf(ic,'cek')));
  s.acilis=()=>{s.acilis=null;s.anim?.dur();s.anim=null;kirp(s,c,0,0);zeminYaz(1);snf(ic,'cek');canli_(s.k);sayfalar()};canli_(s.k,1);
  s.anim=canlan(260,t=>{const d=dinlen(s);s.s=k.s+(d.s-k.s)*t;s.x=k.x+(d.x-k.x)*t;s.y=k.y+(d.y-k.y)*t;ciz(s);kirp(s,c,k.r,1-t);zeminYaz(min(1,t*1.4))},()=>{s.anim=null;s.acilis?.();yerles(s)})
 }else{gotur(s,r.s,r.x,r.y,0);if(!az()&&!vardi)kok.animate([{opacity:0},{opacity:1}],{duration:150});sayfalar()}
 if(A.ayrinti)ayrinti(true);sayac();olay();return true
 }
 /** kapat: durum hemen değişir (acik() → false), görünüş 200 ms içinde söner. true dönerse bir şey kapandı */
 function kapat(an,tamKal){
 if(!acikMi)return false;const s=cur(),o=O(),i=idx,F=tamda(),K=kayanMi,f=A.kapaninca;slaytta=false;clearTimeout(slaytZ);clearTimeout(gz);clearTimeout(tekZ);clearTimeout(yukZ);snf(yuk,'var');etiket('');birakUzun();birakKaydirac();kartKapat();
 const k=!F&&!K&&an!==true?kaynaktan(s):null;if(s){s.acilis=null;s.anim?.dur();s.anim=null}
 rayA?.dur();rayA=null;cekA?.dur();cekte=false;for(const x of sl.values())medyaBitir(x);acikMi=false;kayanMi=false;g=null;P.clear();uyanik(false);otoIste=false;kat=null;if(!tamKal)tamCik();yonAc();mnu.kapat(true);ayr.kapat(true);bilKapat();sayfaKilit(false);snf(ic,'kpn',1);
 const bit=()=>{if(!kapaniyor)return;kapaniyor=null;an_?.dur?.();kaynakGizle(null);for(const x of[...sl.values()])sayfaSok(x);srt.replaceChildren();alanDoldurBos();dene(()=>kok.hidePopover?.());kok.hidden=true;ic.classList.remove('iz-kpn','iz-cek')};let an_=null;kapaniyor=bit;
 if(!K||ic.contains(D.activeElement)){const h=acan?.isConnected&&acan!==D.body?acan:tusla&&kaynak()?.closest?.('a[href],button,[tabindex]');if(h)odak(h);else D.activeElement?.blur?.();}
 if(an===true||az())bit();
 else if(k){snf(ic,'cek',1);kaynakGizle(k.e);const a=[s.s,s.x,s.y],z=zemin.style.opacity===''?1:+zemin.style.opacity;canli_(s.k,1);an_=canlan(230,t=>{s.s=a[0]+(k.s-a[0])*t;s.x=a[1]+(k.x-a[1])*t;s.y=a[2]+(k.y-a[2])*t;ciz(s);kirp(s,k.c,k.r,max(.001,t));zeminYaz(z*(1-min(1,t*1.15)))},bit)}
 else{const a=s?[s.s,s.y,+zemin.style.opacity]:null,c=ic.classList.contains('iz-cek');an_=canlan(160,t=>{kok.style.opacity=1-t;if(a&&c){s.y=a[1]+80*t;ciz(s)}},bit)}
 cagir(f,i,o.asil);olay();return true
 }
 const alanDoldurBos=()=>{ic.insertBefore(den,ust);alan_.replaceChildren();ayr.gv.replaceChildren();mnu.gv.replaceChildren();kart.replaceChildren()};

 const API=Object.freeze({ac,kapat:()=>kapat(),acik:()=>acikMi,kayan:()=>acikMi&&kayanMi,git:i=>git(i),bildir:y=>acikMi&&bildir(yz(y)),surum:SURUM});
 on(window,'keydown',tus,true);/* hemen kurulur: sitenin sonradan eklediği tuş dinleyicilerinden önce çalışsın */
 window.plusIzle=API
})();
