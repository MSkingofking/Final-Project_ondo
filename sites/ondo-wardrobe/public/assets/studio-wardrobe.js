const PROFILE_COUNT = 48;
const skinColor = '#d5ac98';

function material(color, roughness = .84, metalness = 0) {
  return new THREE.MeshStandardMaterial({color, roughness, metalness, envMapIntensity:metalness > 0 ? .93 : .74});
}

function mesh(group, geometry, surface, position = [0, 0, 0]) {
  const part = new THREE.Mesh(geometry, surface);
  part.position.set(...position);
  group.add(part);
  return part;
}

function shape(group, name, type) {
  const part = new THREE.Group();
  part.name = name;
  part.userData.design = type;
  group.add(part);
  return part;
}

// Sections are height, center X/Z and transverse radii. Each garment has
// its own cut and UVs, so its fabric texture follows the garment as it rotates.
function loft(group, sections, surface, opening = 0) {
  const positions = [], uv = [], indices = [];
  if (surface.bumpMap) {
    const original=sections;
    sections=[];
    for(let i=0;i<original.length-1;i++){
      const a=original[i],b=original[i+1];
      const slices=Math.ceil(Math.max(1,(a[0]-b[0])/.055));
      for(let j=0;j<slices;j++)sections.push(a.map((value,col)=>value+(b[col]-value)*j/slices));
    }
    sections.push(original.at(-1));
  }
  const top = sections[0][0], span = top - sections.at(-1)[0] || 1;
  sections.forEach(([y,x,z,rx,rz], index) => {
    for (let i=0; i<=PROFILE_COUNT; i++) {
      const u = i / PROFILE_COUNT, angle = opening + u * (Math.PI * 2 - opening * 2);
      const fall=(top-y)/span, edge=Math.sin(fall*Math.PI);
      const fold=surface.bumpMap
        ? .0043*edge*(Math.sin(angle*6+y*9)+.43*Math.sin(angle*13-y*18)) : 0;
      positions.push(x + Math.sin(angle)*(rx+fold), y, z + Math.cos(angle)*(rz+fold));
      uv.push(u, 1 - (top-y)/span);
      if (index < sections.length-1 && i<PROFILE_COUNT) {
        const a=index*(PROFILE_COUNT+1)+i, b=a+PROFILE_COUNT+1;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (!opening) {
    const normals=geometry.getAttribute('normal');
    for (let row=0; row<sections.length; row++) {
      const a=row*(PROFILE_COUNT+1), b=a+PROFILE_COUNT;
      const normal=new THREE.Vector3().fromBufferAttribute(normals,a)
        .add(new THREE.Vector3().fromBufferAttribute(normals,b)).normalize();
      normals.setXYZ(a,normal.x,normal.y,normal.z);
      normals.setXYZ(b,normal.x,normal.y,normal.z);
    }
  }
  return mesh(group,geometry,surface);
}

function oval(group, surface, position, size) {
  const part=mesh(group,new THREE.SphereGeometry(1,28,18),surface,position);
  part.scale.set(...size);
  return part;
}

function cord(group, surface, points, radius=.009) {
  const path=new THREE.CatmullRomCurve3(points.map(point=>new THREE.Vector3(...point)));
  return mesh(group,new THREE.TubeGeometry(path,28,radius,8,false),surface);
}

function caseMesh(group,surface,[x,y,z],[w,h,d],corner) {
  const l=-w/2, r=w/2, b=-h/2, t=h/2;
  const path=new THREE.Shape();
  path.moveTo(l+corner,b);
  path.lineTo(r-corner,b);path.quadraticCurveTo(r,b,r,b+corner);
  path.lineTo(r,t-corner);path.quadraticCurveTo(r,t,r-corner,t);
  path.lineTo(l+corner,t);path.quadraticCurveTo(l,t,l,t-corner);
  path.lineTo(l,b+corner);path.quadraticCurveTo(l,b,l+corner,b);
  const geometry=new THREE.ExtrudeGeometry(path,{depth:d,bevelEnabled:true,bevelSize:.008,bevelThickness:.008,bevelSegments:2,curveSegments:8});
  return mesh(group,geometry,surface,[x,y,z-d/2]);
}

const fabricCache = new Map();
function fabricTexture(key) {
  if (fabricCache.has(key)) return fabricCache.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  const data=ctx.createImageData(256,256);
  for (let y=0; y<256; y++) for (let x=0; x<256; x++) {
    const grain=((Math.imul(x+1,73856093)^Math.imul(y+1,19349663))>>>0)%31-15;
    const weave=key==='knit' ? Math.sin(x*.52+Math.sin(y*.38))*Math.cos(y*.43)*29
      : key==='denim' ? Math.sin((x+y*1.7)*1.35)*29
      : key==='corduroy' ? Math.cos(x*.77)*38
      : key==='leather' ? Math.sin(x*.24+y*.29)*Math.cos(y*.41)*14
      : Math.sin(x*1.37)*Math.sin(y*1.63)*17;
    const index=(y*256+x)*4;
    data.data[index]=data.data[index+1]=data.data[index+2]=128+grain+weave;
    data.data[index+3]=255;
  }
  ctx.putImageData(data,0,0);
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.repeat.set(3,2);
  fabricCache.set(key,texture);
  return texture;
}

function patternTexture(color, pattern) {
  const key=color+'/'+pattern;
  if (fabricCache.has(key)) return fabricCache.get(key);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=color;
  ctx.fillRect(0,0,256,256);
  if (pattern==='plaid') {
    ctx.fillStyle='rgba(25,17,13,.45)';
    for (let i=4;i<256;i+=24) {ctx.fillRect(i,0,4,256);ctx.fillRect(0,i,256,4);}
    ctx.fillStyle='rgba(226,206,182,.30)';
    for (let i=10;i<256;i+=24) {ctx.fillRect(i,0,1,256);ctx.fillRect(0,i,256,1);}
  } else {
    const rugby=pattern==='rugby';
    ctx.fillStyle=rugby?'#27364c':'#eee8d7';
    for(let i=12;i<256;i+=rugby?54:29)ctx.fillRect(0,i,256,rugby?15:4);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  fabricCache.set(key,texture);
  return texture;
}

function fabric(item, fallback='#ded9ce') {
  const name=item?.name || '', color=item?.color || fallback;
  const kind=/corduroy|코듀로이/i.test(name)?'corduroy'
    : /denim|jeans|데님/i.test(name)?'denim'
    : /knit|sweater|pullover|비니|니트/i.test(name)?'knit'
    : /leather|가죽|loafer|로퍼/i.test(name)?'leather':'woven';
  const pattern=/rugby knit/i.test(name)?'rugby':/striped|스트라이프/i.test(name)?'stripes':/plaid|check|체크/i.test(name)?'plaid':null;
  const surface=material(pattern?'#ffffff':color,kind==='leather'?.49:.86);
  surface.bumpMap=fabricTexture(kind);
  surface.bumpScale=kind==='corduroy'?.034:kind==='knit'?.029:.014;
  surface.side=THREE.DoubleSide;
  if(pattern)surface.map=patternTexture(color,pattern);
  return surface;
}

const designRules = {
  outer:[['trench',/trench|테일러드 코트/],['parka',/parka/],['puffer',/puffer|패딩/],['vest',/vest|베스트/],['shell',/anorak|shell|windbreaker|셸|바람막이/],['coat',/coat|코트/],['jacket',/.*/]],
  top:[['hoodie',/hoodie|후드/],['tee',/\btee\b|티셔츠|박시 티/],['polo',/polo/],['cardigan',/cardigan/],['shirt',/oxford|rugby shirt/],['high neck',/turtleneck|모크넥/],['sweater',/.*/]],
  bottom:[['shorts',/shorts|쇼츠/],['wide',/wide|baggy|parachute|와이드|카펜터/],['cargo',/cargo|카고/],['tapered',/tapered|jogger/],['straight',/.*/]],
  shoes:[['boot',/boot|부츠/],['clog',/clog/],['dress shoe',/loafer|derby|로퍼/],['trainer',/.*/]],
  hat:[['earflap',/earflap|trapper/],['bucket',/bucket/],['beanie',/beanie|비니/],['cap',/.*/]],
  bag:[['backpack',/backpack|daypack/],['tote',/tote/],['duffel',/duffel/],['briefcase',/briefcase|satchel/],['waist pack',/waist/],['bucket',/bucket/],['shoulder',/shoulder|crescent/],['crossbody',/.*/]],
  watch:[['digital',/digital/],['rectangular',/rectangular/],['chronograph',/chronograph/],['round',/.*/]],
  jewelry:[['earrings',/earring/],['bracelet',/bracelet|cuff/],['signet',/signet/],['ring',/\bring\b/],['pendant',/pendant/],['chain',/.*/]],
  glasses:[['cat eye',/cat.eye/],['octagonal',/octagonal/],['round',/round/],['aviator',/aviator|pilot/],['sport',/sport|wrap/],['rectangular',/.*/]],
};

function design(category,item) {
  const name=item?.name || '';
  return designRules[category].find(([,rule])=>rule.test(name.toLowerCase()))[0];
}

function neckline(part, cloth, type) {
  if (type==='shirt'||type==='polo') {
    for(const side of [-1,1]) {
      cord(part,cloth,[[0,2.99,.15],[side*.134,3.10,.11],[side*.244,2.93,.175],[side*.058,2.91,.218]],.027);
    }
  } else {
    const high=type==='high neck';
    loft(part,[[high?3.165:3.045,0,0,.147,.139],[3.009,0,0,.181,.156]],cloth);
  }
}

function hood(part, cloth, size=1) {
  // A lowered hood sits behind the neck and shoulder blades.
  oval(part,cloth,[0,2.973,-.164],[.273*size,.192*size,.174*size]);
  cord(part,cloth,[[-.20,3.064,-.16],[-.16,2.906,-.292],[0,2.869,-.327],[.16,2.906,-.292],[.20,3.064,-.16]],.025);
}

function sleeves(part, surface, long, bulk=0) {
  for (const side of [-1,1]) {
    const r=(y,x,z,a,b)=>[y,x*side,z,a+bulk,b+bulk*.76];
    const arm=[r(3.0,.364,0,.085,.109),r(2.965,.397,0,.121,.144),r(2.905,.427,0,.153,.170),r(2.73,.476,.012,.131,.145),r(2.61,.505,.023,.113,.126)];
    if(long)arm.push(r(2.46,.521,.038,.111,.121),r(2.27,.525,.052,.103,.110),r(2.057,.533,.069,.089,.095),r(1.86,.536,.087,.08,.086));
    if (bulk > .03) {
      const padded=[];
      for(let i=0;i<arm.length-1;i++){
        const a=arm[i], b=arm[i+1];
        padded.push(a.map((v,k)=>k<3?v:v-.018),a.map((v,k)=>(v+b[k])/2+(k<3?0:.02)));
      }
      padded.push(arm.at(-1));
      loft(part,padded,surface);
    } else loft(part,arm,surface);
  }
}

function upperBody(group, skin, top, outer) {
  const topType=top?design('top',top):'tee';
  const outerType=outer?design('outer',outer):null;
  const shirt=shape(group,'top',topType), cloth=fabric(top,'#e2ddd1');
  const shortTop=['tee','polo'].includes(topType);
  const collar=topType==='shirt'||topType==='polo';
  loft(shirt,[[3.04,0,0,.157,.134],[3.006,0,0,.247,.156],[2.949,0,0,.421,.184],[2.84,0,.001,.443,.222],[2.60,0,.013,.381,.212],[2.32,0,.01,.337,.182],[2.06,0,.004,.355,.198],[1.997,0,.004,.355,.199]],cloth, topType==='cardigan'?.13:0);
  neckline(shirt,cloth,topType);
  // A full jacket covers the inset top's sleeve; a vest exposes it.
  if (!outer || outerType==='vest') sleeves(shirt,cloth,!shortTop);
  if(topType==='hoodie'&&!outer)hood(shirt,cloth);
  if(collar||topType==='cardigan')cord(shirt,material(top?.color||'#818283'),[[0,2.993,.158],[0,2.78,.229],[0,2.49,.207],[0,topType==='polo'?2.63:2.07,.208]],.009);
  for (const side of [-1,1]) {
    loft(group,[[2.79,side*.453,0,.093,.104],[2.64,side*.497,.012,.094,.108],[2.46,side*.514,.030,.094,.101],[2.25,side*.526,.048,.086,.088],[2.035,side*.531,.065,.072,.076],[1.79,side*.536,.085,.061,.067]],skin);
    oval(group,skin,[side*.536,1.707,.092],[.061,.11,.048]);
    oval(group,skin,[side*.496,1.742,.124],[.028,.067,.029]);
  }
  if (!outer) return;
  const coat=shape(group,'outer',outerType), coatFabric=fabric(outer);
  const padded=outerType==='puffer'||outerType==='parka';
  const long=outerType==='trench'||outerType==='coat'||outerType==='parka';
  const hem=outerType==='trench'?.94:outerType==='parka'?1.43:outerType==='coat'?1.29:outerType==='puffer'?1.91:2.01;
  const extra=padded?.070:.025;
  const shell=[[3.077,0,-.007,.167,.158],[3.017,0,0,.295,.185],[2.936,0,0,.456+extra,.219+extra],[2.81,0,0,.478+extra,.273+extra]];
  if(padded) {
    for(const y of [2.72,2.51,2.30,2.09].filter(y=>y>hem+.05)) {
      shell.push([y,0,0,.465,.277],[y-.102,0,0,.485,.291]);
    }
  } else shell.push([2.59,0,0,.416,.260],[2.29,0,0,.398,.238]);
  if(long) shell.push([1.83,0,0,.43,.27],[hem+.18,0,0,.495,.303]);
  shell.push([hem,0,0,long?.513:.423,long?.31:.247]);
  const opening=outerType==='puffer'||outerType==='shell'?.055:.216;
  loft(coat,shell,coatFabric,opening);
  if(outerType!=='vest') sleeves(coat,coatFabric,true,padded?.044:.015);
  if(/shell|parka/.test(outerType)) hood(coat,coatFabric,1.08);
  const trim=material(new THREE.Color(outer.color).multiplyScalar(.72),.74);
  if(long && !padded) {
    for(const side of [-1,1]){
      cord(coat,trim,[[side*.098,3.045,.168],[side*.235,2.955,.207],[side*.225,2.79,.25],[side*.093,2.54,.26]],.025);
      for(const y of [2.38,2.21,2.04])oval(coat,trim,[side*.139,y,.219],[.019,.019,.014]);
    }
    loft(coat,[[2.285,0,0,.423,.248],[2.213,0,0,.424,.251]],trim,.075);
  } else {
    for(const side of [-1,1])cord(coat,trim,[[side*.125,2.20,.24],[side*.235,2.25,.234],[side*.319,2.28,.202]],.012);
  }
}

function lowerBody(group,skin,bottom,shoe) {
  const type=design('bottom',bottom), short=type==='shorts', wide=type==='wide';
  const pants=shape(group,'bottom',type), cloth=fabric(bottom,'#33363d');
  const width=wide?1.20:type==='tapered'?.90:1;
  loft(pants,[[2.019,0,0,.347,.172],[1.96,0,0,.365,.182],[1.855,0,0,.374,.192],[1.765,0,0,.350,.182]],cloth);
  for(const side of [-1,1]) {
    const px=(y,x,z,rx,rz)=>[y,side*x,z,rx*width,rz];
    const profile=[px(1.88,.178,0,.197,.202),px(1.68,.19,0,.195,.191),px(1.49,.199,.006,.181,.178),px(1.31,.21,.013,.169,.167)];
    if(!short) {
      const boot=design('shoes',shoe)==='boot';
      profile.push(px(1.02,.220,.008,.151,.149),px(.7,.225,.002,.137,.135),
        px(boot?.51:.4,.228,-.004,.122,.117),px(boot?.43:.25,.23,-.008,.118,.109));
    }
    loft(pants,profile,cloth);
    if (type==='cargo') {
      caseMesh(pants,cloth,[side*.320,1.44,.112],[.132,.203,.065],.014);
    }
    if (short) {
      loft(group,[[1.339,side*.204,.009,.127,.125],[1.09,side*.218,.009,.12,.118],[.83,side*.225,.003,.113,.11],[.62,side*.229,-.004,.099,.095],[.29,side*.23,-.008,.074,.074],[.17,side*.23,.016,.069,.073]],skin);
    }
  }
  footwear(group,shoe);
}

function footwear(group,shoe) {
  const type=design('shoes',shoe), dressed=type==='dress shoe', isBoot=type==='boot';
  const shoes=shape(group,'shoes',type), upper=fabric(shoe,'#dedcd8');
  const sole=material(dressed||isBoot?'#302c29':'#e7e2d9',.8);
  const lace=material(new THREE.Color(shoe?.color||'#aaa7a0').multiplyScalar(.55));
  for(const side of [-1,1]) {
    const foot=new THREE.Group();
    foot.position.x=side*.23;
    foot.rotation.y=side*.076;
    shoes.add(foot);
    loft(foot,[[dressed?.068:.105,0,.093,.129,.271],[.025,0,.093,.130,.272],[.008,0,.088,.116,.254]],sole);
    loft(foot,[[.264,0,-.056,.083,.096],[.211,0,-.031,.100,.128],[.169,0,.039,.113,.198],[.107,0,.083,.124,.260],[dressed?.065:.094,0,.09,.126,.266]],upper);
    if(isBoot)loft(foot,[[.545,0,-.055,.099,.105],[.425,0,-.061,.102,.115],[.268,0,-.063,.093,.118],[.190,0,-.047,.110,.135]],upper);
    if(type==='trainer' || isBoot)for(const [i,z] of [.017,.054,.091,.125].entries()){
      const y=.236-i*.019;
      cord(foot,lace,[[-.047,y-.013,z],[0,y,z+.016],[.047,y-.013,z]],.006);
    }
    if(type==='clog')cord(foot,upper,[[-.12,.138,-.045],[-.075,.24,-.107],[0,.266,-.136],[.075,.24,-.107],[.12,.138,-.045]],.023);
    if(dressed)cord(foot,lace,[[-.104,.142,.094],[-.056,.173,.102],[.056,.173,.102],[.104,.142,.094]],.011);
  }
}

function hats(group,item) {
  const type=design('hat',item), part=shape(group,'hat',type), cloth=fabric(item);
  const cuff=3.549, z=-.045;
  loft(part,[[3.828,0,z,.008,.007],[3.812,0,z,.119,.111],[3.759,0,z,.197,.173],[3.681,0,z,.227,.195],[cuff,0,z,.237,.199]],cloth);
  if(type==='cap'){
    oval(part,cloth,[0,3.565,.202],[.228,.022,.187]);
    oval(part,cloth,[0,3.822,z],[.023,.012,.023]);
  }else if(type==='bucket'){
    loft(part,[[3.584,0,z,.234,.20],[3.55,0,z,.270,.244],[3.506,0,z,.306,.272]],cloth);
  }else{
    loft(part,[[3.634,0,z,.232,.198],[3.549,0,z,.243,.209]],cloth);
    if(type==='earflap')for(const side of [-1,1])oval(part,cloth,[side*.211,3.463,z],[.049,.135,.084]);
  }
}

function bags(group,item) {
  const type=design('bag',item), part=shape(group,'bag',type), cloth=fabric(item);
  const trim=material(new THREE.Color(item.color).multiplyScalar(.61));
  switch(type){
    case 'backpack':
      caseMesh(part,cloth,[0,2.49,-.35],[.69,.75,.24],.15);
      caseMesh(part,trim,[0,2.34,-.51],[.50,.31,.055],.08);
      cord(part,trim,[[-.13,2.84,-.33],[0,2.974,-.35],[.13,2.84,-.33]],.024);
      for(const side of [-1,1])cord(part,trim,[[side*.232,2.77,-.35],[side*.249,3.04,-.05],[side*.262,2.91,.23],[side*.279,2.54,.255],[side*.338,2.22,.08],[side*.23,2.16,-.35]],.029);
      break;
    case 'tote':
    case 'duffel':
    case 'briefcase':
      caseMesh(part,cloth,[.620,1.464,.050],type==='duffel'?[.42,.35,.29]:type==='briefcase'?[.38,.33,.132]:[.36,.44,.16],.068);
      for(const side of [-1,1])cord(part,trim,[[.467,1.60,side*.054],[.51,1.744,side*.070],[.60,1.773,side*.060],[.72,1.60,side*.052]],.018);
      break;
    case 'waist pack':
      caseMesh(part,cloth,[0,2.02,.259],[.41,.20,.144],.08);
      loft(part,[[2.095,0,0,.419,.218],[2.052,0,0,.418,.222]],trim);
      break;
    case 'bucket':
      loft(part,[[2.12,.575,.015,.119,.103],[1.92,.605,.017,.160,.137],[1.76,.605,.020,.139,.127]],cloth);
      cord(part,trim,[[.465,2.04,.075],[.491,2.34,.069],[.582,2.39,.048],[.698,2.04,.076]],.019);
      break;
    default:
      if(type==='shoulder')oval(part,cloth,[.582,1.992,-.009],[.242,.183,.105]);
      else caseMesh(part,cloth,[.552,2.036,.025],[.38,.251,.15],.052);
      cord(part,trim,type==='shoulder'
        ? [[.582,2.02,.02],[.449,2.55,.24],[.30,2.98,.10],[.371,2.62,-.205],[.582,2.02,-.059]]
        : [[.542,2.002,.075],[.21,2.44,.285],[-.16,2.85,.241],[-.27,3.006,.015],[-.19,2.785,-.255],[.542,2.002,-.060]],.021);
  }
}

function watches(group,item) {
  const type=design('watch',item), part=shape(group,'watch',type);
  const strap=material(item.color,.54), caseSurface=material('#a7a9ad',.30,.56), dial=material('#292c33',.44);
  const x=-.536,y=1.825,z=.084;
  loft(part,[[y+.038,x,z,.070,.077],[y-.027,x,z,.071,.078]],strap);
  if(type==='digital'||type==='rectangular'){
    caseMesh(part,type==='digital'?strap:caseSurface,[x,y,z+.079],[.098,.091,.029],.020);
    caseMesh(part,dial,[x,y,z+.096],[.069,.050,.006],.008);
    if(type==='digital')caseMesh(part,material('#afb79a'),[x,y,z+.101],[.050,.027,.004],.004);
  }else{
    oval(part,caseSurface,[x,y,z+.080],[.054,.055,.019]);
    oval(part,dial,[x,y,z+.094],[.044,.045,.011]);
    cord(part,caseSurface,[[x,y+.022,z+.104],[x,y,z+.105],[x+.020,y-.008,z+.104]],.0028);
    if(type==='chronograph')for(const dx of [-.022,.022])oval(part,caseSurface,[x+dx,y-.013,z+.105],[.006,.006,.002]);
  }
}

function jewels(group,item) {
  const type=design('jewelry',item), part=shape(group,'jewelry',type);
  const metal=material(item.color,.31,.63);
  if(type==='earrings'){
    for(const side of [-1,1])mesh(part,new THREE.TorusGeometry(.031,.007,10,28),metal,[side*.208,3.317,.010]);
  }else if(type==='ring'||type==='signet'){
    const ring=mesh(part,new THREE.TorusGeometry(.019,.005,10,20),metal,[.538,1.655,.116]);
    ring.rotation.x=Math.PI/2;
    if(type==='signet')oval(part,metal,[.539,1.66,.137],[.017,.016,.007]);
  }else if(type==='bracelet'){
    loft(part,[[1.855,.538,.088,.073,.081],[1.829,.538,.088,.073,.081]],metal);
  }else{
    cord(part,metal,[[-.145,3.028,.113],[-.131,2.943,.176],[0,2.838,.24],[.131,2.943,.176],[.145,3.028,.113]],.010);
    if(type==='pendant')oval(part,metal,[0,2.816,.243],[.033,.035,.010]);
  }
}

function eyewear(group,item) {
  const type=design('glasses',item), part=shape(group,'glasses',type);
  const frame=material(item.color,.39,.13);
  const tinted=/sunglasses|선글라스/i.test(item.name);
  const glass=material(tinted?'#292c31':'#dce6eb',.31);
  if(!tinted){glass.transparent=true;glass.opacity=.19;glass.depthWrite=false;}
  const rect=['rectangular','sport'].includes(type), samples=type==='octagonal'?8:rect?20:36;
  const frameDepth=.216;
  for (const side of [-1,1]) {
    const x0=side*.091,y0=3.429;
    const rim=[];
    for (let i=0;i<samples;i++) {
      const angle=(i+.5)*2*Math.PI/samples;
      const sin=Math.sin(angle),cos=Math.cos(angle);
      const x=(rect?Math.sign(cos)*Math.sqrt(Math.abs(cos)):cos)*.073;
      const y=(rect?Math.sign(sin)*Math.sqrt(Math.abs(sin)):sin)*(type==='aviator'?.054:.041);
      rim.push([x0+x,y0+y+(type==='cat eye'?side*x*.34:0),frameDepth-Math.abs(x0+x)*.14]);
    }
    const path=new THREE.CatmullRomCurve3(rim.map(point=>new THREE.Vector3(...point)),true);
    mesh(part,new THREE.TubeGeometry(path,56,.0065,8,true),frame);
    const positions=[x0,y0,frameDepth-.014,...rim.flat()],index=[];
    for(let i=0;i<rim.length;i++)index.push(0,i+1,(i+1)%rim.length+1);
    const lensGeo=new THREE.BufferGeometry();
    lensGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));lensGeo.setIndex(index);lensGeo.computeVertexNormals();
    glass.side=THREE.DoubleSide;
    mesh(part,lensGeo,glass);
    cord(part,frame,[[side*.169,3.443,.19],[side*.204,3.44,.105],[side*.209,3.425,-.051]],.0065);
  }
  cord(part,frame,[[-.021,3.440,.215],[0,3.448,.222],[.021,3.440,.215]],.0065);
}

const accessoryBuilders={hat:hats,bag:bags,watch:watches,jewelry:jewels,glasses:eyewear};
export function buildWardrobe(items) {
  const garmentGroup=new THREE.Group(), accessories=new THREE.Group();
  garmentGroup.name='wardrobe';
  accessories.name='accessories';
  const ids=Object.fromEntries(items.map(item=>[item.category,item]));
  const skin=material(skinColor,.84);
  loft(garmentGroup,[[3.23,0,.015,.102,.105],[3.158,0,.009,.121,.116],[3.015,0,.003,.141,.128]],skin);
  upperBody(garmentGroup,skin,ids.top,ids.outer);
  lowerBody(garmentGroup,skin,ids.bottom,ids.shoes);
  for(const [name,build] of Object.entries(accessoryBuilders)){
    if(ids[name])build(accessories,ids[name]);
  }
  garmentGroup.add(accessories);
  return {garmentGroup,accessories};
}

export function releaseWardrobe(group) {
  const surfaces=new Set();
  group.traverse(part=>{
    if(!part.isMesh)return;
    part.geometry.dispose();
    surfaces.add(part.material);
  });
  for(const surface of surfaces)surface.dispose();
}
