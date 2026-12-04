import * as THREE from 'three';

// Compatibility renderer for environments which expose Canvas2D but no WebGL.
// It projects the SAME BufferGeometry and instance matrices as the main scene.
// Rasterization uses a real per-pixel depth buffer. A painter algorithm cannot
// correctly resolve the overlapping primitive surfaces of hair, furniture and
// almost coplanar architectural finishes.
const SRGB = new Float32Array(4097);
for (let i=0;i<SRGB.length;i++) {
  const x=i/4096;
  SRGB[i]=255*(x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055);
}
const clamp01=x=>Math.max(0,Math.min(1,x));
const aces=x=>clamp01((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14));
const byte=x=>SRGB[Math.min(4096,Math.max(0,Math.round(x*4096)))];

export class SoftwareRenderer {
  constructor({canvas}={}) {
    if(!canvas)canvas=document.createElement('canvas');
    const context=canvas.getContext('2d',{alpha:false,desynchronized:true});
    if(!context)throw new Error('No se pudo iniciar la vista compatible Canvas2D.');
    this.domElement=canvas;
    this.context=context;
    this.isSoftwareRenderer=true;
    this.isWebGLRenderer=false;
    this.shadowMap={enabled:false,type:THREE.PCFShadowMap,autoUpdate:false,needsUpdate:false};
    this.outputColorSpace=THREE.SRGBColorSpace;
    this.toneMapping=THREE.ACESFilmicToneMapping;
    this.toneMappingExposure=1;
    this.autoClear=true;
    this.sortObjects=true;
    this.omitGlass=true;
    this.minTriangleArea=.45;
    this.maxRasterPixels=640000;
    this.maxRasterDimension=1200;
    this.info={autoReset:true,memory:{geometries:0,textures:0},render:{frame:0,calls:0,triangles:0,points:0,lines:0},programs:[],reset(){this.render.calls=0;this.render.triangles=0;this.render.points=0;this.render.lines=0;}};
    this.capabilities={isWebGL2:false,maxTextureSize:0};
    this._pixelRatio=1;
    this._width=canvas.clientWidth||canvas.width||1;
    this._height=canvas.clientHeight||canvas.height||1;
    this._viewport=new THREE.Vector4(0,0,this._width,this._height);
    this._scissor=new THREE.Vector4(0,0,this._width,this._height);
    this._scissorTest=false;
    this._clearColor=new THREE.Color('#080d10');
    this._clearAlpha=1;
    this._geometryCache=new WeakMap();
    this._materialCache=new WeakMap();
    this._colorStrings=new Map();
    this._faces=[];
    this._facePool=[];
    this._faceCount=0;
    this._serial=0;
    this._viewVertices=new Float32Array(0);
    this._screenVertices=new Float32Array(0);
    this._model=new THREE.Matrix4();
    this._instance=new THREE.Matrix4();
    this._modelView=new THREE.Matrix4();
    this._viewProjection=new THREE.Matrix4();
    this._normal=new THREE.Matrix3();
    this._frustum=new THREE.Frustum();
    this._lightPosition=new THREE.Vector3();
    this._lightTarget=new THREE.Vector3();
    this._lights=[];
    this._clipIn=new Float64Array(12);
    this._clipOut=new Float64Array(15);
    this._ambient=[.24,.26,.29];
    this._groundAmbient=[.15,.16,.17];
    this._fog=null;
    this._project=null;
    this._camera=null;
    this._drawCalls=0;
    this._disposed=false;
    this._rasterCanvas=null;
    this._rasterContext=null;
    this._image=null;
    this._pixels=null;
    this._pixels32=null;
    this._depth=null;
    this._rasterWidth=0;
    this._rasterHeight=0;
    this._littleEndian=new Uint8Array(new Uint32Array([0x01020304]).buffer)[0]===4;
    this.setSize(this._width,this._height,false);
  }

