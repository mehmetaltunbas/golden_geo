
        const $ = id => document.getElementById(id);
        const turkey = [[41.01,28.98],[39.93,32.85],[38.42,27.14],[36.89,30.70],[40.19,29.06],[37.87,32.48],[37,35.32],[41.29,36.33],[39.75,37.02],[38.67,39.22],[37.92,40.23],[40.99,39.72]];
        const europe = [[48.85,2.35],[52.52,13.4],[41.9,12.5],[40.42,-3.7],[51.5,-.12],[59.33,18.07],[50.08,14.43],[47.5,19.04],[38.72,-9.14],[60.17,24.94],[52.23,21.01],[45.81,15.98],[46.95,7.45],[53.35,-6.26],[37.98,23.73]];
        const world = [...turkey,...europe,[35.68,139.69],[37.56,126.97],[1.35,103.82],[-33.87,151.21],[-36.85,174.76],[40.71,-74],[49.28,-123.12],[19.43,-99.13],[-23.55,-46.63],[-34.6,-58.38],[-33.92,18.42],[14.6,120.98],[13.75,100.5],[43.65,-79.38],[34.05,-118.24],[4.71,-74.07],[-12.05,-77.04],[3.14,101.69]];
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
                service.getPanorama({location, radius: 3000, preference: google.maps.StreetViewPreference.NEAREST, source: google.maps.StreetViewSource.OUTDOOR}, (data, result) => {
                    resolve(result === google.maps.StreetViewStatus.OK ? data : null);
                });
            });
        }

async function next(){
 if(saving)return; saving=true;phase='loading';$('guess').disabled=true;status('Konum aranıyor…');
 try{for(const x of overlays)x.setMap(null);overlays=[];if(marker)marker.setMap(null);marker=null;chosen=null;target=null;
 let g=guest?null:await rpc('geo_next',{p_region:region});
 for(let i=0;!g&&i<20;i++){const pool={world,europe,turkey}[region];const [lat,lng]=pool[Math.floor(Math.random()*pool.length)];const d=await findPanorama({lat:lat+(Math.random()-.5)*.12,lng:lng+(Math.random()-.5)*.12});if(!d?.location?.latLng)continue;const heading=Math.random()*360;target=d.location.latLng;g=guest?{pano:d.location.pano,heading}:await rpc('geo_next',{p_region:region,p_pano:d.location.pano,p_lat:target.lat(),p_lng:target.lng(),p_heading:heading});}
 if(!g)throw Error('Konum bulunamadı. Tekrar dene.');gameId=g.id;panorama.setPano(g.pano);panorama.setPov({heading:g.heading,pitch:0});panorama.setZoom(0);panorama.setVisible(true);map.setCenter(region==='turkey'?{lat:39,lng:35}:region==='europe'?{lat:50,lng:15}:{lat:20,lng:0});map.setZoom(region==='turkey'?5:region==='europe'?4:2);$('history').replaceChildren();$('score').textContent='';$('guess').textContent='Tahmini onayla';phase='guess';status('Tek tahmin hakkın var.');setMapCollapsed(mobileLayout.matches);
 }catch(e){phase='idle';status(e.message);$('guess').textContent='Tekrar dene';$('guess').disabled=false;setMapCollapsed(false);}finally{saving=false;}
}
function draw(rows){const bounds=new google.maps.LatLngBounds();const t={lat:rows[0].target_lat,lng:rows[0].target_lng};bounds.extend(t);overlays.push(new google.maps.Marker({map,position:t,label:'G',title:'Gerçek konum'}));$('history').replaceChildren();rows.forEach((r,i)=>{const pos={lat:r.lat,lng:r.lng};bounds.extend(pos);overlays.push(new google.maps.Marker({map,position:pos,label:String(i+1),title:r.player}),new google.maps.Polyline({map,path:[t,pos],geodesic:true,strokeColor:['#e9bd65','#ef5350','#42a5f5','#66bb6a'][i%4],strokeWeight:3}));const el=document.createElement('div');el.textContent=`${i+1}. ${r.player}: ${r.km.toFixed(2)} km · ${r.score} puan`; $('history').append(el);});setMapCollapsed(false);map.fitBounds(bounds,35);google.maps.event.addListenerOnce(map,'idle',()=>{if(map.getZoom()>14)map.setZoom(14);});}
$('guess').onclick=async()=>{if(saving)return;if(phase==='result'||phase==='idle'){next();return;}if(phase!=='guess'||!chosen)return;saving=true;$('guess').disabled=true;try{let r;if(guest){const a=chosen,b=target,rad=Math.PI/180;const km=12742*Math.asin(Math.sqrt(Math.min(1,Math.sin((b.lat()-a.lat())*rad/2)**2+Math.cos(a.lat()*rad)*Math.cos(b.lat()*rad)*Math.sin((b.lng()-a.lng())*rad/2)**2)));r={lat:a.lat(),lng:a.lng(),target_lat:b.lat(),target_lng:b.lng(),km,score:Math.round(5000*Math.exp(-km/1000))};}else r=await rpc('geo_submit',{p_id:gameId,p_lat:chosen.lat(),p_lng:chosen.lng()});phase='result';$('score').textContent=r.score+' puan';status(`${r.km.toFixed(2)} km · ${r.score} puan`);if(marker)marker.setMap(null);draw([{...r,player:'Sen'}]);if(!guest){try{const rows=await rpc('geo_results',{p_location:r.location_id});if(rows.length){for(const x of overlays)x.setMap(null);overlays=[];draw(rows);}}catch(e){status('Tahmin kaydedildi; karşılaştırma yüklenemedi: '+e.message);}}$('guess').textContent='Sonraki oyun';}catch(e){status(e.message);}finally{saving=false;$('guess').disabled=false;}};
$('expand').onclick=()=>{const large=$('panel').classList.toggle('large');$('expand').textContent=large?'Haritayı küçült':'Haritayı büyüt';if(map)google.maps.event.trigger(map,'resize');};
$('settings').onclick=()=>{if(!saving)$('setup').showModal();};
$('start').onclick=async()=>{if(saving)return;$('start').disabled=true;try{await loadGoogle(GOOGLE_KEY);initialize();const {data:{session}}=await db.auth.getSession();guest=!session||new URLSearchParams(location.search).has('guest');region=$('region').value;$('setup').close();await next();}catch(e){$('error').textContent=e.message;}finally{$('start').disabled=false;}};
(async()=>{const id=new URLSearchParams(location.search).get('result');if(!id){$('setup').showModal();return;}try{await loadGoogle(GOOGLE_KEY);initialize();const rows=await rpc('geo_results',{p_location:id});if(!rows.length)throw Error('Bu konumun sonuçlarını görmek için önce oynamalısın.');$('street').style.display='none';$('panel').classList.add('large');draw(rows);phase='result';status('Arkadaşların tahminleri');$('guess').textContent='Yeni oyun';$('guess').disabled=false;$('guess').onclick=()=>location.href='game.html';}catch(e){$('setup').showModal();$('error').textContent=e.message;}})();
