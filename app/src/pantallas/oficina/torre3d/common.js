import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Shared identity and workflow records: geometry, labels and demo use one source.
export const VIDEO_TEAM = [
  {id:'video-1',name:'Mateo',role:'Guion y estructura',age:30,prop:'libreta',duration:3.4,description:'Desarrolla la idea, el guion y la estructura narrativa en su libreta.'},
  {id:'video-2',name:'Julián',role:'Plan de producción',age:45,prop:'tablero',duration:3.0,description:'Organiza escenas, recursos y orden de producción en su tablero.'},
  {id:'video-3',name:'Lucía',role:'Storyboard e imágenes',age:26,prop:'tableta',duration:3.6,description:'Construye el storyboard y prepara las referencias visuales en su tableta.'},
  {id:'video-4',name:'Andrés',role:'Producción audiovisual',age:35,prop:'cámara',duration:4.0,description:'Coordina la producción audiovisual, el encuadre y la cámara del set.'},
  {id:'video-5',name:'Camila',role:'Edición y montaje',age:28,prop:'dos monitores y audífonos',duration:3.8,description:'Monta la pieza, ajusta el ritmo y sincroniza el audio con dos monitores.'},
  {id:'video-6',name:'Tomás',role:'Revisión',age:50,prop:'lista de revisión',duration:2.8,description:'Comprueba la pieza con su lista de revisión y prepara la aprobación final.'}
];
const team=(prefix,names,role)=>names.map((name,i)=>({id:prefix+'-'+(i+1),name,role}));
export const FLOOR_DATA = [
  {id:1,name:'Lobby',short:'Recepción',color:'#89928B',dark:'#535D58',y:0,team:[]},
  {id:2,name:'Anuncios de video',short:'Video',color:'#5D7F9C',dark:'#263F56',y:6,team:VIDEO_TEAM},
  {id:3,name:'Anuncios de imagen',short:'Imagen',color:'#A87783',dark:'#583B45',y:9.8,team:team('imagen',['Daniela','Mariana','Samuel','Isabella','Martín','Paula'],'Anuncios de imagen')},
  {id:4,name:'Investigación de mercado',short:'Investigación',color:'#B18357',dark:'#63442D',y:13.6,team:team('investigacion',['Sofía','Felipe','Laura','Nicolás','Gabriela'],'Investigación de mercado')},
  {id:5,name:'Landing pages',short:'Landing pages',color:'#477985',dark:'#274A53',y:17.4,team:team('landing',['Emilio','Valeria','Simón','Antonia','Lucas','Renata'],'Landing pages')},
  {id:6,name:'Embudos de WhatsApp',short:'WhatsApp',color:'#59836E',dark:'#2E4D3E',y:21.2,team:team('whatsapp',['Carolina','Andrea','Sebastián','Emiliano','Juliana','Alejandro'],'Embudos de WhatsApp')},
  {id:7,name:'Análisis y optimización',short:'Análisis',color:'#8B7BA7',dark:'#4D405F',y:25,team:team('analisis',['Manuela','Santiago','Ricardo','Elena','Matías'],'Análisis y optimización')},
  {id:8,name:'Coordinación',short:'Coordinación',color:'#AE9664',dark:'#665332',y:28.8,team:team('coordinacion',['Valentina'],'Coordinación')}
];
export const geomCache = new Map();
const materialCache = new Map();
function geometry(key,create){if(!geomCache.has(key))geomCache.set(key,create());return geomCache.get(key);}
export function mat(hex,roughness=.7,metalness=0,extra={}){
  const key=JSON.stringify([hex,roughness,metalness,extra]);
  if(!materialCache.has(key))materialCache.set(key,new THREE.MeshStandardMaterial({color:hex,roughness,metalness,...extra}));
  return materialCache.get(key);
}
function mesh(parent,geo,size,pos,material){
  const m=new THREE.Mesh(geo,material);
  m.position.set(...pos);m.scale.set(...size);
  m.castShadow=!material.transparent;m.receiveShadow=true;
  parent.add(m);return m;
}
export function box(parent,size,pos,material){
 return mesh(parent,geometry('box',()=>new THREE.BoxGeometry(1,1,1)),size,pos,material);
}
export function cyl(parent,radius,height,pos,material,segments=16){
 return mesh(parent,geometry('cyl'+segments,()=>new THREE.CylinderGeometry(1,1,1,segments)),[radius,height,radius],pos,material);
}
export function sphere(parent,size,pos,material){
 return mesh(parent,geometry('sphere',()=>new THREE.SphereGeometry(.5,20,14)),size,pos,material);
}
export function capsule(parent,radius,length,pos,material){
 return mesh(parent,geometry('capsule',()=>new THREE.CapsuleGeometry(1,2,4,12)),[radius,length/4,radius],pos,material);
}
export function rod(parent,a,b,radius,material,segments=12){
 const av=new THREE.Vector3(...a), bv=new THREE.Vector3(...b);
 const mid=av.clone().add(bv).multiplyScalar(.5);
 const m=cyl(parent,radius,av.distanceTo(bv),mid.toArray(),material,segments);
 m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),bv.sub(av).normalize());
 return m;
}
export function mergeStatic(root){
 root.updateMatrixWorld(true);
 const inverse=new THREE.Matrix4().copy(root.matrixWorld).invert();
 const groups=new Map(), remove=[];
 root.traverse(m=>{
  if(!m.isMesh||m.isInstancedMesh||m.userData.noMerge||m.userData.interactive||Array.isArray(m.material))return;
  let a=m;while(a&&a!==root){if(a.userData.dynamic)return;a=a.parent;}
  const key=m.material.uuid+':'+m.castShadow+':'+m.receiveShadow;
  const g=m.geometry.clone();
  g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,m.matrixWorld));
  if(!groups.has(key))groups.set(key,{material:m.material,cast:m.castShadow,receive:m.receiveShadow,geometries:[]});
  groups.get(key).geometries.push(g);remove.push(m);
 });
 for(const b of groups.values()){
  const merged=mergeGeometries(b.geometries,false);
  if(!merged){b.geometries.forEach(g=>g.dispose());continue;}
  const m=new THREE.Mesh(merged,b.material);m.castShadow=b.cast;m.receiveShadow=b.receive;
  m.userData.merged=true;root.add(m);b.geometries.forEach(g=>g.dispose());
 }
 for(const m of remove)m.removeFromParent();
 return root;
}
export function contactShadow(parent,x,z,sx,sz,opacity=.25){
 const material=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{opacity:{value:opacity}},
  vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader:'varying vec2 vUv; uniform float opacity; void main(){float d=length((vUv-.5)*2.0); float a=pow(max(0.0,1.0-d),1.7)*opacity; gl_FragColor=vec4(0.0,0.0,0.0,a);}'
 });
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(sx,sz),material);
 mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.008,z);mesh.userData.noMerge=true;
 parent.add(mesh);return mesh;
}