  setPixelRatio(ratio){
    const next=Number.isFinite(ratio)&&ratio>0?ratio:1;
    if(this._pixelRatio===next)return;
    this._pixelRatio=next;
    this.setSize(this._width,this._height,false);
  }
  getPixelRatio(){return this._pixelRatio;}
  setSize(width,height,updateStyle=true){
    this._width=Math.max(1,Math.round(width));this._height=Math.max(1,Math.round(height));
    const w=Math.max(1,Math.round(this._width*this._pixelRatio));
    const h=Math.max(1,Math.round(this._height*this._pixelRatio));
    if(this.domElement.width!==w)this.domElement.width=w;
    if(this.domElement.height!==h)this.domElement.height=h;
    if(updateStyle){this.domElement.style.width=`${this._width}px`;this.domElement.style.height=`${this._height}px`;}
    this._viewport.set(0,0,this._width,this._height);
    this._scissor.set(0,0,this._width,this._height);
  }
  getSize(target){return target.set(this._width,this._height);}
  getDrawingBufferSize(target){return target.set(this.domElement.width,this.domElement.height);}
  setViewport(x,y,w,h){x?.isVector4?this._viewport.copy(x):this._viewport.set(x,y,w,h);}
  getViewport(target){return target.copy(this._viewport);}
  setScissor(x,y,w,h){x?.isVector4?this._scissor.copy(x):this._scissor.set(x,y,w,h);}
  getScissor(target){return target.copy(this._scissor);}
  setScissorTest(enabled){this._scissorTest=!!enabled;}
  getScissorTest(){return this._scissorTest;}
  setClearColor(color,alpha=1){this._clearColor.set(color);this._clearAlpha=alpha;}
  getClearColor(target){return target.copy(this._clearColor);}
  getClearAlpha(){return this._clearAlpha;}
  getContext(){return this.context;}
  setRenderTarget(target){if(target)throw new Error('La vista compatible no admite pases WebGL.');}
  getRenderTarget(){return null;}
  dispose(){this._disposed=true;this._faces.length=0;this._facePool.length=0;this._colorStrings.clear();this._geometryCache=new WeakMap();this._image=null;this._pixels=null;this._pixels32=null;this._depth=null;this._rasterCanvas=null;this._rasterContext=null;}

