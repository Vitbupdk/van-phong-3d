import * as T from 'three';
import { mergeBoxGeometries } from './geometry-batch.js';
import { M1_DESKS,rot2 } from './life-fsm.js';
const mkCan = (w,h) => { const c = document.createElement('canvas');c.width = w;c.height = h;return [c,c.getContext('2d')];};
const mkTex = (c) => { const t = new T.CanvasTexture(c);t.colorSpace = T.SRGBColorSpace;return t;};
const mkBoxes = (rows) => mergeBoxGeometries(rows.map(([x,y,z,w,h,d,color = '#ffffff',ry = 0]) => ({ x,y,z,w,h,d,color,ry })),T);
const FONT = 'system-ui,sans-serif';
export function getVietnamRhythm(d = new Date()) {
const h = (d.getUTCHours() + 7) % 24;
if (h >= 8 && h < 9) return `${h}h VN · Họp đứng bảng trắng`;
if (h >= 12 && h < 13) return `${h}h VN · Ăn trưa chung pantry`;
if (h === 15) return `${h}h VN · Giải lao thể dục 1p`;
if (h >= 22 || h < 6) return `${String(h).padStart(2, '0')}h VN · Ca đêm đèn ấm`;
return `${String(h).padStart(2, '0')}h VN · Giờ làm việc ban ngày`;
}
export function makeSoftDotTex(inner = 'rgba(255,255,255,0.92)',outer = 'rgba(255,255,255,0)') {
const [c,g] = mkCan(64,64);
const gr = g.createRadialGradient(32,32,2,32,32,30);
gr.addColorStop(0,inner);gr.addColorStop(0.55,inner.replace(/[\d.]+\)$/,'0.32)'));gr.addColorStop(1,outer);
g.fillStyle = gr;g.fillRect(0,0,64,64);
return new T.CanvasTexture(c);
}
function mergeAtlasQuads(items,cols,rows,pad = 0.008) {
const pos = [];const uv = [];const idx = [];
const m = new T.Matrix4();const q = new T.Quaternion();
const e = new T.Euler();const p = new T.Vector3();const v = new T.Vector3();const s = new T.Vector3(1,1,1);
items.forEach(({ w,h,x,y,z,rx = 0,ry = 0,rz = 0,col,row },qi) => {
e.set(rx,ry,rz,'YXZ');q.setFromEuler(e);p.set(x,y,z);m.compose(p,q,s);
const hw = w * 0.5;const hh = h * 0.5;
const u0 = (col + pad) / cols;const u1 = (col + 1 - pad) / cols;
const v0 = (rows - 1 - row + pad) / rows;const v1 = (rows - row - pad) / rows;
for (const [cx,cy,cu,cv] of [[-hw,hh,u0,v1],[hw,hh,u1,v1],[-hw,-hh,u0,v0],[hw,-hh,u1,v0]]) {
v.set(cx,cy,0).applyMatrix4(m);pos.push(v.x,v.y,v.z);uv.push(cu,cv);
}
const b = qi * 4;idx.push(b,b + 2,b + 1,b + 2,b + 3,b + 1);
});
const geo = new T.BufferGeometry();
geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
geo.setIndex(idx);
return geo;
}
function makeWindowSky() {
const [c,g] = mkCan(512,320);const tex = mkTex(c);
const blds = [[8,180,44,140],[56,134,52,186],[114,162,40,158],[160,104,58,216],[224,142,46,178],[276,94,58,226],[340,132,48,188],[394,116,54,204],[454,154,50,166]];
const draw = (nb,t) => {
const gr = g.createLinearGradient(0,0,0,320);
const stops = nb > 0.5 ? ['#131822','#1e2534','#2d3442'] : ['#9eb4c2','#ccd8e0','#ebe9e2'];
gr.addColorStop(0,stops[0]);gr.addColorStop(0.52,stops[1]);gr.addColorStop(1,stops[2]);
g.fillStyle = gr;g.fillRect(0,0,512,320);
if (nb > 0.5) {
g.fillStyle = '#e8e4d8';g.beginPath();g.arc(388,58,19,0,6.29);g.fill();
g.fillStyle = '#161c28';g.beginPath();g.arc(396,52,16,0,6.29);g.fill();
for (let i = 0;i < 28;i++) { g.fillStyle = `rgba(232,236,244,${0.32 + 0.38 * Math.abs(Math.sin(t * 1.1 + i))})`;g.fillRect((i * 71) % 504,(i * 37) % 120,2,2);}
} else {
const sg = g.createRadialGradient(118,68,8,118,68,96);
sg.addColorStop(0,'rgba(255,252,244,.82)');sg.addColorStop(1,'rgba(245,240,228,0)');
g.fillStyle = sg;g.fillRect(10,0,220,170);
g.fillStyle = 'rgba(255,255,253,.78)';
for (const [bx,cy,s] of [[80,62,22],[250,48,26],[405,84,19]]) {
const cx = ((bx + t * 6) % 580) - 35;
g.beginPath();g.arc(cx,cy,s,0,6.29);g.arc(cx + s * 0.9,cy - 3,s * 0.8,0,6.29);g.arc(cx - s * 0.8,cy + 4,s * 0.68,0,6.29);g.fill();
}
}
blds.forEach(([x,y,w,h],bi) => {
g.fillStyle = nb > 0.5 ? (bi % 2 ? '#171d28' : '#202836') : (bi % 3 === 0 ? '#9aa6b0' : bi % 2 ? '#adb7bf' : '#c2cbd2');
g.fillRect(x,y,w,h);
for (let r = 0;r < ((h - 14) / 14) | 0;r++) for (let cl = 0;cl < ((w - 10) / 11) | 0;cl++) {
if ((bi * 11 + r * 7 + cl * 5) % 4 === 0) continue;
g.fillStyle = nb > 0.5 ? ((r + cl + bi) % 4 === 0 ? '#c8bca6' : '#e6d3ae') : 'rgba(255,252,246,.52)';
g.fillRect(x + 6 + cl * 11,y + 7 + r * 14,6,8);
}
});
g.fillStyle = nb > 0.5 ? '#1b2621' : '#6a7e6f';
for (let i = 0;i < 13;i++) { g.beginPath();g.arc(i * 44,316,26 + (i % 3) * 9,0,6.29);g.fill();}
tex.needsUpdate = true;
};
draw(0,0);
return { tex,draw };
}
function makePill(w,h,bg,border,fg,text,px = 24,tail = false) {
const [c,g] = mkCan(w,h);const bh = tail ? h - 22 : h - 14;
g.fillStyle = bg;g.beginPath();g.roundRect(8,7,w - 16,bh,22);g.fill();
g.strokeStyle = border;g.lineWidth = 4;g.stroke();
if (tail) { g.beginPath();g.moveTo(w * 0.5 - 12,bh + 7);g.lineTo(w * 0.5,h - 2);g.lineTo(w * 0.5 + 12,bh + 7);g.fill();}
g.fillStyle = fg;g.font = `800 ${px}px ${FONT}`;g.textAlign = 'center';g.textBaseline = 'middle';
g.fillText(text,w * 0.5,7 + bh * 0.5);
return mkTex(c);
}
export function buildM1Office(scene,gltfLoader,{ isMobile = false } = {}) {
const group = new T.Group();scene.add(group);
const disp = [];const keep = (x) => (disp.push(x),x);
const tl = new T.TextureLoader();
const tDay = keep(tl.load('./assets/models/m1/bake_day.webp?v=m2c'));
const tNight = keep(tl.load('./assets/models/m1/bake_night.webp?v=m2c'));
for (const t of [tDay,tNight]) { t.flipY = false;t.colorSpace = T.NoColorSpace;t.anisotropy = isMobile ? 2 : 4;}
const uNight = { value: 0 };
const bakedMat = keep(new T.ShaderMaterial({
uniforms: { tDay: { value: tDay },tNight: { value: tNight },uNight },
vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader: `uniform sampler2D tDay,tNight;uniform float uNight;varying vec2 vUv;void main(){
      vec3 d=pow(max(texture2D(tDay,vUv).rgb,vec3(0.)),vec3(2.2))*vec3(1.0,1.0,0.99);
      vec3 n=pow(max(texture2D(tNight,vUv).rgb,vec3(0.)),vec3(2.2))*vec3(1.62,1.54,1.42)+vec3(0.035,0.032,0.028);
      vec3 c=mix(d,n,uNight);float l=dot(c,vec3(.299,.587,.114));
      gl_FragColor=vec4(max(mix(vec3(l),c,mix(1.00,0.92,uNight)),vec3(0.)),1.);
      #include <colorspace_fragment>
    }`,
toneMapped: false,
}));
let roomLoaded = false;
gltfLoader.load('./assets/models/m1/room_baked.glb?v=m2c',(gltf) => {
gltf.scene.traverse((o) => { if (o.isMesh) { o.material = bakedMat;o.castShadow = o.receiveShadow = false;} });
group.add(gltf.scene);roomLoaded = true;
},undefined,(e) => console.warn('m1 load:',e?.message || e));
const sky = makeWindowSky();keep(sky.tex);
const skyM = new T.Mesh(keep(new T.PlaneGeometry(4.45,2.65)),keep(new T.MeshBasicMaterial({ map: sky.tex,toneMapped: false })));
skyM.position.set(-6.44,1.66,-0.40);skyM.rotation.y = Math.PI * 0.5;group.add(skyM);
const [sunC,sg] = mkCan(256,512);
sg.save();sg.filter = 'blur(4px)';
const sfg = sg.createLinearGradient(0,0,256,0);
sfg.addColorStop(0,'rgba(255,250,240,.34)');sfg.addColorStop(0.68,'rgba(255,248,236,.14)');sfg.addColorStop(1,'rgba(255,248,236,0)');
sg.fillStyle = sfg;
for (let r = 0;r < 6;r++) for (let c = 0;c < 2;c++) sg.fillRect(10 + c * 118,8 + r * 41,102,31);
sg.restore();
const bgr = sg.createLinearGradient(0,256,0,512);
bgr.addColorStop(0,'rgba(255,250,242,.18)');bgr.addColorStop(0.55,'rgba(255,248,236,.06)');bgr.addColorStop(1,'rgba(255,248,236,0)');
sg.fillStyle = bgr;for (let i = 0;i < 6;i++) sg.fillRect(6 + i * 42,256,33,256);
const sunMat = keep(new T.MeshBasicMaterial({ map: keep(new T.CanvasTexture(sunC)),transparent: true,opacity: 0.44,blending: T.AdditiveBlending,depthWrite: false,side: T.DoubleSide,toneMapped: false }));
const sunAll = new T.Mesh(keep(mergeAtlasQuads([
{ w: 6.4,h: 4.1,x: -2.95,y: 0.021,z: -0.05,rx: -Math.PI * 0.5,rz: -0.14,col: 0,row: 0 },
{ w: 4.1,h: 5.5,x: -3.55,y: 1.32,z: -0.25,rx: 1.02,ry: Math.PI * 0.5,col: 0,row: 1 },
],1,2,0.004)),sunMat);
group.add(sunAll);
group.add(new T.Mesh(keep(mkBoxes([
[3.36,1.18,-3.55,0.016,2.28,1.54],[4.72,1.18,-1.48,2.68,2.28,0.016],
[-5.00,0.45,4.18,2.08,0.78,0.016],[-6.06,0.45,3.05,0.016,0.78,2.22],
])),keep(new T.MeshPhongMaterial({ color: 0xe6eaec,specular: 0xf4f6f7,shininess: 80,transparent: true,opacity: 0.14,depthWrite: false,side: T.DoubleSide,toneMapped: false }))));
group.add(new T.Mesh(keep(mkBoxes([
[3.36,1.04,-3.55,0.02,0.24,1.54],[4.72,1.04,-1.48,2.68,0.24,0.02],
])),keep(new T.MeshBasicMaterial({ color: 0xeceeed,transparent: true,opacity: 0.22,depthWrite: false,side: T.DoubleSide }))));
const qaBeaconMat = keep(new T.MeshBasicMaterial({ color: 0x5f8f76,toneMapped: false }));
const qaBeacon = new T.Mesh(keep(new T.SphereGeometry(0.082,12,10)),qaBeaconMat);
qaBeacon.position.set(3.36,2.47,-1.48);group.add(qaBeacon);
const leds = [];
for (const sz of [-0.55,0.35]) for (let u = 0;u < 5;u++) {
leds.push([5.38,0.4 + u * 0.28,sz - 0.16,0.018,0.032,0.08,u % 3 === 0 ? '#6f9e86' : u % 2 ? '#9ca6ad' : '#d8d3c8']);
leds.push([5.38,0.4 + u * 0.28,sz + 0.10,0.018,0.024,0.16,'#6f8f7d']);
}
group.add(new T.Mesh(keep(mkBoxes(leds)),keep(new T.MeshBasicMaterial({ vertexColors: true,toneMapped: false }))));
const scrList = [
['U',0.39,0.94,0.17,0.34,0.50,0.26,0,'U · dev'],
['Vit',0.39,0.94,0.17,0.34,0.50,0.26,0,'Vit · eye'],
['Bup',0.39,0.94,0.17,0.34,0.50,0.26,0,'Bup · 3D'],
['Lumi',0.39,0.94,0.17,0.34,0.50,0.26,1,'Lumi · doc'],
['Aria',0.39,0.94,0.17,0.34,0.50,0.26,0,'Aria · bld'],
['QA',0.39,0.94,0.17,0.34,0.50,0.26,1,'QA · test'],
['Bep',-0.64,0.93,0.16,-0.36,0.46,0.23,1,'Bep · plan'],
['Bep',0.64,0.93,0.16,0.36,0.46,0.23,0,'NEXT · hub'],
['AntiHome',-0.54,0.94,0.17,-0.34,0.43,0.24,0,'R4 · logs'],
['AntiHome',0.00,0.89,0.24,0.00,0.42,0.18,1,'R4 · core'],
['AntiHome',0.54,0.94,0.17,0.34,0.43,0.24,0,'R4 · api'],
['Mate20X',0.28,0.93,0.14,0.24,0.42,0.22,1,'M20X · 24h'],
['AntiWork',0.02,0.89,0.10,0.00,0.35,0.21,0,'AW · vpn'],
];
const [scrC,scrG] = mkCan(512,512);const scrTex = keep(mkTex(scrC));
const scrQ = scrList.map(([id,lx,ly,lz,lry,mw,mh],i) => {
const [dx,dz,dry] = M1_DESKS[id];const [wx,wz] = rot2(dx,dz,dry,lx,lz);const ry = dry + lry;
return { w: mw,h: mh,x: wx - Math.sin(ry) * 0.016,y: ly,z: wz - Math.cos(ry) * 0.016,ry: ry + Math.PI,col: i % 4,row: i >> 2 };
});
scrQ.push({ w: 0.76,h: 0.32,x: 2.20,y: 0.46,z: 4.02,ry: Math.PI,col: 1,row: 3 });
group.add(new T.Mesh(keep(mergeAtlasQuads(scrQ,4,4,0.015)),keep(new T.MeshBasicMaterial({ map: scrTex,toneMapped: false }))));
let remoteOff = false;
const drawScreens = (t) => {
scrList.forEach(([id,,,,,,,sa,tt],i) => {
const ac = sa ? '#6b8072' : '#7b848b';
const ox = (i % 4) * 128;const oy = (i >> 2) * 128;
const off = id === 'AntiWork' && remoteOff;
scrG.fillStyle = off ? '#14171c' : '#1c2128';scrG.fillRect(ox,oy,128,128);
if (off) { scrG.fillStyle = '#5a626b';scrG.font = '700 11px monospace';scrG.fillText('OFFLINE',ox + 36,oy + 68);return;}
scrG.fillStyle = ac;scrG.fillRect(ox,oy,128,18);
scrG.fillStyle = '#f2f0ea';scrG.font = '800 10px monospace';scrG.fillText(tt,ox + 6,oy + 12);
const sh = Math.floor(t * 1.9 + i) % 5;
for (let r = 0;r < 5;r++) {
scrG.fillStyle = (r + sh) % 3 === 0 ? ac : r % 2 ? '#d4d8dc' : '#666e76';
scrG.fillRect(ox + 8,oy + 28 + r * 18,28 + (((r + sh) * 29 + i * 17) % 68),8);
}
scrG.fillStyle = '#8fa698';scrG.fillRect(ox + 102,oy + 44,16,20 + Math.round(36 * (0.5 + 0.5 * Math.sin(t * 2 + i))));
});
scrG.fillStyle = '#1d2229';scrG.fillRect(128,384,128,128);
scrG.fillStyle = '#6f8c7a';scrG.fillRect(140,432 + Math.sin(t * 4) * 22,10,32);
scrG.fillStyle = '#d8d4ca';scrG.fillRect(234,432 - Math.sin(t * 4) * 22,10,32);
scrG.fillStyle = '#ebe8e0';scrG.beginPath();scrG.arc(192 + Math.cos(t * 4) * 34,448 + Math.sin(t * 6) * 26,7,0,6.29);scrG.fill();
scrTex.needsUpdate = true;
};
drawScreens(0);
const [wallC,wg] = mkCan(1024,512);const wallTex = keep(mkTex(wallC));
const wallMat = keep(new T.MeshBasicMaterial({ map: wallTex,toneMapped: false }));
const wbMesh = new T.Mesh(keep(mergeAtlasQuads([{ w: 2.02,h: 1.02,x: -0.95,y: 1.66,z: -4.308,col: 0,row: 0 }],2,1,0.006)),wallMat);
wbMesh.userData = { boardId: 'whiteboard' };
const nbMesh = new T.Mesh(keep(mergeAtlasQuads([{ w: 1.16,h: 0.88,x: 1.68,y: 1.64,z: -4.305,col: 1,row: 0 }],2,1,0.006)),wallMat);
nbMesh.userData = { boardId: 'noticeboard' };
const boardHover = new T.Mesh(keep(new T.BoxGeometry(1,1,0.03)),keep(new T.MeshBasicMaterial({ color: 0x0ea5e9,transparent: true,opacity: 0.16,depthWrite: false,toneMapped: false })));
boardHover.visible = false;
group.add(wbMesh,nbMesh,boardHover);
function setHoveredBoard(id) {
if (id === 'whiteboard') { boardHover.position.set(-0.95,1.66,-4.296);boardHover.scale.set(2.06,1.06,1);boardHover.visible = true;}
else if (id === 'noticeboard') { boardHover.position.set(1.68,1.64,-4.293);boardHover.scale.set(1.20,0.92,1);boardHover.visible = true;}
else boardHover.visible = false;
}
const brand = new T.Mesh(keep(new T.PlaneGeometry(2.14,0.31)),keep(new T.MeshBasicMaterial({ map: keep(makePill(560,86,'#2b2f35','#b5b1a8','#f2f0ea','✦  MUSE NEXT · STUDIO 3D  ✦',32)),toneMapped: false })));
brand.position.set(0.38,2.48,-4.31);group.add(brand);
function updateWhiteboard(data,evLabel,night) {
wg.fillStyle = night ? '#ece8df' : '#f4f2ec';wg.fillRect(0,0,512,512);
wg.fillStyle = '#2f343a';wg.fillRect(0,0,512,74);
wg.fillStyle = '#f2f0ea';wg.font = `800 26px ${FONT}`;wg.textAlign = 'left';wg.textBaseline = 'middle';
wg.fillText('KẾ HOẠCH CHỊ BẸP · 10 AGENT',20,38);
const notes = data?.tasks?.length ? data.tasks.slice(0,4).map((t,i) => {
const c = t.qaResult === 'fail' ? ['#f2e4e4','QA FAIL'] : t.stage === 'qa' ? ['#dde3de','Đang QA'] : t.stage === 'approval' ? ['#e7e3da','Chờ duyệt'] : t.stage === 'done' ? ['#dde3de','Xong ✓'] : ['#e2e5e8',t.kind];
return [t.ref,c[1],c[0],(i % 2 ? 0.025 : -0.025),24 + i * 122,107];
}) : [
['T-12','UI 3D','#ebe7dd',-0.03,24,108],['T-15','Nghiên cứu','#e2e5e8',0.02,146,106],
['T-10','QA ĐẠT ✓','#dde3de',-0.02,268,108],['T-11','Chờ duyệt','#e7e3da',0.03,388,106],
];
for (const [ref,txt,col,rot,nx,ny] of notes) {
wg.save();wg.translate(nx + 48,ny + 58);wg.rotate(rot);
wg.fillStyle = 'rgba(20,24,30,.10)';wg.fillRect(-44,-46,96,108);
wg.fillStyle = col;wg.fillRect(-48,-50,96,108);
wg.fillStyle = '#262a30';wg.font = `800 24px ${FONT}`;wg.fillText(ref,-36,-12);
wg.font = `700 15px ${FONT}`;wg.fillText(txt,-36,26);wg.restore();
}
wg.fillStyle = '#e5e8e6';wg.beginPath();wg.roundRect(22,266,468,76,16);wg.fill();
wg.fillStyle = '#23272d';wg.font = `800 22px ${FONT}`;wg.fillText(`▶ ${evLabel}`,38,305);
wg.fillStyle = '#525860';wg.font = `700 20px ${FONT}`;wg.fillText(`⏰ ${getVietnamRhythm()}`,26,392);
const st = data?.counts?.states || {};
wg.fillStyle = '#4e6657';wg.font = `800 20px ${FONT}`;
wg.fillText(`● Làm: ${st.working || 0}  ● QA: ${st.reviewing || 0}  ● Rảnh: ${st.idle || 0}`,26,452);
wg.fillStyle = '#2f4539';wg.beginPath();wg.roundRect(334,424,162,48,12);wg.fill();
wg.fillStyle = '#f4f7f5';wg.font = `800 16px ${FONT}`;wg.textAlign = 'center';wg.fillText('📊 Dashboard ↗',415,448);wg.textAlign = 'left';
wg.fillStyle = '#cbc6bc';wg.fillRect(512,0,512,512);
wg.fillStyle = '#2b2f35';wg.fillRect(528,18,480,70);
wg.fillStyle = '#ece9e2';wg.font = `800 28px ${FONT}`;wg.fillText('📌 BẢNG THÔNG BÁO',554,54);
const wn = st.waiting_operator ?? 0;const bn = st.blocked ?? 0;
wg.fillStyle = '#f2efe8';wg.beginPath();wg.roundRect(540,114,456,154,16);wg.fill();
wg.fillStyle = '#8c5050';wg.beginPath();wg.arc(602,190,38,0,6.29);wg.fill();
wg.fillStyle = '#f6f4ef';wg.font = `900 38px ${FONT}`;wg.textAlign = 'center';wg.fillText(String(wn + bn),602,192);
wg.textAlign = 'left';wg.fillStyle = '#383d44';wg.font = `800 24px ${FONT}`;wg.fillText(`Chờ duyệt: ${wn}`,660,168);
wg.fillStyle = '#5c6168';wg.fillText(`Cảnh báo kẹt: ${bn}`,660,212);
wg.fillStyle = '#e7ebe8';wg.beginPath();wg.roundRect(540,294,456,186,16);wg.fill();
const nMap = Object.fromEntries((data?.nodes || []).map((n) => [n.id,n]));
const pcOk = nMap.pc?.state !== 'down';const mOk = nMap.mate20x?.state !== 'down';
wg.font = `800 23px ${FONT}`;
wg.fillStyle = pcOk ? '#354a3e' : '#8c5050';wg.fillText(`● PC Nhà: ${pcOk ? 'ONLINE' : 'OFFLINE'}`,568,352);
wg.fillStyle = mOk ? '#354a3e' : '#8c5050';wg.fillText(`● Mate 20X: ${mOk ? '24/7 OK' : 'OFFLINE'}`,568,404);
wg.fillStyle = '#0369a1';wg.font = `800 18px ${FONT}`;wg.fillText('📊 Nhấn xem chi tiết · Telegram ↗',568,450);
wallTex.needsUpdate = true;
}
const zones = [
['PANTRY · CÀ PHÊ',0,-4.68,-2.08],['DÃY BÀN MAKER',1,-0.45,-3.50],
['PHÒNG QA',1,4.68,-1.72],['KỸ SƯ R4',1,2.85,0.44],
['PHÒNG MÁY 24/7',1,4.98,0.94],['ĐIỀU PHỐI · BẸP',1,-1.65,2.76],
['LÀM TỪ XA',0,-4.90,0.34],['BAN CÔNG (§3b)',0,-4.98,2.08],
['THỂ DỤC (§3b)',0,-2.42,4.18],['NGỦ TRƯA (§3b)',0,-0.05,4.18],
['SOFA · GAME',0,2.20,2.04],['BÓNG BÀN (§3b)',0,4.88,4.18],
];
const [zC,zg] = mkCan(1024,192);
zones.forEach(([txt,sa],i) => {
const col = sa ? '#6b8072' : '#747a80';
const ox = (i % 4) * 256;const oy = (i >> 2) * 64;
zg.fillStyle = 'rgba(246,244,239,.84)';zg.beginPath();zg.roundRect(ox + 8,oy + 8,240,48,22);zg.fill();
zg.strokeStyle = col;zg.lineWidth = 3;zg.stroke();
zg.fillStyle = col;zg.beginPath();zg.arc(ox + 32,oy + 32,8,0,6.29);zg.fill();
zg.fillStyle = '#25292e';zg.font = `800 20px ${FONT}`;zg.textAlign = 'left';zg.textBaseline = 'middle';
zg.fillText(txt,ox + 49,oy + 33);
});
group.add(new T.Mesh(keep(mergeAtlasQuads(zones.map(([,,x,z],i) => ({
w: 1.20,h: 0.29,x,y: 0.024,z,rx: -Math.PI * 0.5,col: i % 4,row: i >> 2,
})),4,3,0.012)),keep(new T.MeshBasicMaterial({ map: keep(mkTex(zC)),transparent: true,opacity: 0.76,depthWrite: false,toneMapped: false }))));
const swaying = [];
gltfLoader.load('./assets/models/props/potted_plant_02.glb',(gltf) => {
const ro = gltf.scene;ro.updateMatrixWorld(true);
const bx = new T.Box3().setFromObject(ro);const sz = new T.Vector3();const ct = new T.Vector3();
bx.getSize(sz);bx.getCenter(ct);const md = Math.max(sz.x,sz.y,sz.z,0.01);
const slots = [
[-5.58,0.04,1.25,0.4,1.32,0],[-3.78,0.04,-3.55,1.2,0.96,1.1],[3.00,0.04,-3.72,-0.5,1.05,2.2],
[5.65,0.04,-1.92,0.8,1.04,3],[3.68,0.04,1.52,-0.9,1.12,3.8],[0.82,0.04,3.75,0.2,1.06,4.7],[-4.22,0.04,3.62,-0.3,1.28,5.4],
];
const ms = [];ro.traverse((o) => { if (o.isMesh) ms.push(o);});
const dmy = new T.Object3D();const offM = new T.Matrix4().makeTranslation(-ct.x,-bx.min.y,-ct.z);
const parts = ms.map((s) => {
const pc = s.material.color ? s.material.color.clone().multiplyScalar(0.86).lerp(new T.Color(0x6f8476),0.32) : new T.Color(0x839689);
const m = new T.MeshLambertMaterial({ map: s.material.map,color: pc,alphaTest: s.material.alphaTest || (s.material.transparent ? 0.45 : 0),side: s.material.side,toneMapped: false });
const im = new T.InstancedMesh(s.geometry,keep(m),slots.length);im.frustumCulled = false;group.add(im);
return { im,lm: offM.clone().multiply(s.matrixWorld) };
});
const tmp = new T.Matrix4();
const apply = (t,amp) => {
slots.forEach(([x,y,z,ry,ts,ph],i) => {
dmy.position.set(x,y,z);dmy.rotation.set(Math.cos(t * 0.95 + ph) * 0.016 * amp,ry,Math.sin(t * 1.25 + ph) * 0.024 * amp);
dmy.scale.setScalar((ts * 0.90) / md);dmy.updateMatrix();
for (const { im,lm } of parts) { tmp.copy(dmy.matrix).multiply(lm);im.setMatrixAt(i,tmp);}
});
for (const { im } of parts) im.instanceMatrix.needsUpdate = true;
};
apply(0,0);swaying.push(apply);
},undefined,() => {});
const dot = keep(makeSoftDotTex('rgba(250,247,240,.92)','rgba(250,247,240,0)'));
const dustN = isMobile ? 16 : 26;const dPos = new Float32Array(dustN * 3);const dSeed = [];
for (let i = 0;i < dustN;i++) { const s = [-5.6 + Math.random() * 5.2,0.4 + Math.random() * 2.2,-2 + Math.random() * 3.6,Math.random() * 6.28,0.32 + Math.random() * 0.4];dPos.set(s.slice(0,3),i * 3);dSeed.push(s);}
const dGeo = keep(new T.BufferGeometry());dGeo.setAttribute('position',new T.BufferAttribute(dPos,3));
const dMat = keep(new T.PointsMaterial({ map: dot,color: 0xf5f1e8,size: 0.10,transparent: true,opacity: 0.36,blending: T.AdditiveBlending,depthWrite: false,toneMapped: false }));
const dustPts = new T.Points(dGeo,dMat);group.add(dustPts);
const mugs = [[-2.07,0.86,1.98],[-2.40,0.85,-2.61],[-0.50,0.85,-2.61],[-1.90,0.85,-0.51],[-5.05,1.18,-3.92]];
const stPos = new Float32Array(mugs.length * 9);const stGeo = keep(new T.BufferGeometry());
stGeo.setAttribute('position',new T.BufferAttribute(stPos,3));
group.add(new T.Points(stGeo,keep(new T.PointsMaterial({ map: dot,color: 0xf4f2ec,size: 0.12,transparent: true,opacity: 0.28,depthWrite: false }))));
const confN = 28;const cPos = new Float32Array(confN * 3);const cCol = new Float32Array(confN * 3);const cVel = [];
const pal = [0x6b8072,0xd8d3c8,0x8ea396,0xc2b8a3,0x52645a,0xeae6dc];const tc = new T.Color();
for (let i = 0;i < confN;i++) {
tc.set(pal[i % pal.length]);cCol.set([tc.r,tc.g,tc.b],i * 3);
const a = (i / confN) * 6.283;cVel.push([Math.cos(a) * (0.45 + (i % 4) * 0.22),1.15 + (i % 5) * 0.28,Math.sin(a) * (0.45 + (i % 3) * 0.25),(i * 0.11) % 1]);
}
const cGeo = keep(new T.BufferGeometry());
cGeo.setAttribute('position',new T.BufferAttribute(cPos,3));cGeo.setAttribute('color',new T.BufferAttribute(cCol,3));
const confPts = new T.Points(cGeo,keep(new T.PointsMaterial({ size: 0.11,vertexColors: true,transparent: true,opacity: 0.94,depthWrite: false,toneMapped: false })));
confPts.visible = false;group.add(confPts);
const ppBall = new T.Mesh(keep(new T.SphereGeometry(0.036,8,6)),keep(new T.MeshBasicMaterial({ color: 0xf2f0ea,toneMapped: false })));
group.add(ppBall);
const dossier = new T.Mesh(keep(new T.BoxGeometry(0.24,0.032,0.18)),keep(new T.MeshBasicMaterial({ color: 0xe6e0d4,toneMapped: false })));
group.add(dossier);
const cat = new T.Group();cat.position.set(-4.88,0.085,0.92);
const catMat = keep(new T.MeshLambertMaterial({ vertexColors: true,toneMapped: false }));
const catBody = new T.Mesh(keep(mkBoxes([[0,0.11,0,0.25,0.19,0.34,'#c4b5a2'],[0,0.08,0.12,0.16,0.12,0.12,'#ece7df'],[-0.07,0.04,0.19,0.06,0.06,0.09,'#ece7df'],[0.07,0.04,0.19,0.06,0.06,0.09,'#ece7df'],[0,0.15,-0.22,0.046,0.046,0.24,'#9e8d7a']])),catMat);
const catHead = new T.Mesh(keep(mkBoxes([[0,0,0,0.22,0.17,0.19,'#cbbca9'],[0,-0.03,0.085,0.11,0.06,0.04,'#ece7df'],[-0.07,0.105,-0.01,0.055,0.075,0.045,'#9e8d7a',0.15],[0.07,0.105,-0.01,0.055,0.075,0.045,'#9e8d7a',-0.15],[-0.048,0.015,0.096,0.026,0.026,0.01,'#24282e'],[0.048,0.015,0.096,0.026,0.026,0.01,'#24282e'],[0,-0.015,0.102,0.026,0.018,0.01,'#b5838d']])),catMat);
catHead.position.set(0,0.24,0.14);cat.add(catBody,catHead);group.add(cat);
const mkSp = (tex,sx,sy,x,y,z,ro = 14) => {
const sp = new T.Sprite(keep(new T.SpriteMaterial({ map: keep(tex),transparent: true,depthTest: false,toneMapped: false })));
sp.scale.set(sx,sy,1);sp.position.set(x,y,z);sp.renderOrder = ro;group.add(sp);return sp;
};
const chatSp = mkSp(makePill(256,92,'rgba(248,246,242,.95)','#6b8072','#23272d','☕ Tán dóc · •••',24,true),1.12,0.40,-4.70,2.02,-3.10);
const hfSp = mkSp(makePill(336,88,'rgba(49,68,57,.95)','#86a391','#f2f4f2','★ QA ĐẠT · Đập tay!',26),1.38,0.36,-0.14,2.22,0.76,15);
const zzzSp = mkSp(makePill(208,72,'rgba(48,54,64,.92)','#9aa3b0','#f1f3f5','💤 Zzz · quota',21),0.88,0.30,-0.35,1.18,3.64);
hfSp.visible = zzzSp.visible = false;
let lastScr = -1;let lastSky = -1;let lastSkyN = -1;
function update(t,nb,evMode,amp,fl = {}) {
uNight.value = nb;remoteOff = Boolean(fl.remoteOffline);
const dv = Math.max(0,1 - nb * 1.35);
sunAll.visible = dv > 0.02;sunMat.opacity = 0.44 * dv;
dustPts.visible = dv > 0.05;dMat.opacity = 0.36 * dv;
if (dustPts.visible && amp > 0) {
for (let i = 0;i < dustN;i++) {
const [sx,sy,sz,ph,sp] = dSeed[i];
dPos[i * 3] = sx + Math.sin(t * sp + ph) * 0.18;dPos[i * 3 + 1] = sy + Math.cos(t * sp * 0.8 + ph) * 0.12;dPos[i * 3 + 2] = sz + Math.sin(t * sp * 0.6 + ph * 1.7) * 0.14;
}
dGeo.attributes.position.needsUpdate = true;
}
let si = 0;
for (const [mx,my,mz] of mugs) for (let k = 0;k < 3;k++) {
const u = (t * 0.36 + k / 3 + si * 0.07) % 1;
stPos[si * 3] = mx + Math.sin(u * 5 + t + k) * 0.03 * amp;stPos[si * 3 + 1] = my + u * 0.27;stPos[si * 3 + 2] = mz + Math.cos(u * 4 + k) * 0.02 * amp;si++;
}
stGeo.attributes.position.needsUpdate = true;
if (amp > 0) for (const fn of swaying) fn(t,amp);
const cc = (t * 0.055) % 1;
if (cc < 0.65 || amp === 0) { cat.position.set(-4.88,0.085,0.92);cat.rotation.y = 0.72;}
else { const p = (cc - 0.65) / 0.35;const w = Math.sin(p * Math.PI);cat.position.set(-4.88 + w * 1.35,0.02 + Math.abs(Math.sin(t * 7)) * 0.02,0.92 - w * 0.28);cat.rotation.y = p < 0.5 ? 1.38 : -1.76;}
catBody.scale.y = 1 + Math.sin(t * 2.5) * 0.04 * amp;catHead.rotation.y = Math.sin(t * 0.9) * 0.24 * amp;
ppBall.visible = Boolean(fl.pingPongActive);
if (ppBall.visible) {
const ph = (t * 2.1) % 2;const dir = ph < 1 ? ph : 2 - ph;
ppBall.position.set(4.88 + Math.sin(t * 4.2) * 0.16,0.79 + Math.abs(Math.sin(dir * Math.PI * 2)) * 0.26,2.30 + dir * 1.36);
}
const df = (t * 0.24) % 1;
dossier.visible = fl.dossierActive !== false && evMode !== 'qafail' && evMode !== 'standup' && evMode !== 'trio' && df < 0.55;
if (dossier.visible) {
const u = df / 0.55;const [fx,fz] = fl.dossierFrom || [0.55,-0.55];const [tx,tz] = fl.dossierTo || [4.82,-2.72];
dossier.position.set(fx + (tx - fx) * u,1.05 + Math.sin(u * Math.PI) * 1.15,fz + (tz - fz) * u);dossier.rotation.set(0.2 * Math.sin(u * 8),u * 6.283,0.15);
}
const isFail = evMode === 'qafail';const isPass = evMode === 'highfive';
qaBeaconMat.color.set(isFail ? (Math.sin(t * 7) > -0.1 ? 0xc25560 : 0x6b2832) : isPass ? 0x6fa889 : 0x5f8f76);
qaBeacon.scale.setScalar(isFail ? 1 + 0.18 * Math.abs(Math.sin(t * 7)) : isPass ? 1.18 : 1);
chatSp.visible = Boolean(fl.pantryChatActive);if (chatSp.visible) chatSp.position.y = 2.02 + Math.sin(t * 2.4) * 0.04 * amp;
zzzSp.visible = Boolean(fl.napActive);if (zzzSp.visible) zzzSp.position.y = 1.16 + Math.sin(t * 1.7) * 0.04 * amp;
hfSp.visible = confPts.visible = isPass;
if (isPass) {
hfSp.position.y = 2.22 + Math.sin(t * 4.2) * 0.035 * amp;
for (let i = 0;i < confN;i++) {
const [vx,vy,vz,off] = cVel[i];const u = (t * 0.72 + off) % 1;
cPos[i * 3] = -0.14 + vx * u;cPos[i * 3 + 1] = 1.50 + vy * u - 1.55 * u * u;cPos[i * 3 + 2] = 0.76 + vz * u;
}
cGeo.attributes.position.needsUpdate = true;
}
if (t - lastScr > 0.3) { lastScr = t;drawScreens(t);}
const sn = nb > 0.5 ? 1 : 0;
if (sn !== lastSkyN || t - lastSky > 0.65) { lastSkyN = sn;lastSky = t;sky.draw(nb,t);}
}
return { group,boardMeshes: [wbMesh,nbMesh],setHoveredBoard,isLoaded: () => roomLoaded,updateWhiteboard,update,dispose() { for (const d of disp) d?.dispose?.();group.clear();} };
}
