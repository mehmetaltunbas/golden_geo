
        const $ = id => document.getElementById(id);
const countries = [
 [[40.77,30.4],[38.73,35.49],[40.78,29.94]], // Türkiye
 [[47.22,-1.55],[45.76,4.85],[43.61,3.88]], // France
 [[51.96,7.63],[49.45,11.08],[48.4,10.9]], // Germany
 [[41.65,-.88],[36.72,-4.42],[43.26,-2.94]], // Spain
 [[44.49,11.34],[45.44,10.99],[43.72,10.4]], // Italy
 [[52.48,-1.9],[53.8,-1.55],[50.72,-1.88]], // UK
 [[51.44,5.48],[52.09,5.12]], // Netherlands
 [[51.05,3.72],[50.63,5.57]], // Belgium
 [[52.41,16.93],[51.11,17.03]], // Poland
 [[49.2,16.61],[49.75,13.38]], // Czechia
 [[47.07,15.44],[47.8,13.04]], // Austria
 [[47.56,7.59],[46.52,6.63]], // Switzerland
 [[41.55,-8.42],[40.64,-8.65]], // Portugal
 [[57.71,11.97],[55.6,13.0]], // Sweden
 [[60.39,5.32],[63.43,10.4]], // Norway
 [[56.16,10.2],[55.4,10.39]], // Denmark
 [[61.5,23.76],[60.45,22.27]], // Finland
 [[53.27,-9.05],[51.9,-8.47]], // Ireland
 [[46.25,20.15],[47.53,21.63]], // Hungary
 [[46.77,23.59],[45.76,21.23]], // Romania
 [[43.21,27.91],[42.14,24.75]], // Bulgaria
 [[40.64,22.94],[39.64,22.42]], // Greece
 [[45.55,18.69],[43.51,16.44]], // Croatia
 [[46.56,15.65],[46.24,14.36]], // Slovenia
 [[35.18,136.91],[34.69,135.5],[36.56,136.66]], // Japan
 [[35.87,128.6],[35.16,129.06]], // South Korea
 [[24.15,120.67],[22.63,120.3]], // Taiwan
 [[18.79,98.99],[16.44,102.83]], // Thailand
 [[5.41,100.33],[4.6,101.09]], // Malaysia
 [[-7.8,110.37],[-6.92,107.61]], // Indonesia
 [[10.32,123.9],[7.07,125.6]], // Philippines
 [[17.39,78.49],[12.97,77.59]], // India
 [[-31.95,115.86],[-34.93,138.6],[-27.47,153.03]], // Australia
 [[-43.53,172.63],[-37.79,175.28]], // New Zealand
 [[39.96,-83],[35.23,-80.84],[45.52,-122.68],[39.77,-86.16]], // USA
 [[51.05,-114.07],[45.42,-75.7],[46.81,-71.21]], // Canada
 [[20.67,-103.35],[21.88,-102.29]], // Mexico
 [[-25.43,-49.27],[-19.92,-43.94],[-22.91,-47.06]], // Brazil
 [[-31.42,-64.18],[-32.95,-60.65]], // Argentina
 [[-36.83,-73.05],[-33.05,-71.62]], // Chile
 [[6.25,-75.57],[3.45,-76.53]], // Colombia
 [[-16.4,-71.54],[-8.11,-79.03]], // Peru
 [[-34.9,-56.16],[-34.48,-54.33]], // Uruguay
 [[-29.86,31.02],[-25.75,28.19]], // South Africa
 [[-1.29,36.82],[-4.04,39.67]], // Kenya
 [[6.69,-1.62],[5.56,-.2]], // Ghana
 [[44.82,20.46],[45.25,19.84]], // Serbia
 [[48.72,21.26],[48.15,17.11]], // Slovakia
 [[58.38,26.72],[59.44,24.75]], // Estonia
 [[54.9,23.9],[55.71,21.14]], // Lithuania
 [[56.95,24.1],[56.51,21.01]] // Latvia
];
const randomItem=a=>a[Math.floor(Math.random()*a.length)];
function randomLocation(){const [lat,lng]=randomItem(randomItem(countries));const angle=Math.random()*2*Math.PI;const km=Math.sqrt(4+Math.random()*45);return {lat:lat+km*Math.cos(angle)/111.2,lng:lng+km*Math.sin(angle)/(111.2*Math.cos(lat*Math.PI/180))};}