  _geometry(geometry){
    const p=geometry.getAttribute('position');
    if(!p)return null;
    const n=geometry.getAttribute('normal'),c=geometry.getAttribute('color'),index=geometry.index;
    const pv=p.version??p.data?.version??0,nv=n?.version??n?.data?.version??0,iv=index?.version??0;
    let cache=this._geometryCache.get(geometry);
    if(cache&&cache.position===p&&cache.pv===pv&&cache.nv===nv&&cache.iv===iv&&cache.index===index)return cache;
    const positions=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){positions[i*3]=p.getX(i);positions[i*3+1]=p.getY(i);positions[i*3+2]=p.getZ(i);}
    const count=Math.floor((index?index.count:p.count)/3);
    const indices=new Uint32Array(count*3),normals=new Float32Array(count*3),groups=new Uint16Array(count);
    const colors=c?new Float32Array(count*3):null;
    for(let i=0;i<count;i++){
      const i0=index?index.getX(i*3):i*3,i1=index?index.getX(i*3+1):i*3+1,i2=index?index.getX(i*3+2):i*3+2;
      indices[i*3]=i0;indices[i*3+1]=i1;indices[i*3+2]=i2;
      let nx,ny,nz;
      if(n){nx=n.getX(i0)+n.getX(i1)+n.getX(i2);ny=n.getY(i0)+n.getY(i1)+n.getY(i2);nz=n.getZ(i0)+n.getZ(i1)+n.getZ(i2);}
      else{
        const ax=positions[i1*3]-positions[i0*3],ay=positions[i1*3+1]-positions[i0*3+1],az=positions[i1*3+2]-positions[i0*3+2];
        const bx=positions[i2*3]-positions[i0*3],by=positions[i2*3+1]-positions[i0*3+1],bz=positions[i2*3+2]-positions[i0*3+2];
        nx=ay*bz-az*by;ny=az*bx-ax*bz;nz=ax*by-ay*bx;
      }
      const len=Math.hypot(nx,ny,nz)||1;
      normals[i*3]=nx/len;normals[i*3+1]=ny/len;normals[i*3+2]=nz/len;
      if(c){colors[i*3]=(c.getX(i0)+c.getX(i1)+c.getX(i2))/3;colors[i*3+1]=(c.getY(i0)+c.getY(i1)+c.getY(i2))/3;colors[i*3+2]=(c.getZ(i0)+c.getZ(i1)+c.getZ(i2))/3;}
    }
    for(const g of geometry.groups){
      const end=Math.min(count,Math.ceil((g.start+g.count)/3));
      for(let f=Math.floor(g.start/3);f<end;f++)groups[f]=g.materialIndex||0;
    }
    if(!cache)this.info.memory.geometries++;
    cache={position:p,pv,nv,iv,index,positions,indices,normals,groups,colors,count};
    this._geometryCache.set(geometry,cache);
    return cache;
  }

  _material(material){
    if(!material)return null;
    let m=this._materialCache.get(material);
    if(m?.serial===this._serial)return m;
    const opacity=material.opacity??1;
    const glass=this.omitGlass&&((material.transparent&&opacity<.31)||material.transmission>0);
    const skip=!material.visible||material.colorWrite===false||opacity<=.005||material.isShaderMaterial||glass;
    if(!m)m={};
    Object.assign(m,{serial:this._serial,skip,opacity,side:material.side??THREE.FrontSide,
      r:material.color?.r??1,g:material.color?.g??1,b:material.color?.b??1,
      er:(material.emissive?.r??0)*(material.emissiveIntensity??1),
      eg:(material.emissive?.g??0)*(material.emissiveIntensity??1),
      eb:(material.emissive?.b??0)*(material.emissiveIntensity??1),
      unlit:!!material.isMeshBasicMaterial,toneMapped:material.toneMapped!==false,
      roughness:material.roughness??.7,metalness:material.metalness??0,vertexColors:!!material.vertexColors});
    this._materialCache.set(material,m);
    return m;
  }

  _collectLights(scene,camera){
    this._lights.length=0;
    this._ambient[0]=.16;this._ambient[1]=.17;this._ambient[2]=.19;
    this._groundAmbient[0]=.12;this._groundAmbient[1]=.13;this._groundAmbient[2]=.15;
    scene.traverseVisible(o=>{
      if(o.isHemisphereLight){
        const k=Math.min(2,o.intensity)*.32;
        this._ambient[0]+=o.color.r*k;this._ambient[1]+=o.color.g*k;this._ambient[2]+=o.color.b*k;
        this._groundAmbient[0]+=o.groundColor.r*k;this._groundAmbient[1]+=o.groundColor.g*k;this._groundAmbient[2]+=o.groundColor.b*k;
      }else if(o.isAmbientLight){
        const k=Math.min(2,o.intensity)*.5;
        this._ambient[0]+=o.color.r*k;this._ambient[1]+=o.color.g*k;this._ambient[2]+=o.color.b*k;
        this._groundAmbient[0]+=o.color.r*k;this._groundAmbient[1]+=o.color.g*k;this._groundAmbient[2]+=o.color.b*k;
      }else if(o.isDirectionalLight&&this._lights.length<4){
        o.getWorldPosition(this._lightPosition);o.target.getWorldPosition(this._lightTarget);
        this._lightPosition.sub(this._lightTarget).normalize();
        const k=Math.min(4,o.intensity)*.32;
        this._lights.push({x:this._lightPosition.x,y:this._lightPosition.y,z:this._lightPosition.z,r:o.color.r*k,g:o.color.g*k,b:o.color.b*k});
      }
    });
    if(!this._lights.length)this._lights.push({x:-.4,y:.8,z:.45,r:.85,g:.80,b:.73});
    const light=this._lights[0],cw=camera.matrixWorld.elements;
    this._halfX=light.x+cw[8];this._halfY=light.y+cw[9];this._halfZ=light.z+cw[10];
    const length=Math.hypot(this._halfX,this._halfY,this._halfZ)||1;
    this._halfX/=length;this._halfY/=length;this._halfZ/=length;
  }

  _color(m,nx,ny,nz,ir,ig,ib,vr,vg,vb,depth){
    let r=m.r*ir*vr,g=m.g*ig*vg,b=m.b*ib*vb;
    if(!m.unlit){
      const up=clamp01(ny*.5+.5);
      let lr=this._groundAmbient[0]+(this._ambient[0]-this._groundAmbient[0])*up;
      let lg=this._groundAmbient[1]+(this._ambient[1]-this._groundAmbient[1])*up;
      let lb=this._groundAmbient[2]+(this._ambient[2]-this._groundAmbient[2])*up;
      for(let i=0;i<this._lights.length;i++){
        const l=this._lights[i],lambert=Math.max(0,nx*l.x+ny*l.y+nz*l.z);
        lr+=l.r*lambert;lg+=l.g*lambert;lb+=l.b*lambert;
      }
      const spec=Math.pow(Math.max(0,nx*this._halfX+ny*this._halfY+nz*this._halfZ),8+(1-m.roughness)*60)*(.035+m.metalness*.20);
      r=r*lr+spec;g=g*lg+spec*.94;b=b*lb+spec*.85;
    }
    r+=m.er;g+=m.eg;b+=m.eb;
    if(m.toneMapped&&this.toneMapping!==THREE.NoToneMapping){
      const e=this.toneMappingExposure;
      r=aces(r*e);g=aces(g*e);b=aces(b*e);
    }
    r=byte(r);g=byte(g);b=byte(b);
    if(this._fog){
      const fog=this._fog;
      const f=fog.exp?1-Math.exp(-depth*depth*fog.density*fog.density):clamp01((depth-fog.near)/(fog.far-fog.near));
      r+=(fog.r-r)*f;g+=(fog.g-g)*f;b+=(fog.b-b)*f;
    }
    // Two-level quantisation reduces Canvas state changes without coarse bands.
    const rr=Math.min(255,Math.max(0,Math.round(r/2)*2)),gg=Math.min(255,Math.max(0,Math.round(g/2)*2)),bb=Math.min(255,Math.max(0,Math.round(b/2)*2));
    return (rr<<16)|(gg<<8)|bb;
  }

  _enqueue(ax,ay,az,bx,by,bz,cx,cy,cz,color,alpha,side,flip,order){
    const p=this._project;
    const aw=p[3]*ax+p[7]*ay+p[11]*az+p[15];
    const bw=p[3]*bx+p[7]*by+p[11]*bz+p[15];
    const cw=p[3]*cx+p[7]*cy+p[11]*cz+p[15];
    if(aw<=0||bw<=0||cw<=0)return;
    const x1=this._cx+(p[0]*ax+p[4]*ay+p[8]*az+p[12])/aw*this._halfWidth;
    const y1=this._cy-(p[1]*ax+p[5]*ay+p[9]*az+p[13])/aw*this._halfHeight;
    const x2=this._cx+(p[0]*bx+p[4]*by+p[8]*bz+p[12])/bw*this._halfWidth;
    const y2=this._cy-(p[1]*bx+p[5]*by+p[9]*bz+p[13])/bw*this._halfHeight;
    const x3=this._cx+(p[0]*cx+p[4]*cy+p[8]*cz+p[12])/cw*this._halfWidth;
    const y3=this._cy-(p[1]*cx+p[5]*cy+p[9]*cz+p[13])/cw*this._halfHeight;
    const minX=Math.min(x1,x2,x3),maxX=Math.max(x1,x2,x3),minY=Math.min(y1,y2,y3),maxY=Math.max(y1,y2,y3);
    if(maxX<this._clipLeft||minX>this._clipRight||maxY<this._clipTop||minY>this._clipBottom)return;
    const area=(x2-x1)*(y3-y1)-(y2-y1)*(x3-x1);
    if(Math.abs(area)<this.minTriangleArea)return;
    const front=area*flip<0;
    if(side===THREE.FrontSide&&!front||side===THREE.BackSide&&front)return;
    this._writeFace(x1,y1,x2,y2,x3,y3,az,bz,cz,color,alpha,order);
  }

  _writeFace(x1,y1,x2,y2,x3,y3,az,bz,cz,color,alpha,order){
    let f=this._facePool[this._faceCount];
    if(!f){f={};this._facePool[this._faceCount]=f;}
    f.x1=x1;f.y1=y1;f.x2=x2;f.y2=y2;f.x3=x3;f.y3=y3;
    const p=this._project;
    // NDC depth is linear in screen barycentric coordinates. Camera-space Z
    // itself is NOT linear after perspective projection.
    f.z1=(p[10]*az+p[14])/(p[11]*az+p[15]);
    f.z2=(p[10]*bz+p[14])/(p[11]*bz+p[15]);
    f.z3=(p[10]*cz+p[14])/(p[11]*cz+p[15]);
    f.depth=-(az+bz+cz)/3;f.color=color;f.alpha=alpha;f.order=order;
    f.r=color>>16&255;f.g=color>>8&255;f.b=color&255;
    f.rgba=this._littleEndian?((255<<24)|(f.b<<16)|(f.g<<8)|f.r):((f.r<<24)|(f.g<<16)|(f.b<<8)|255);
    this._faces[this._faceCount++]=f;
  }

  _clipNear(ax,ay,az,bx,by,bz,cx,cy,cz,color,alpha,side,flip,order){
    const input=this._clipIn,output=this._clipOut,plane=-this._camera.near;
    input[0]=ax;input[1]=ay;input[2]=az;input[3]=bx;input[4]=by;input[5]=bz;input[6]=cx;input[7]=cy;input[8]=cz;
    let count=0;
    for(let i=0;i<3;i++){
      const j=(i+2)%3,px=input[j*3],py=input[j*3+1],pz=input[j*3+2];
      const x=input[i*3],y=input[i*3+1],z=input[i*3+2],inside=z<=plane,previous=pz<=plane;
      if(inside!==previous){
        const t=(plane-pz)/(z-pz);
        output[count*3]=px+(x-px)*t;output[count*3+1]=py+(y-py)*t;output[count*3+2]=plane;count++;
      }
      if(inside){output[count*3]=x;output[count*3+1]=y;output[count*3+2]=z;count++;}
    }
    for(let i=1;i<count-1;i++)this._enqueue(output[0],output[1],output[2],output[i*3],output[i*3+1],output[i*3+2],output[(i+1)*3],output[(i+1)*3+1],output[(i+1)*3+2],color,alpha,side,flip,order);
  }

  _mesh(mesh,scene,camera){
    if(!mesh.geometry||!mesh.material||!mesh.layers.test(camera.layers))return;
    if(mesh.isInstancedMesh&&mesh.count===0)return;
    if(mesh.frustumCulled&&!this._frustum.intersectsObject(mesh))return;
    const geometry=this._geometry(mesh.geometry);
    if(!geometry)return;
    const materials=scene.overrideMaterial||mesh.material;
    if(!Array.isArray(materials)&&this._material(materials)?.skip)return;
    const positions=geometry.positions,indices=geometry.indices,normals=geometry.normals;
    if(this._viewVertices.length<positions.length){
      const size=2**Math.ceil(Math.log2(positions.length));
      this._viewVertices=new Float32Array(size);this._screenVertices=new Float32Array(size);
    }
    const vertices=this._viewVertices;
    const screen=this._screenVertices,projection=this._project;
    const count=mesh.isInstancedMesh?mesh.count:1;
    const begin=Math.max(0,Math.floor((mesh.geometry.drawRange.start||0)/3));
    const end=Math.min(geometry.count,Math.ceil(((mesh.geometry.drawRange.start||0)+(mesh.geometry.drawRange.count??Infinity))/3));
    for(let instance=0;instance<count;instance++){
      if(mesh.isInstancedMesh){mesh.getMatrixAt(instance,this._instance);this._model.multiplyMatrices(mesh.matrixWorld,this._instance);}
      else this._model.copy(mesh.matrixWorld);
      const determinant=this._model.determinant();
      if(Math.abs(determinant)<1e-12)continue;
      const flip=determinant<0?-1:1;
      this._modelView.multiplyMatrices(camera.matrixWorldInverse,this._model);
      this._normal.getNormalMatrix(this._model);
      const e=this._modelView.elements,ne=this._normal.elements;
      for(let i=0;i<positions.length;i+=3){
        const x=positions[i],y=positions[i+1],z=positions[i+2];
        const vx=e[0]*x+e[4]*y+e[8]*z+e[12],vy=e[1]*x+e[5]*y+e[9]*z+e[13],vz=e[2]*x+e[6]*y+e[10]*z+e[14];
        vertices[i]=vx;vertices[i+1]=vy;vertices[i+2]=vz;
        const w=projection[3]*vx+projection[7]*vy+projection[11]*vz+projection[15];
        screen[i]=this._cx+(projection[0]*vx+projection[4]*vy+projection[8]*vz+projection[12])/(w||1e-9)*this._halfWidth;
        screen[i+1]=this._cy-(projection[1]*vx+projection[5]*vy+projection[9]*vz+projection[13])/(w||1e-9)*this._halfHeight;
      }
      const ic=mesh.isInstancedMesh?mesh.instanceColor:null;
      const ir=ic?ic.getX(instance):1,ig=ic?ic.getY(instance):1,ib=ic?ic.getZ(instance):1;
      const before=this._faceCount;
      for(let f=begin;f<end;f++){
        const m=this._material(Array.isArray(materials)?materials[geometry.groups[f]]:materials);
        if(!m||m.skip)continue;
        const a=indices[f*3]*3,b=indices[f*3+1]*3,c=indices[f*3+2]*3;
        const az=vertices[a+2],bz=vertices[b+2],cz=vertices[c+2];
        if(az>-camera.near&&bz>-camera.near&&cz>-camera.near)continue;
        if(az<-camera.far&&bz<-camera.far&&cz<-camera.far)continue;
        const clipped=az>-camera.near||bz>-camera.near||cz>-camera.near;
        const sx1=screen[a],sy1=screen[a+1],sx2=screen[b],sy2=screen[b+1],sx3=screen[c],sy3=screen[c+1];
        if(!clipped){
          const minX=Math.min(sx1,sx2,sx3),maxX=Math.max(sx1,sx2,sx3),minY=Math.min(sy1,sy2,sy3),maxY=Math.max(sy1,sy2,sy3);
          if(maxX<this._clipLeft||minX>this._clipRight||maxY<this._clipTop||minY>this._clipBottom)continue;
          const area=(sx2-sx1)*(sy3-sy1)-(sy2-sy1)*(sx3-sx1);
          if(Math.abs(area)<this.minTriangleArea)continue;
          const front=area*flip<0;
          if(m.side===THREE.FrontSide&&!front||m.side===THREE.BackSide&&front)continue;
        }
        const nx=normals[f*3],ny=normals[f*3+1],nz=normals[f*3+2];
        let wx=ne[0]*nx+ne[3]*ny+ne[6]*nz,wy=ne[1]*nx+ne[4]*ny+ne[7]*nz,wz=ne[2]*nx+ne[5]*ny+ne[8]*nz;
        const length=Math.hypot(wx,wy,wz)||1;wx/=length;wy/=length;wz/=length;
        if(m.side===THREE.BackSide){wx=-wx;wy=-wy;wz=-wz;}
        const vc=m.vertexColors?geometry.colors:null;
        const color=this._color(m,wx,wy,wz,ir,ig,ib,vc?vc[f*3]:1,vc?vc[f*3+1]:1,vc?vc[f*3+2]:1,-(az+bz+cz)/3);
        if(clipped)this._clipNear(vertices[a],vertices[a+1],az,vertices[b],vertices[b+1],bz,vertices[c],vertices[c+1],cz,color,m.opacity,m.side,flip,mesh.renderOrder||0);
        else this._writeFace(sx1,sy1,sx2,sy2,sx3,sy3,az,bz,cz,color,m.opacity,mesh.renderOrder||0);
      }
      if(this._faceCount>before)this._drawCalls++;
    }
  }

  _css(color){
    let css=this._colorStrings.get(color);
    if(!css){css=`rgb(${color>>16&255},${color>>8&255},${color&255})`;this._colorStrings.set(color,css);}
    return css;
  }

  _ensureRaster(){
    const scale=Math.min(this._pixelRatio,Math.sqrt(this.maxRasterPixels/(this._width*this._height)),this.maxRasterDimension/Math.max(this._width,this._height));
    const width=Math.max(1,Math.round(this._width*scale)),height=Math.max(1,Math.round(this._height*scale));
    if(this._image&&width===this._rasterWidth&&height===this._rasterHeight)return;
    if(!this._rasterCanvas){
      if(typeof OffscreenCanvas!=='undefined')this._rasterCanvas=new OffscreenCanvas(width,height);
      else this._rasterCanvas=(this.domElement.ownerDocument||document).createElement('canvas');
      this._rasterContext=this._rasterCanvas.getContext('2d',{alpha:false});
      if(!this._rasterContext)throw new Error('No se pudo crear el búfer de la vista compatible.');
    }
    this._rasterCanvas.width=width;this._rasterCanvas.height=height;
    this._rasterWidth=width;this._rasterHeight=height;
    this._image=this._rasterContext.createImageData(width,height);
    this._pixels=this._image.data;
    this._pixels32=new Uint32Array(this._pixels.buffer,this._pixels.byteOffset,this._pixels.byteLength/4);
    // Double precision keeps millimetre-separated floor/carpet finishes stable
    // even with the camera tens of world units from the building.
    this._depth=new Float64Array(width*height);
  }

  _rasterize(){
    this._ensureRaster();
    const width=this._rasterWidth,height=this._rasterHeight;
    const sx=width/this._width,sy=height/this._height;
    const pixels=this._pixels,pixels32=this._pixels32,depth=this._depth;
    const color=this._clearColor,r=Math.round(byte(color.r)),g=Math.round(byte(color.g)),b=Math.round(byte(color.b));
    const clear=this._littleEndian?((255<<24)|(b<<16)|(g<<8)|r):((r<<24)|(g<<16)|(b<<8)|255);
    if(this.autoClear)pixels32.fill(clear);
    depth.fill(Infinity);
    const left=Math.max(0,Math.floor(this._clipLeft*sx)),right=Math.min(width-1,Math.ceil(this._clipRight*sx)-1);
    const top=Math.max(0,Math.floor(this._clipTop*sy)),bottom=Math.min(height-1,Math.ceil(this._clipBottom*sy)-1);
    // Opaque geometry uses only the depth test; alpha surfaces are composited
    // afterwards, far to near, while still testing against the opaque buffer.
    this._faces.sort((a,b)=>{
      const at=a.alpha<.999,bt=b.alpha<.999;
      return at-bt||(at?(a.order-b.order||b.depth-a.depth):a.depth-b.depth);
    });
    let covered=0;
    for(let i=0;i<this._faces.length;i++){
      const f=this._faces[i];
      const x1=f.x1*sx,y1=f.y1*sy,x2=f.x2*sx,y2=f.y2*sy,x3=f.x3*sx,y3=f.y3*sy;
      const denominator=(y2-y3)*(x1-x3)+(x3-x2)*(y1-y3);
      if(Math.abs(denominator)<1e-8)continue;
      const minX=Math.max(left,Math.ceil(Math.min(x1,x2,x3)-.5)),maxX=Math.min(right,Math.floor(Math.max(x1,x2,x3)-.5));
      const minY=Math.max(top,Math.ceil(Math.min(y1,y2,y3)-.5)),maxY=Math.min(bottom,Math.floor(Math.max(y1,y2,y3)-.5));
      if(minX>maxX||minY>maxY)continue;
      const inverse=1/denominator;
      const dx0=(y2-y3)*inverse,dy0=(x3-x2)*inverse,c0=(x2*y3-x3*y2)*inverse;
      const dx1=(y3-y1)*inverse,dy1=(x1-x3)*inverse,c1=(x3*y1-x1*y3)*inverse;
      let row0=dx0*(minX+.5)+dy0*(minY+.5)+c0;
      let row1=dx1*(minX+.5)+dy1*(minY+.5)+c1;
      const dz0=f.z1-f.z3,dz1=f.z2-f.z3;
      const opaque=f.alpha>=.999,alpha=f.alpha,inverseAlpha=1-alpha;
      for(let y=minY;y<=maxY;y++){
        let w0=row0,w1=row1,offset=y*width+minX;
        for(let x=minX;x<=maxX;x++,offset++,w0+=dx0,w1+=dx1){
          if(w0<-.0000001||w1<-.0000001||w0+w1>1.0000001)continue;
          const z=f.z3+w0*dz0+w1*dz1;
          if(z< -1.0000001||z>1.0000001||z>=depth[offset]-1e-11)continue;
          if(opaque){depth[offset]=z;pixels32[offset]=f.rgba;}
          else{
            const j=offset*4;
            pixels[j]=f.r*alpha+pixels[j]*inverseAlpha;
            pixels[j+1]=f.g*alpha+pixels[j+1]*inverseAlpha;
            pixels[j+2]=f.b*alpha+pixels[j+2]*inverseAlpha;
          }
          covered++;
        }
        row0+=dy0;row1+=dy1;
      }
    }
    this._rasterContext.putImageData(this._image,0,0);
    const ctx=this.context;
    ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(this._rasterCanvas,0,0,this.domElement.width,this.domElement.height);
    this.info.render.rasterWidth=width;this.info.render.rasterHeight=height;this.info.render.fragments=covered;
  }

  clear(){
    const c=this._clearColor,ctx=this.context;
    ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;
    ctx.fillStyle=`rgb(${Math.round(byte(c.r))},${Math.round(byte(c.g))},${Math.round(byte(c.b))})`;
    ctx.fillRect(0,0,this.domElement.width,this.domElement.height);
  }

  render(scene,camera){
    if(this._disposed)return;
    const started=performance.now();
    this._serial++;this._faceCount=0;this._faces.length=0;this._drawCalls=0;
    if(this.info.autoReset)this.info.reset();
    scene.updateMatrixWorld(true);camera.updateWorldMatrix(true,false);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    this._camera=camera;this._project=camera.projectionMatrix.elements;
    this._viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._viewProjection);
    this._collectLights(scene,camera);
    const v=this._viewport;
    this._halfWidth=v.z*.5;this._halfHeight=v.w*.5;
    this._cx=v.x+this._halfWidth;this._cy=this._height-v.y-this._halfHeight;
    this._clipLeft=v.x;this._clipRight=v.x+v.z;this._clipTop=this._height-v.y-v.w;this._clipBottom=this._height-v.y;
    if(this._scissorTest){const s=this._scissor;this._clipLeft=Math.max(this._clipLeft,s.x);this._clipRight=Math.min(this._clipRight,s.x+s.z);this._clipTop=Math.max(this._clipTop,this._height-s.y-s.w);this._clipBottom=Math.min(this._clipBottom,this._height-s.y);}
    const fog=scene.fog;
    this._fog=fog?{exp:!!fog.isFogExp2,density:fog.density||0,near:fog.near||0,far:fog.far||1,r:byte(fog.color.r),g:byte(fog.color.g),b:byte(fog.color.b)}:null;
    if(scene.background?.isColor)this._clearColor.copy(scene.background);
    if(this.autoClear)this.clear();
    scene.traverseVisible(object=>{if(object.isMesh)this._mesh(object,scene,camera);});
    this._faces.length=this._faceCount;
    this._rasterize();
    this.info.render.frame++;
    this.info.render.calls+=1;
    this.info.render.triangles+=this._faceCount;
    this.info.render.sceneDraws=this._drawCalls;
    this.info.render.cpuMilliseconds=performance.now()-started;
    if(this._colorStrings.size>12000)this._colorStrings.clear();
  }
}
