
        const $ = id => document.getElementById(id);
        const turkey = [[41.01,28.98],[39.93,32.85],[38.42,27.14],[36.89,30.70],[40.19,29.06],[37.87,32.48],[37,35.32],[41.29,36.33],[39.75,37.02],[38.67,39.22],[37.92,40.23],[40.99,39.72]];
        const europe = [[48.85,2.35],[52.52,13.4],[41.9,12.5],[40.42,-3.7],[51.5,-.12],[59.33,18.07],[50.08,14.43],[47.5,19.04],[38.72,-9.14],[60.17,24.94],[52.23,21.01],[45.81,15.98],[46.95,7.45],[53.35,-6.26],[37.98,23.73]];
        const world = [...turkey,...europe,[35.68,139.69],[37.56,126.97],[1.35,103.82],[-33.87,151.21],[-36.85,174.76],[40.71,-74],[49.28,-123.12],[19.43,-99.13],[-23.55,-46.63],[-34.6,-58.38],[-33.92,18.42],[14.6,120.98],[13.75,100.5],[43.65,-79.38],[34.05,-118.24],[4.71,-74.07],[-12.05,-77.04],[3.14,101.69]];
        let map, panorama, service, marker, answer, line, target, chosen;
        let round = 0, total = 0, generation = 0, phase = 'idle', region = 'world';
        const used = new Set();
        const POINTS = [5000, 4000, 3000, 2000, 1000, 500];
        const RADII = [1000, 500, 100, 25, 5]; // km
        let gameId = null, saving = false;
        let attempts = [], hintCircle = null, guessMarkers = [];
        function attemptHud() {
            $('attempts').replaceChildren();
            for (let i = 0; i < 6; i++) {
                const cell = document.createElement('span');
                cell.textContent = i + 1;
                if (attempts[i]) cell.className = attempts[i].km <= 1 ? 'hit' : 'miss';
                $('attempts').appendChild(cell);
            }
            $('history').textContent = attempts.map((a,i) => `${i+1}: ${a.km.toFixed(2)} km`).join(' • ');
        }
        // Küresel koordinatlarda hedefin çevresinde rastgele merkez üret.
        function offset(origin, km, angle) {
            const rad = Math.PI / 180;
            const p = origin.lat() * rad, l = origin.lng() * rad;
            const d = km / 6371;
            const q = Math.asin(Math.sin(p)*Math.cos(d) + Math.cos(p)*Math.sin(d)*Math.cos(angle));
            const m = l + Math.atan2(Math.sin(angle)*Math.sin(d)*Math.cos(p), Math.cos(d)-Math.sin(p)*Math.sin(q));
            return new google.maps.LatLng(q/rad, ((m/rad+540)%360)-180);
        }
        // En iyi tahmine göre dinamik ipucu yarıçapı (km).
        function calculateHintRadius() {
            const bestKm = Math.min(...attempts.map(a => a.km));
            const limit = RADII[attempts.length - 1];
            const previousRadius = hintCircle ? hintCircle.getRadius() / 1000 : Infinity;
            return Math.min(limit, bestKm * 0.5, previousRadius * 0.5);
        }

        function showHint(radius) {
            const previous = hintCircle;
            // Garantili iç içe daire için önceki merkezden hedefe doğru
            // orantılı bir merkez oluştur; rastgele aday bulunursa onu kullan.
            let center = target;
            if (previous) {
                const old = previous.getCenter();
                const d = distance(target, old);
                const rad = Math.PI / 180;
                const p = target.lat() * rad, q = old.lat() * rad;
                const dl = (old.lng() - target.lng()) * rad;
                const bearing = Math.atan2(Math.sin(dl) * Math.cos(q),
                    Math.cos(p) * Math.sin(q) - Math.sin(p) * Math.cos(q) * Math.cos(dl));
                center = offset(target, d * radius / (previous.getRadius() / 1000), bearing);
            } else {
                center = offset(target, radius * 0.5, Math.random() * 2 * Math.PI);
            }
            // Yeni daire hedefi içerir ve önceki dairenin içinde kalır.
            for (let i = 0; i < 200; i++) {
                const candidate = offset(target, radius * Math.sqrt(Math.random()) * .9, Math.random()*2*Math.PI);
                if (!previous || distance(candidate, previous.getCenter()) + radius <= previous.getRadius()/1000) {
                    center = candidate;
                    break;
                }
            }
            if (previous) previous.setMap(null);
            hintCircle = new google.maps.Circle({map, center, radius: radius*1000,
                strokeColor:'#e9bd65', strokeWeight:2, fillColor:'#e9bd65', fillOpacity:.18, clickable:false});
            map.fitBounds(hintCircle.getBounds(), 24);
        }
        const status = message => $('status').textContent = message;
        function hud() {
            $('round').textContent = `Tur ${round}/5`;
            $('score').textContent = total.toLocaleString('tr-TR') + ' puan';
        }
        // Google Maps JavaScript API is loaded when the game starts.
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
                status(`Tahmin ${attempts.length+1}/6 • Olası puan: ${POINTS[attempts.length]}`);
            });
        }
        function findPanorama(location) {
            return new Promise(resolve => {
                service.getPanorama({location, radius: 3000, preference: google.maps.StreetViewPreference.NEAREST, source: google.maps.StreetViewSource.OUTDOOR}, (data, result) => {
                    resolve(result === google.maps.StreetViewStatus.OK ? data : null);
                });
            });
        }
        async function nextRound() {
            const g = ++generation;
            setMapCollapsed(false);
            phase = 'loading';
            chosen = target = null;
            attempts = [];
            attemptHud();
            if (hintCircle) hintCircle.setMap(null);
            hintCircle = null;
            for (const item of guessMarkers) item.setMap(null);
            guessMarkers = [];
            for (const item of [marker, answer, line]) if (item) item.setMap(null);
            marker = answer = line = null;
            map.setCenter(region === 'turkey' ? {lat:39,lng:35} : region === 'europe' ? {lat:50,lng:15} : {lat:20,lng:0});
            map.setZoom(region === 'turkey' ? 5 : region === 'europe' ? 4 : 2);
            $('guess').disabled = true;
            $('guess').textContent = 'Tahmini onayla';
            status('Sokak görüntüsü aranıyor…');
            const pool = {turkey,europe,world}[region];
            try {
                for (let i = 0; i < 15; i++) {
                    if (g !== generation) return;
                    const [lat,lng] = pool[Math.floor(Math.random()*pool.length)];
                    const data = await findPanorama({lat:lat+(Math.random()-.5)*.12,lng:lng+(Math.random()-.5)*.12});
                    if (g !== generation) return;
                    if (!data?.location?.latLng || used.has(data.location.pano)) continue;
                    target = data.location.latLng;
                    used.add(data.location.pano);
                    panorama.setPano(data.location.pano);
                    panorama.setPov({heading:Math.random()*360,pitch:0});
                    panorama.setZoom(0);
                    panorama.setVisible(true);
                    round++;
                    hud();
                    phase = 'guess';
                    if (mobileLayout.matches) setMapCollapsed(true);
                    status('Sokağı incele. 6 tahmin hakkın var.');
                    return;
                }
                throw new Error('Uygun sokak görüntüsü bulunamadı.');
            } catch (error) {
                if (g !== generation) return;
                phase = 'idle';
                status(error.message);
                $('guess').textContent = 'Tekrar dene';
                $('guess').disabled = false;
            }
        }
        function distance(a,b) {
            const rad = Math.PI/180;
            const h = Math.sin((b.lat()-a.lat())*rad/2)**2 + Math.cos(a.lat()*rad)*Math.cos(b.lat()*rad)*Math.sin((b.lng()-a.lng())*rad/2)**2;
            return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));
        }
        $('guess').onclick = async () => {
            if (saving) return;
            if (phase === 'result' || phase === 'idle') {
                if (round >= 5) $('setup').showModal();
                else nextRound();
                return;
            }
            if (phase !== 'guess' || !chosen || !target) return;
            const km = distance(chosen,target);
            if (gameId) {
                saving = true;
                $('guess').disabled = true;
                try {
                    const {error} = await db.rpc('record_guess', {p_game:gameId,p_round:round,p_lat:chosen.lat(),p_lng:chosen.lng(),p_target_lat:target.lat(),p_target_lng:target.lng()});
                    if(error) throw error;
                } catch(e) { status('Kayıt başarısız: '+e.message); $('guess').disabled=false; return; }
                finally { saving=false; }
                $('guess').disabled=false;
            }
            attempts.push({km, position: chosen});
            attemptHud();
            const success = km <= 1;
            if (!success && attempts.length < 6) {
                if (marker) {
                    marker.setLabel(String(attempts.length));
                    guessMarkers.push(marker);
                    marker = null;
                }
                chosen = null;
                showHint(calculateHintRadius());
                $('guess').disabled = true;
                status(`${km.toFixed(2)} km • ${6-attempts.length} hak kaldı • Hedef sarı dairenin içinde. Olası puan: ${POINTS[attempts.length]}`);
                return;
            }
            if (hintCircle) hintCircle.setMap(null);
            hintCircle = null;
            const points = success ? POINTS[attempts.length-1] : 0;
            total += points;
            hud();
            answer = new google.maps.Marker({map,position:target,label:'G',title:'Gerçek konum'});
            line = new google.maps.Polyline({map,path:[chosen,target],strokeColor:'#d89b20',strokeWeight:3,geodesic:true});
            const bounds = new google.maps.LatLngBounds();
            bounds.extend(chosen); bounds.extend(target);
            map.fitBounds(bounds,30);
            google.maps.event.addListenerOnce(map,'idle',()=>{if(map.getZoom()>14) map.setZoom(14);});
            phase = 'result';
            status(`${success ? "Başarılı!" : "Hakların bitti."} ${km.toFixed(2)} km • +${points} puan` + (round===5 ? ` • Oyun bitti: ${total}/25000` : ''));
            $('guess').textContent = round===5 ? 'Yeni oyun' : 'Sonraki tur';
        };
        $('expand').onclick = () => {
            const large = $('panel').classList.toggle('large');
            $('expand').textContent = large ? 'Haritayı küçült' : 'Haritayı büyüt';
            if (map) google.maps.event.trigger(map,'resize');
        };
        $('settings').onclick = () => $('setup').showModal();
        $('start').onclick = async () => {
            const key = GOOGLE_KEY;
            if (!key && !map) { $('error').textContent = 'API anahtarını gir.'; return; }
            $('start').disabled = true;
            $('error').textContent = '';
            try {
                await loadGoogle(key);
                initialize();
                region = $('region').value;
                round = total = 0;
                gameId = null;
                const {data:{session}} = await db.auth.getSession();
                if(session && !new URLSearchParams(location.search).has('guest')) {
                    const {data,error} = await db.rpc('start_game',{p_region:region});
                    if(error) throw error;
                    gameId=data;
                }
                used.clear();
                hud();
                $('setup').close();
                nextRound();
            } catch (error) { $('error').textContent = error.message; }
            finally { $('start').disabled = false; }
        };
        setMapCollapsed(mobileLayout.matches);
        $('setup').showModal();
    