let map,panorama,service,marker,chosen,phase='idle',saving=false,region='world',gameId,guest=false,target,overlays=[];
const status=s=>$('status').textContent=s;
async function rpc(name,args={}){const {data,error}=await db.rpc(name,args);if(error)throw error;return data;}
        function loadGoogle(key) {
            if (window.google?.maps?.Map) return Promise.resolve();
            return new Promise((resolve, reject) => {
                const script = document.createElement('script');
                window.initGolden = resolve;
                window.gm_authFailure = () => {
                    const message = 'Google API yetkilendirme hatası. Anahtarı, billing ve localhost izinlerini kontrol et.';
                    $('error').textContent = message;
                    status(message);
                    reject(new Error(message));
                };
                script.onerror = () => { script.remove(); reject(new Error('Google Maps yüklenemedi.')); };
                script.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&loading=async&callback=initGolden&v=weekly&language=tr';
                document.head.appendChild(script);
            });
        }
        const mobileLayout = window.matchMedia('(max-width: 600px), (pointer: coarse) and (max-width: 900px)');
        function setMapCollapsed(collapsed) {
            const center = map?.getCenter();
            const zoom = map?.getZoom();
            $('panel').classList.toggle('collapsed', collapsed);
            $('openMap').setAttribute('aria-expanded', String(!collapsed));
            if (!collapsed && map) {
                requestAnimationFrame(() => {
                    google.maps.event.trigger(map, 'resize');
                    if (center) map.setCenter(center);
                    if (zoom != null) map.setZoom(zoom);
                });
            }
        }
        $('openMap').onclick = () => setMapCollapsed(false);
        $('collapseMap').onclick = () => setMapCollapsed(true);
        mobileLayout.addEventListener('change', e => setMapCollapsed(e.matches));
        function initialize() {
            if (map) return;
            map = new google.maps.Map($('map'), {
                center: {lat: 20, lng: 0}, zoom: 2,
                streetViewControl: false, mapTypeControl: false,
                fullscreenControl: false, clickableIcons: false
            });
            panorama = new google.maps.StreetViewPanorama($('street'), {
                addressControl: false, showRoadLabels: false,
                linksControl: true, panControl: true, zoomControl: true,
                fullscreenControl: false, enableCloseButton: false,
                visible: false
            });
            service = new google.maps.StreetViewService();
            map.addListener('click', event => {
                if (phase !== 'guess' || saving) return;
                chosen = event.latLng;
                if (marker) marker.setPosition(chosen);
                else marker = new google.maps.Marker({map, position: chosen, label: 'T'});
                $('guess').disabled = false;
                status('Tek tahmin hakkın var. Hazırsan onayla.');
            });
        }
        function findPanorama(location) {
            return new Promise(resolve => {
                service.getPanorama({location, radius: 650, preference: google.maps.StreetViewPreference.NEAREST, source: google.maps.StreetViewSource.OUTDOOR}, (data, result) => {
                    resolve(result === google.maps.StreetViewStatus.OK ? data : null);
                });
            });
        }

