'use strict';

// Shared by the camera and hit targets. The tray measures 8 by 7 units.
window.yachtPlaces = (values,held,final) => {
  const order=values.map((_,i)=>i).sort((a,b)=>values[a]-values[b]||a-b);
  const rack=order.filter(i=>final||held[i]), loose=order.filter(i=>!rack.includes(i));
  return values.map((_,i)=>rack.includes(i)
    ? {x:(rack.indexOf(i)-2)*1.38,z:-2.42,rack:true}
    : {x:(loose.indexOf(i)-(loose.length-1)/2)*1.37,z:.76,rack:false});
};

// All meshes are built locally. One renderer is shared between the two tables.
window.createDiceModel = function (container) {
  const T = window.THREE, pi = Math.PI, tau = 2*pi;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const gl = canvas.getContext('webgl2',{alpha:true,antialias:true});
  if (!T || !gl) return null;
  const renderer = new T.WebGLRenderer({canvas, context:gl, alpha:true, antialias:true});
  container.append(canvas);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-4,4,3,-3,.1,60);
  scene.add(new T.HemisphereLight(0xfff4df,0xb17a68,1.55));
  function light(color,intensity,x,y,z) {
    const lamp = new T.DirectionalLight(color,intensity);
    lamp.position.set(x,y,z);
    scene.add(lamp);
  }
  light(0xffefde,1.86,-4,7,5);
  light(0xffc579,2.2,3,3,-4);
  light(0xc8eaff,.48,5,2,4);
  function texture(w,h,fn) {
    const el=document.createElement('canvas');
    el.width=w; el.height=h;
    fn(el.getContext('2d'),w,h);
    const map = new T.CanvasTexture(el);
    map.colorSpace=T.SRGBColorSpace;
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    return map;
  }
  const phong = (color,specular,shininess,map=null) => new T.MeshPhongMaterial({color,specular,shininess,map});
  const gold = phong(0xd58931,0xfff1b0,29);
  const gleam = phong(0xffcf65,0xfff7b0,44);
  const dark = phong(0x301119,0x976349,40);
  const felt = phong(0x075449,0x093d32,12);
  const ruby = phong(0x891729,0xffafa0,60);
  const cup = new T.Group(), tray=new T.Group();
  scene.add(cup,tray);
  function mesh(parent,geom,material,y=0) {
    const m=new T.Mesh(geom,material);
    m.position.y=y; parent.add(m);
    return m;
  }
  function lathe(parent,profile,material) {
    const shape = profile.map(([x,y])=>new T.Vector2(x,y));
    return mesh(parent,new T.LatheGeometry(shape,96),material);
  }
  function band(parent,r,y,t,material=gold) {
    const m=mesh(parent,new T.TorusGeometry(r,t,10,96),material,y);
    m.rotation.x=pi/2;
  }
  function disk(parent,r,y,h,material) {
    return mesh(parent,new T.CylinderGeometry(r,r,h,96),material,y);
  }
  const shade=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,'#000');g.addColorStop(.55,'#000c');g.addColorStop(1,'#0000');
    c.fillStyle=g;c.fillRect(0,0,128,128);
  });
  function shadow(r,y) {
    const obj=mesh(scene,new T.PlaneGeometry(2*r,2*r),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),y);
    obj.rotation.x=-pi/2;
    return obj;
  }
  const trayShade=shadow(3.82,-.39);
  const cupShade=shadow(2.3,.015);
  lathe(tray,[[0,-.34],[2.75,-.34],[2.97,-.24],[3,-.15],[2.96,.02],[2.8,.13],[2.66,.13],[2.56,-.01],[0,-.01]],dark);
  disk(tray,2.63,-.045,.09,felt);
  for (const [r,y,w,mat] of [[2.96,-.19,.032,gold],[2.99,-.09,.016,gleam],[2.86,.098,.05,gold],[2.65,.11,.028,gleam],[2.35,.005,.012,gold],[2.27,.005,.006,gold]]) band(tray,r,y,w,mat);
  const lacquer=texture(2048,512,(c,w,h)=>{
    const bg=c.createLinearGradient(0,0,w,0);
    for (const [i,color] of ['#300710','#8c1020','#480817','#a62324','#48061a','#bc3931','#650613','#9c211d','#300710'].entries()) bg.addColorStop(i/8,color);
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    c.lineWidth=1.6;c.strokeStyle='#fd98652a';
    const spacing=w/54;
    for (let i=-h;i<w;i+=spacing) {
      c.beginPath();c.moveTo(i,0);c.lineTo(i+h,h);c.moveTo(i+h,0);c.lineTo(i,h);c.stroke();
    }
    c.strokeStyle='#ffc064';
    for(const y of [17,27,h-17,h-27]){c.lineWidth=3;c.beginPath();c.moveTo(0,y);c.lineTo(w,y);c.stroke()}
    // Draw both halves of the emblem that straddles the texture seam.
    for(let j=0;j<=4;j++){
      c.save();c.translate(j*w/4,h/2);
      c.strokeStyle='#ebb059';c.lineWidth=4;
      for(let s of [-1,1]){
        c.save();c.scale(s,1);
        for(let n=-4;n<=4;n++){
          c.beginPath();c.moveTo(258, n*10);c.lineTo(184+Math.abs(n)*12,n*43);c.stroke();
        }
        c.restore();
      }
      c.fillStyle='#45101a';
      for(const r of [173,160,143]) {
        c.beginPath();c.arc(0,0,r,0,tau);c.fill();c.stroke();
      }
      c.fillStyle='#ffe18b';c.font='bold 215px STKaiti,KaiTi,serif';
      c.textAlign='center';c.textBaseline='middle';c.fillText('夜',0,9);
      c.restore();
    }
    const shine=c.createLinearGradient(0,0,w,0);
    for (const x of [.06,.27,.48,.74,.91]) {
      shine.addColorStop(x-.038,'#ffebc300');shine.addColorStop(x,'#ffebc33c');shine.addColorStop(x+.03,'#ffebc300');
    }
    c.fillStyle=shine;c.fillRect(0,0,w,h);
  });
  lacquer.wrapS=T.RepeatWrapping;
  // A hollow tapered body, with a rolled lip and concentric brass trim.
  lathe(cup,[[1.78,.03],[1.86,.09],[1.83,.3],[1.33,2.82],[1.32,2.97],[1.22,3.06],[0,3.06]],dark);
  lathe(cup,[[1.85,.3],[1.35,2.81]],phong(0xffffff,0xaa6455,53,lacquer)).rotation.y=pi;
  for(const [r,y,w,mat] of [[1.83,.085,.071,gold],[1.835,.18,.023,gleam],[1.84,.286,.06,gold],[1.821,.393,.017,gleam],
    [1.375,2.71,.022,gleam],[1.345,2.82,.061,gold],[1.313,2.94,.03,gleam],[1.211,3.05,.06,gold],[.96,3.09,.02,gleam],[.56,3.09,.04,gold]]) band(cup,r,y,w,mat);
  disk(cup,1.185,3.055,.05,ruby);
  lathe(cup,[[.51,3.08],[.41,3.14],[.29,3.19],[.28,3.27],[.36,3.33],[.34,3.4],[.22,3.46],[0,3.48]],gold);
  band(cup,.34,3.345,.026,gleam);
  mesh(cup,new T.SphereGeometry(.22,32,16),ruby,3.43).scale.y=.55;
  const layouts = [[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]];
  const materials = layouts.map((pips,n)=>phong(0xffffff,0x888070,32,texture(256,256,c=>{
    c.fillStyle='#fff5dc'; c.fillRect(0,0,256,256);
    for(const p of pips){
      const x=56+72*(p%3),y=56+72*Math.floor(p/3),r=n===0?42:23;
      const g=c.createLinearGradient(x,y-r,x,y+r);
      const red=n===0||n===3;
      g.addColorStop(0,red?'#590006':'#060408');g.addColorStop(1,red?'#ee181a':'#272531');
      c.fillStyle=g; c.beginPath(); c.arc(x,y,r,0,tau);c.fill();
    }
  })));
  // Project a segmented cube onto a rounded box, keeping the six independent UV faces.
  const geom=new T.BoxGeometry(1,1,1,12,12,12);
  const pos=geom.attributes.position,norm=geom.attributes.normal;
  for(let i=0;i<pos.count;i++) {
    const p=new T.Vector3().fromBufferAttribute(pos,i);
    const core=p.clone().clampScalar(-.38,.38);
    const normal=p.sub(core).normalize();
    const vertex=core.addScaledVector(normal,.12);
    pos.setXYZ(i,vertex.x,vertex.y,vertex.z);
    norm.setXYZ(i,normal.x,normal.y,normal.z);
  }
  const dice=Array.from({length:5},()=>({
    body:mesh(scene,geom,[2,5,1,6,3,4].map(n=>materials[n-1])),shade:shadow(.90,.009)
  }));
  const turns=[[0,0,0],[0,0,pi/2],[-pi/2,0,0],[pi/2,0,0],[0,0,-pi/2],[pi,0,0]];
  const rot=(v,yaw)=>new T.Quaternion().setFromEuler(new T.Euler(0,yaw,0)).multiply(
    new T.Quaternion().setFromEuler(new T.Euler(...turns[v-1])));
  // Open leather beaker. Its pivot is at the rim so the mouth stays over the felt.
  const beaker=new T.Group();
  scene.add(beaker);
  const leather=phong(0x24191b,0x674d40,14);
  const lining=phong(0x8d1715,0x552019,8);
  lathe(beaker,[[0,-2.15],[1.35,-2.15],[1.46,-2.06],[1.69,0],[1.53,0]],leather);
  lathe(beaker,[[1.53,0],[1.46,-.8],[0,-.8]],lining);
  band(beaker,1.61,0,.085,leather);
  for(const y of [-.15,-.22,-1.95])band(beaker,1.69+y*.11,y,.021,gold);
  const beakerShade=shadow(2.25,.005);
  const packed=[[-.52,-.55],[.52,-.55],[-.52,.55],[.52,.55],[0,0]];
  const scatter=[[-2.38,-.58],[-1.92,1.92],[-.49,.66],[.93,-.5],[1.98,1.81]];
  let landings=[];
  let lastW,lastH;
  function paint({values,excluded=-1,held=[],motion='',t=1,open=false,rolls,places,previous,previousValues}) {
    const yacht=values.length===5;
    const w=container.clientWidth,h=container.clientHeight;
    if (!w || !h) return;
    if(w!==lastW||h!==lastH){
      renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1,1350/w));
      renderer.setSize(w,h,false); lastW=w;lastH=h;
    }
    const ease=x=>x*x*(3-2*x);
    const clamp=x=>Math.max(0,Math.min(1,x));
    const lift=motion==='lift' ? ease(clamp((t-.16)/.84)) : open ? 1 : motion==='down' ? 1-ease(t) : 0;
    const shake=motion==='shake' ? Math.sin(pi*t)**.6 : 0;
    const zoom=ease(clamp((lift-.22)/.78));
    const span=yacht ? 8 : Math.max(6.6-zoom*.2,(6.15-zoom*1.23)*w/h);
    camera.left=-span/2;camera.right=span/2;camera.top=span*h/w/2;camera.bottom=-camera.top;
    const a=yacht?1.49:.55+.48*zoom, focus=yacht?.5:.97-.85*zoom;
    camera.position.set(0,focus+16*Math.sin(a),16*Math.cos(a));
    camera.lookAt(0,focus,0);camera.updateProjectionMatrix();
    tray.visible=trayShade.visible=!yacht;
    cup.visible=cupShade.visible=!yacht && lift<1;
    const swing=tau*(4.8*t-.98*t*t);
    cup.position.set(.58*Math.sin(swing)*shake-2.3*lift*lift, .04+shake*(.28+.16*Math.abs(Math.sin(swing)))+lift*6, .18*shake*Math.cos(swing));
    cup.rotation.set(.09*shake*Math.cos(swing),.16*shake*Math.sin(swing)+.34*lift,.18*shake*Math.sin(swing)+lift*.33);
    cupShade.position.x=cup.position.x;cupShade.material.opacity=.9-.89*lift-.18*shake;
    const classic=values.length===4
      ?[[-.59,-.75,.09],[.59,-.75,-.08],[-.59,.75,-.1],[.59,.75,.12]]
      :[[-.64,.38,.13],[0,-.71,-.16],[.64,.38,-.12]];
    const rolling=yacht&&motion==='roll';
    const pouring=yacht&&(!rolls||rolling);
    const phase=(start,end)=>ease(clamp((t-start)/(end-start)));
    const gather=rolling&&rolls>1?phase(0,.16):1;
    const tip=rolling?phase(.15,.34):0;
    const retreat=rolling?phase(.47,.69):0;
    const mouth=1.52+.33*tip+4.2*retreat;
    beaker.visible=beakerShade.visible=pouring&&retreat<1;
    beaker.position.set(mouth,2.2-.36*tip,.73);
    beaker.rotation.z=tip*1.81;
    beakerShade.position.set(mouth+tip*.64-.3,.01,1);
    beakerShade.material.opacity=.72;
    if(rolling&&t===0){
      landings=scatter.map(([x,z])=>[x+(Math.random()-.5)*.46,z+(Math.random()-.5)*.48,Math.random()*1.4-.7]);
    }
    const mix=(x,y,u)=>x+(y-x)*u;
    const free=yacht?held.map((v,i)=>v?-1:i).filter(i=>i>=0):[];
    dice.forEach(({body,shade},i)=>{
      body.visible=shade.visible=yacht || (i<values.length && lift>.02);
      if(!body.visible)return;
      let [x,z,yaw]=yacht?[places[i].x,places[i].z,0]:classic[i];
      let size=yacht?(places[i].rack?.96:1.09):.94;
      if(i===excluded) size-=.28*zoom;
      let y=size/2,spin=0,face=values[i];
      if(yacht&&motion==='hold'){
        const u=ease(t);
        x=mix(previous[i].x,x,u);z=mix(previous[i].z,z,u);
        y+=.6*Math.sin(pi*t);
      }
      if(rolling&&held[i]){
        x=mix(previous[i].x,x,phase(.84,1));
      }
      if(pouring&&!held[i]){
        const k=free.indexOf(i),count=free.length;
        const [px,pz]=count===1?[0,0]:packed[k];
        const startX=1.52+px,startZ=.73+pz;
        const startY=k===4?2.7:1.89;
        const release=.28+k*.031;
        if(!rolling||t<release){
          const u=rolling?phase(.15,release):0;
          x=mix(previous?.[i].x??startX,mix(startX,2.25,u),gather);
          z=mix(previous?.[i].z??startZ,mix(startZ,.73+pz*1.72,u),gather);
          y=mix(.55,mix(startY,1.57,u),gather)+Math.sin(gather*pi)*1.9;
          size=mix(1.09,.86,gather);
          face=rolling?previousValues[i]:values[i];
          spin=tip*.24;
          yaw=(i-2)*.11;
        }else{
          const [ex,ez,angle]=landings[count===1?2:k];
          const p=clamp((t-release)/(.77-release)),u=1-(1-p)**2;
          const align=phase(.84,1);
          // Leftward throw, rebound off the near rail, then decreasing hops.
          const kick=Math.sin(pi*p)*(ex>0?1.15:1.55);
          const travel=mix(2.25,ex,u)-kick;
          x=mix(-2.91+Math.abs(travel+2.91),x,align);
          z=mix(mix(.73+pz*1.72,ez,u)+Math.sin(pi*p)*.37*(k%2?-1:1),z,align);
          const hop=p<.31?1-(p/.31)**2:Math.abs(Math.sin((p-.31)/.69*3*pi))*(1-p)**2*1.65;
          y=mix(.45+hop*1.12,size/2,align)+.48*Math.sin(pi*align);
          size=mix(.89,size,align);
          spin=-(1-u)*(1.25+k*.22);
          yaw=angle*(1-align);
        }
      }
      body.scale.setScalar(size);
      body.quaternion.copy(rot(face,yaw));
      body.rotateZ(spin*tau);
      body.rotateX(spin*pi*(i%2?-1:1));
      body.position.set(x,y,z);
      shade.position.x=x-.12*y;shade.position.z=z+.12*y;
      shade.material.opacity=Math.max(.1,.97-.34*y);
    });
    renderer.render(scene,camera);
  }
  return {paint};
};
