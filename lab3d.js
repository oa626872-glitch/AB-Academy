(()=>{"use strict";
const VERT=`attribute vec3 aPosition;attribute vec3 aNormal;uniform mat4 uMvp;uniform mat4 uModel;varying vec3 vNormal;varying vec3 vPos;void main(){vec4 p=uModel*vec4(aPosition,1.0);vPos=p.xyz;vNormal=mat3(uModel)*aNormal;gl_Position=uMvp*vec4(aPosition,1.0);}`;
const FRAG=`precision mediump float;uniform vec4 uColor;uniform float uGlass;varying vec3 vNormal;varying vec3 vPos;void main(){vec3 n=normalize(vNormal);vec3 light=normalize(vec3(-.45,.8,.7));float d=max(dot(n,light),0.0);float rim=pow(1.0-max(dot(n,normalize(vec3(0.0,0.0,1.0))),0.0),2.0);vec3 col=uColor.rgb*(.42+.58*d)+vec3(.24,.8,.9)*rim*.25;float alpha=uColor.a;if(uGlass>.5)alpha*=.35+.35*rim;gl_FragColor=vec4(col,alpha);}`;
function shader(gl,type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
function matMul(a,b){const o=new Float32Array(16);for(let r=0;r<4;r++)for(let c=0;c<4;c++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o}
function perspective(fovy,aspect,n,f){const t=1/Math.tan(fovy/2),o=new Float32Array(16);o[0]=t/aspect;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o}
function translate(x,y,z){const m=new Float32Array(16);m[0]=m[5]=m[10]=m[15]=1;m[12]=x;m[13]=y;m[14]=z;return m}
function scale(x,y,z){const m=new Float32Array(16);m[0]=x;m[5]=y;m[10]=z;m[15]=1;return m}
function rotateY(a){const c=Math.cos(a),s=Math.sin(a),m=new Float32Array(16);m[0]=c;m[2]=-s;m[5]=1;m[8]=s;m[10]=c;m[15]=1;return m}
function rotateX(a){const c=Math.cos(a),s=Math.sin(a),m=new Float32Array(16);m[0]=1;m[5]=c;m[6]=s;m[9]=-s;m[10]=c;m[15]=1;return m}
function mesh(gl,verts,inds){const vb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(inds),gl.STATIC_DRAW);return{vb,ib,count:inds.length}}
function sphere(gl,lat=18,lon=24){const v=[],ix=[];for(let y=0;y<=lat;y++){const a=y*Math.PI/lat;for(let x=0;x<=lon;x++){const b=x*2*Math.PI/lon,px=Math.sin(a)*Math.cos(b),py=Math.cos(a),pz=Math.sin(a)*Math.sin(b);v.push(px,py,pz,px,py,pz)}}for(let y=0;y<lat;y++)for(let x=0;x<lon;x++){const p=y*(lon+1)+x,q=p+lon+1;ix.push(p,q,p+1,p+1,q,q+1)}return mesh(gl,v,ix)}
function cylinder(gl,segments=40,top=.8,bottom=1){const v=[],ix=[];for(let y=0;y<2;y++){const r=y?bottom:top,py=y?.5:-.5;for(let i=0;i<=segments;i++){const a=i*2*Math.PI/segments,x=Math.cos(a),z=Math.sin(a);v.push(r*x,py,r*z,x,0,z)}}for(let i=0;i<segments;i++){const a=i,b=i+segments+1;ix.push(a,b,a+1,a+1,b,b+1)}return mesh(gl,v,ix)}
function start(canvas){if(canvas.dataset.ready)return;canvas.dataset.ready="1";let gl;try{gl=canvas.getContext("webgl",{alpha:true,antialias:true})||canvas.getContext("experimental-webgl")}catch(e){}if(!gl){canvas.dataset.failed="1";return}
try{const prog=gl.createProgram();gl.attachShader(prog,shader(gl,gl.VERTEX_SHADER,VERT));gl.attachShader(prog,shader(gl,gl.FRAGMENT_SHADER,FRAG));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);
const pos=gl.getAttribLocation(prog,"aPosition"),normal=gl.getAttribLocation(prog,"aNormal"),mvpLoc=gl.getUniformLocation(prog,"uMvp"),modelLoc=gl.getUniformLocation(prog,"uModel"),colorLoc=gl.getUniformLocation(prog,"uColor"),glassLoc=gl.getUniformLocation(prog,"uGlass");
const glass=cylinder(gl,48,.82,1),liquid=cylinder(gl,48,.82,1),ball=sphere(gl),base=cylinder(gl,48,1,1);
function draw(m,shape,color,isGlass=false){const vp=matMul(perspective(.78,canvas.width/canvas.height,.1,40),matMul(translate(0,0,-5.2),matMul(rotateX(-.12),rotateY(performance.now()*.00022))));gl.uniformMatrix4fv(modelLoc,false,m);gl.uniformMatrix4fv(mvpLoc,false,matMul(vp,m));gl.uniform4fv(colorLoc,color);gl.uniform1f(glassLoc,isGlass?1:0);gl.bindBuffer(gl.ARRAY_BUFFER,shape.vb);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(normal,3,gl.FLOAT,false,24,12);gl.enableVertexAttribArray(normal);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,shape.ib);gl.drawElements(gl.TRIANGLES,shape.count,gl.UNSIGNED_SHORT,0)}
let raf=0;function frame(t){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!canvas.isConnected){cancelAnimationFrame(raf);return}const dpr=Math.min(devicePixelRatio||1,1.7);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(.025,.10,.14,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
const rot=rotateY(t*.00025),root=matMul(translate(0,-.05,0),rot),fill=Math.max(.18,Math.min(.82,Number(canvas.dataset.fill||.35)));
draw(matMul(root,matMul(translate(0,-.2,0),scale(1.05,.12,1.05))),base,[.15,.45,.5,1]);
draw(matMul(root,matMul(translate(0,-.82+fill*.82,0),scale(.66,fill*1.55,.66))),liquid,canvas.dataset.kind==="precipitate"?[.82,.9,.86,.92]:canvas.dataset.kind==="pink"?[.95,.3,.62,.9]:canvas.dataset.kind==="flame"?[1,.55,.08,.92]:[.12,.72,.78,.88]);
draw(matMul(root,matMul(translate(0,0,0),scale(.72,1.65,.72))),glass,[.55,.9,.94,.42],true);
for(let i=0;i<7;i++){const a=t*.001+i*2.4,yy=-.35+((t*.00022+i*.19)%1)*.95;draw(matMul(root,matMul(translate(Math.cos(a)*.25,yy,Math.sin(a)*.25),scale(.035,.035,.035))),ball,[.7,.96,1,.9])}
for(let i=0;i<3;i++){const a=t*.0005+i*2.09;draw(matMul(root,matMul(translate(Math.cos(a)*1.25,Math.sin(a)*.4,.2),scale(.09,.09,.09))),ball,[.98,.8,.34,1])}
raf=requestAnimationFrame(frame)}frame(performance.now());
}catch(e){canvas.dataset.failed="1";canvas.title="تعذر تشغيل العرض ثلاثي الأبعاد على هذا الجهاز"}}
function scan(){document.querySelectorAll("canvas.lab3d-canvas").forEach(start)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",scan);else scan();new MutationObserver(scan).observe(document.documentElement,{childList:true,subtree:true});
})();

;(function(){var s=document.createElement("script");s.src="./ab-sso.js?v=1";s.async=true;document.head.appendChild(s);})();