let deadline=0,timer=null;
function stopTimer(){clearInterval(timer);timer=null;}
function tick(){const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));$('round').textContent='⏱ '+String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');$('round').style.color=left<=10?'#ff5757':'#e9bd65';if(left===0&&!saving&&phase==='guess'){stopTimer();submit(true);}}
function startTimer(ms){stopTimer();deadline=Date.now()+ms;tick();timer=setInterval(tick,200);}
async function next(){
 if(saving)return; stopTimer();saving=true;phase='loading';$('guess').disabled=true;status('Konum aranıyor…');
 try{for(const x of overlays)x.setMap(null);overlays=[];if(marker)marker.setMap(null);marker=null;chosen=null;target=null;
 let g=guest?null:await rpc('geo_next',{p_region:region});
 for(let i=0;!g&&i<20;i++){const d=await findPanorama(randomLocation());if(!d?.location?.latLng || (d.links?.length ?? 0)<2)continue;const heading=Math.random()*360;target=d.location.latLng;g=guest?{pano:d.location.pano,heading}:await rpc('geo_next',{p_region:region,p_pano:d.location.pano,p_lat:target.lat(),p_lng:target.lng(),p_heading:heading});}
 if(!g)throw Error('Konum bulunamadı. Tekrar dene.');gameId=g.id;panorama.setPano(g.pano);panorama.setPov({heading:g.heading,pitch:0});panorama.setZoom(0);panorama.setVisible(true);map.setCenter({lat:20,lng:0});map.setZoom(2);$('history').replaceChildren();$('score').textContent='';$('guess').textContent='Tahmini onayla';phase='guess';status('Tek tahmin hakkın var.');setMapCollapsed(mobileLayout.matches);startTimer(guest?120000:Math.max(0,g.remaining_ms??120000));
 }catch(e){phase='idle';status(e.message);$('guess').textContent='Tekrar dene';$('guess').disabled=false;setMapCollapsed(false);}finally{saving=false;if(phase==='guess')tick();}
}
const playerPalette=['#2563eb','#dc2626','#9333ea','#ea580c','#0891b2','#db2777','#4f46e5','#a16207','#475569','#0f766e'];
function playerColor(name,used){let hash=0;for(const c of name)hash=(Math.imul(hash,31)+c.charCodeAt(0))>>>0;let i=hash%playerPalette.length;for(let j=0;j<playerPalette.length;j++){const color=playerPalette[(i+j)%playerPalette.length];if(!used.has(color)){used.add(color);return color;}}return playerPalette[i];}
function midpoint(a,b){const rad=Math.PI/180;const x=p=>[Math.cos(p.lat*rad)*Math.cos(p.lng*rad),Math.cos(p.lat*rad)*Math.sin(p.lng*rad),Math.sin(p.lat*rad)];const u=x(a),v=x(b),w=u.map((n,i)=>n+v[i]);if(Math.hypot(...w)<1e-8)return b;return {lat:Math.atan2(w[2],Math.hypot(w[0],w[1]))/rad,lng:Math.atan2(w[1],w[0])/rad};}
function draw(rows){
 if(!rows.length)return;
 for(const x of overlays)x.setMap(null);overlays=[];
 const bounds=new google.maps.LatLngBounds();const t={lat:rows[0].target_lat,lng:rows[0].target_lng};bounds.extend(t);
 const colors=new Map(); [...rows].sort((a,b)=>String(a.player).localeCompare(String(b.player)) || a.lat-b.lat || a.lng-b.lng).forEach((r,i)=>colors.set(r,playerPalette[i%playerPalette.length]));
 const label=(text,color)=>({text,color,fontSize:'13px',fontWeight:'bold',className:'geo-result-label'});
 const pin=(color)=>({path:google.maps.SymbolPath.CIRCLE,scale:8,fillColor:color,fillOpacity:1,strokeColor:'#fff',strokeWeight:2,labelOrigin:new google.maps.Point(0,-2.5)});
 overlays.push(new google.maps.Marker({map,position:t,icon:pin('#15803d'),label:label('Gerçek konum','#15803d'),title:'Gerçek konum',zIndex:1000}));
 $('history').replaceChildren();
 rows.forEach((r,i)=>{if(r.lat==null||r.lng==null){const el=document.createElement('div');el.textContent=r.player+' · FAILED · 0 puan';el.style.color=colors.get(r);$('history').append(el);return;}const pos={lat:r.lat,lng:r.lng},color=colors.get(r),distance=Number(r.km).toLocaleString('tr-TR',{maximumFractionDigits:2})+' km';bounds.extend(pos);
 overlays.push(new google.maps.Polyline({map,path:[t,pos],geodesic:true,strokeColor:color,strokeOpacity:0.9,strokeWeight:3}));
 overlays.push(new google.maps.Marker({map,position:pos,icon:pin(color),label:label(String(r.player),color),title:r.player+' · '+distance,zIndex:100+i}));
 if(Number(r.km)>0.01)overlays.push(new google.maps.Marker({map,position:midpoint(t,pos),icon:{path:google.maps.SymbolPath.CIRCLE,scale:0,fillOpacity:0,strokeOpacity:0},label:label(distance,color),clickable:false,zIndex:10+i}));
 const el=document.createElement('div');const dot=document.createElement('span');dot.style.cssText='display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;background:'+color;el.append(dot,document.createTextNode(`${i+1}. ${r.player}: ${distance} · ${r.score} puan`));$('history').append(el);
 });
 if(!document.getElementById('geo-label-style')){const style=document.createElement('style');style.id='geo-label-style';style.textContent='.geo-result-label{background:rgba(255,255,255,.96);padding:3px 6px;border:1px solid currentColor;border-radius:5px;box-shadow:0 1px 4px #0003;white-space:nowrap;}';document.head.append(style);}
 setMapCollapsed(false);requestAnimationFrame(()=>{map.fitBounds(bounds,55);google.maps.event.addListenerOnce(map,'idle',()=>{if(map.getZoom()>14)map.setZoom(14);});});
}
async function submit(timeout=false){if(saving||phase!=='guess'||(!timeout&&!chosen))return;timeout=timeout||Date.now()>=deadline;saving=true;stopTimer();$('guess').disabled=true;try{let r;if(guest){const b=target;if(timeout)r={lat:null,lng:null,km:null,score:0,target_lat:b.lat(),target_lng:b.lng()};else{const a=chosen,rad=Math.PI/180;const km=12742*Math.asin(Math.sqrt(Math.min(1,Math.sin((b.lat()-a.lat())*rad/2)**2+Math.cos(a.lat()*rad)*Math.cos(b.lat()*rad)*Math.sin((b.lng()-a.lng())*rad/2)**2)));r={lat:a.lat(),lng:a.lng(),target_lat:b.lat(),target_lng:b.lng(),km,score:Math.round(5000*Math.exp(-km/1000))};}}else r=await rpc('geo_submit',{p_id:gameId,p_lat:timeout?null:chosen.lat(),p_lng:timeout?null:chosen.lng()});phase='result';$('round').textContent=r.km==null?'FAILED':'Tamamlandı';$('score').textContent=r.score+' puan';status(r.km==null?'FAILED · Süre doldu · 0 puan':`${r.km.toFixed(2)} km · ${r.score} puan`);if(marker)marker.setMap(null);draw([{...r,player:'Sen'}]);if(!guest){try{const rows=await rpc('geo_results',{p_location:r.location_id});if(rows.length)draw(rows);}catch(e){status('Sonuç kaydedildi; karşılaştırma yüklenemedi: '+e.message);}}$('guess').textContent='Sonraki oyun';}catch(e){status(e.message);if(Date.now()>=deadline){phase='retry';$('guess').textContent='Sonucu kaydet (tekrar)';setMapCollapsed(false);}else{timer=setInterval(tick,200);}}finally{saving=false;$('guess').disabled=false;}}
$('guess').onclick=()=>{if(phase==='result'||phase==='idle')next();else if(phase==='retry'){phase='guess';submit(true);}else submit();};
$('expand').onclick=()=>{const large=$('panel').classList.toggle('large');$('expand').textContent=large?'Haritayı küçült':'Haritayı büyüt';if(map)google.maps.event.trigger(map,'resize');};
$('settings').onclick=()=>{if(!saving&&phase!=='guess'&&phase!=='retry')$('setup').showModal();};
$('start').onclick=async()=>{if(saving)return;$('start').disabled=true;try{await loadGoogle(GOOGLE_KEY);initialize();const {data:{session}}=await db.auth.getSession();guest=!session||new URLSearchParams(location.search).has('guest');region='world';$('setup').close();await next();}catch(e){$('error').textContent=e.message;}finally{$('start').disabled=false;}};
(async()=>{const id=new URLSearchParams(location.search).get('result');if(!id){$('setup').showModal();return;}try{await loadGoogle(GOOGLE_KEY);initialize();const rows=await rpc('geo_results',{p_location:id});if(!rows.length)throw Error('Bu konumun sonuçlarını görmek için önce oynamalısın.');$('street').style.display='none';$('panel').classList.add('large');draw(rows);phase='result';status('Arkadaşların tahminleri');$('guess').textContent='Yeni oyun';$('guess').disabled=false;$('guess').onclick=()=>location.href='game.html';}catch(e){$('setup').showModal();$('error').textContent=e.message;}})();
