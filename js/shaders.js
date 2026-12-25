'use strict';
// ---------- GLSL for all quality levels. Q: 0 low, 1 medium, 2 high, 3 ultra, 4 omega ----------
const X_ = (s, d) => s.replace(/X/g, d);
const VARY = `vec3 vW; X vec2 vUV; X vec3 vN; X vec3 vTU; X vec3 vTV; X vec3 vL; X vec4 vC; flat X float vLay; flat X float vF;`;
function shaders(Q, GR) {
  const HEAD = `#version 300 es
#define Q ${Q}
#define NEAR .06
#define FAR 900.
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DArrayShadow; precision highp sampler3D; precision highp sampler2D;
uniform vec3 uCam,uSunDir,uLDir,uSunCol,uAmb,uZen,uHor; uniform float uFogD,uTime,uUnder,uShOn,uExp,uWet,uSnow,uRain,uCov,uWind,uFogX,uOver,uFlash; uniform vec4 uHeld,uRip; uniform mat4 uSh[2]; uniform vec2 uShR; uniform vec2 uDrift;
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
float lz(float d){ return 2.*NEAR*FAR/(FAR+NEAR-(d*2.-1.)*(FAR-NEAR)); }
float wvH(vec2 p){ float a=.024+.034*uWind; return a*(sin(p.x*.55+p.y*.23+uTime*1.25)+.7*sin(p.x*-.31+p.y*.74+uTime*1.55)+.45*sin(p.x*1.1+p.y*-.87+uTime*2.2)); }
`;
  const LIT = `
uniform sampler2DArrayShadow uShadow; uniform sampler2DArray uShRaw;
#if Q>0
uniform sampler2D uSky; uniform sampler3D uN3;
vec3 skyCol(vec3 d){ return textureLod(uSky,vec2(atan(d.z,d.x+1e-6)*.15915494+.5,sqrt(clamp(d.y,0.,1.))),0.).rgb; }
float cmap(vec2 p){ p+=uDrift; float v=textureLod(uN3,vec3(p*.0016,.37),0.).r*.64+textureLod(uN3,vec3(p*.00043,.71),0.).r*.36; float t=mix(.68,.2,uCov); return smoothstep(t,t+.22,v); }
#else
vec3 skyCol(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uHor,uZen,pow(h,.55)); float s=max(dot(d,uSunDir),0.); float low=1.-smoothstep(.0,.35,abs(uSunDir.y)); c+=vec3(1.,.38,.1)*pow(s,5.)*low*.7*(1.-h)*(1.-uOver); return c; }
#endif
vec3 aces(vec3 c){ c*=.74*uExp; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
float shTap(vec3 q,float l){ return textureGrad(uShadow,vec4(q.xy,l,q.z),vec2(0),vec2(0)); }
float shadowAt(vec3 w,vec3 gn,vec2 fc){ if(uShOn<.5) return 1.; vec4 p=uSh[0]*vec4(w+gn*(.03+uShR.x*.0012),1.); float l=0.,R=uShR.x; if(max(abs(p.x),abs(p.y))>.94){
#if Q>=2
 l=1.; R=uShR.y; p=uSh[1]*vec4(w+gn*(.05+uShR.y*.0012),1.);
#else
 return 1.;
#endif
 }
 vec3 q=p.xyz*.5+.5; if(any(lessThan(q,vec3(.005)))||any(greaterThan(q,vec3(.995)))) return 1.; float px=1./float(textureSize(uShRaw,0).x),s=0.; q.z-=.0004+R*.000008;
#if Q<2
 for(int x=-1;x<2;x++)for(int y=-1;y<2;y++) s+=shTap(vec3(q.xy+vec2(x,y)*px,q.z),l); s/=9.;
#else
 float a=ign(fc)*6.2831853; float r=l<.5?max(px*1.6,.022/R):px*1.4;
#if Q==4
 if(l<.5){ float zb=0.,nb=0.; for(int i=0;i<10;i++){ float k=sqrt((float(i)+.5)/10.),t=a+float(i)*2.399963; float z=textureLod(uShRaw,vec3(q.xy+vec2(cos(t),sin(t))*k*.9/R*.5,l),0.).r; if(z<q.z){ zb+=z; nb+=1.; } } if(nb<.5) return 1.; zb/=nb; r=clamp((q.z-zb)*220.*.045/R,px*1.3,.9/R*.5); }
#endif
 const int N=${[9, 9, 10, 16, 26][Q]}; for(int i=0;i<N;i++){ float k=sqrt((float(i)+.5)/float(N)),t=a+float(i)*2.399963; s+=shTap(vec3(q.xy+vec2(cos(t),sin(t))*k*r,q.z),l); } s/=float(N);
#endif
 float e=max(abs(p.x),abs(p.y)); return mix(s,1.,smoothstep(.88,.98,e)*(Q>=2&&l<.5?0.:1.)); }
vec2 rainN(vec2 p){ vec2 r=vec2(0); if(uRain<.02) return r; for(int k=0;k<2;k++){ vec2 q=p*(1.5+float(k)*.8)+float(k)*7.3,i=floor(q); float h=h2(i),c0=uTime*(.8+.4*h)+h*9.,t=fract(c0); vec2 c=i+.3+.4*vec2(h2(i+floor(c0)),h2(i+floor(c0)+9.)),d=q-c; float l=length(d),x=l-t*.45; r+=d/max(l,.01)*sin(x*44.)*smoothstep(.1,0.,abs(x))*(1.-t); } return r*uRain; }
float caust(vec2 p){ p=mod(p*1.15,6.28318)-250.; vec2 i=p; float c=1.; for(int n=0;n<4;n++){ float t=uTime*.7*(1.-3.5/float(n+1)); i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x)); c+=1./length(vec2(p.x/(sin(i.x+t)/.005),p.y/(cos(i.y+t)/.005))); } c=1.17-pow(c/4.,1.4); return pow(abs(c),8.); }
uniform sampler2D uMap;
float waterTop(vec2 p){ vec4 m=textureLod(uMap,p/320.,0.); return m.g>0.?m.g*255.-1.+m.b:-99.; }
float ggx(vec3 n,vec3 V,float nl,float rough,float f0){ vec3 h=normalize(V+uLDir); float a=rough*rough,a2=a*a,nh=max(dot(n,h),0.),nv=max(dot(n,V),.02),vh=max(dot(V,h),0.),d=nh*nh*(a2-1.)+1.; return a2/(d*d)*.5/max(mix(2.*nl*nv,nl+nv,a),.02)*(f0+(1.-f0)*pow(1.-vh,5.))*nl; }
vec3 shade(vec3 alb,vec3 n,vec3 gn,float rough,float f0,float sss,float sky,float blk,float ao,float refl,vec3 w,vec2 fc){
 float sk=pow(sky,1.7); vec3 V=normalize(uCam-w); float nl=max(dot(n,uLDir),0.)*step(-.02,dot(gn,uLDir)); float sh=0.; if(sky>.12&&(nl>0.||sss>0.)) sh=shadowAt(w,gn,fc)*(uShOn<.5?smoothstep(.75,.98,sky):smoothstep(.15,.6,sky));
 vec3 sun=uSunCol*sh;
#if Q>=2
 if(uLDir.y>.04&&sh>0.) sun*=1.-.72*(1.-uOver)*cmap(w.xz+uLDir.xz/uLDir.y*(215.-w.y));
 float wt=waterTop(w.xz); if(w.y<wt-.03){ float dz=wt-w.y; sun*=(.6+min(caust((w.xz+uLDir.xz*dz)*.8),1.6)*1.1)*exp(-dz*vec3(.3,.1,.07)); sk*=exp(-dz*.09); }
#endif
 vec3 amb=uAmb*mix(vec3(.6,.55,.47),vec3(1.),n.y*.5+.5)*sk+uSunCol*vec3(.05,.045,.03)*sk*(1.-.6*n.y)+vec3(.011,.012,.016);
 float fl=.92+.08*sin(uTime*9.+w.x*.7)*sin(uTime*13.7+w.z*.6);
 vec3 bl=vec3(1.,.53,.21)*pow(blk,2.3)*2.6*fl*(.8+.2*n.y);
 float mtl=step(.3,f0); vec3 r=alb*(1.-.72*mtl)*((amb+bl)*ao+sun*nl*(.6+.4*ao)); r+=alb*sun*sss*(.25+1.3*pow(max(dot(-V,uLDir),0.),4.))*.6;
 vec3 hv=uHeld.xyz-w; float d2=dot(hv,hv); r+=alb*vec3(1.,.58,.26)*uHeld.w*fl*max(dot(n,normalize(hv))*.8+.2,0.)/(1.+d2*.35);
 vec3 tint=f0>.3?alb*1.35+.04:vec3(1.); r+=sun*tint*min(ggx(n,V,nl,max(rough,.05),f0),f0>.3?14.:5.);
#if Q>=1
 vec3 R=reflect(-V,n); float F=(f0+(1.-f0)*pow(1.-max(dot(n,V),0.),5.))*(1.-rough); r+=(skyCol(vec3(R.x,abs(R.y)*.9+.05,R.z))*sk*.8+bl*.5)*tint*F*ao*(1.-refl);
#endif
 return r; }
vec3 deepC(){ return vec3(.008,.07,.095)*(uAmb*1.9+uSunCol*.32)+vec3(.0008,.003,.005); }
vec3 fog(vec3 c,vec3 w){ vec3 d=w-uCam; float l=length(d); d/=max(l,.001); if(uUnder>.5){ vec3 t=exp(-l*vec3(.3,.095,.07)); return c*t+deepC()*(1.-t); }
 float f=smoothstep(uFogD*.5,uFogD*.98,length(w.xz-uCam.xz)); f=max(f,1.-exp(-l*uFogX)); return mix(c,skyCol(normalize(vec3(d.x,max(d.y,0.)+uFogX*3.,d.z))),f); }
vec2 oct(vec3 n){ n/=abs(n.x)+abs(n.y)+abs(n.z); return n.y>=0.?n.xz:(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); }
vec3 unoct(vec2 p){ vec3 n=vec3(p.x,1.-abs(p.x)-abs(p.y),p.y); if(n.y<0.) n.xz=(1.-abs(n.zx))*vec2(n.x>=0.?1.:-1.,n.z>=0.?1.:-1.); return normalize(n); }
#if Q>0
#define FIN(c) (c)
#else
vec3 fin0(vec3 c){ c*=.86; float l=dot(c,vec3(.3,.59,.11)); return aces(max(mix(vec3(l),c,1.22),vec3(0))); }
#define FIN(c) fin0(c)
#endif
`;
  const OUT2 = Q > 0 ? 'layout(location=0) out vec4 o; layout(location=1) out vec4 g;' : 'out vec4 o; vec4 g;';
  const SSR = `
uniform sampler2D uScene,uDepth; uniform mat4 uVP;
vec4 ssr(vec3 w,vec3 r,float j){
#if Q<2
 return vec4(0);
#else
 float st=${[0, 0, .32, .2, .13][Q]},t=.06+st*j; for(int i=0;i<${[1, 1, 20, 34, 56][Q]};i++){ vec4 c=uVP*vec4(w+r*t,1.); if(c.w<.06) break; vec2 uv=c.xy/c.w*.5+.5; if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.) break; float df=c.w-lz(textureLod(uDepth,uv,0.).r);
  if(df>.01&&df<st*1.7+.12){ float a=t-st,b=t; for(int k=0;k<5;k++){ float m=(a+b)*.5; vec4 e=uVP*vec4(w+r*m,1.); vec2 v=e.xy/e.w*.5+.5; if(e.w>lz(textureLod(uDepth,v,0.).r)){ b=m; uv=v; } else a=m; } vec2 ed=smoothstep(vec2(0),vec2(.09),uv)*smoothstep(vec2(1),vec2(.91),uv); return vec4(textureLod(uScene,uv,0.).rgb,ed.x*ed.y); }
  t+=st; st*=${[1, 1, 1.17, 1.12, 1.08][Q]}; } return vec4(0);
#endif
}
`;
  const FACES = `const vec3 FN[6]=vec3[6](vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0),vec3(0,0,1),vec3(0,0,-1));
const vec3 FU[6]=vec3[6](vec3(0,0,-1),vec3(0,0,1),vec3(1,0,0),vec3(1,0,0),vec3(1,0,0),vec3(-1,0,0));
const vec3 FV[6]=vec3[6](vec3(0,1,0),vec3(0,1,0),vec3(0,0,-1),vec3(0,0,1),vec3(0,1,0),vec3(0,1,0));`;
  const vsWorld = water => HEAD + `layout(location=0) in vec3 aPos; layout(location=1) in vec2 aA; layout(location=2) in vec2 aUV; layout(location=3) in vec4 aL;
uniform mat4 uVP; uniform vec3 uOff; out ${X_(VARY, 'out')} ${FACES}
void main(){ vec3 p=aPos/16.+uOff; float fl=floor(aL.a*255.+.5); int f=int(aA.x+.5); float W=.6+uWind*1.6;
 ${water ? `float fy=fract(aPos.y/16.); if(fy>.02) p.y+=wvH(p.xz)*(1.-smoothstep(45.,80.,length(p.xz-uCam.xz)))*min(1.,fy*1.15);` : `
 if(fl==1.) p+=vec3(sin(uTime*1.3+p.x+p.y*2.),sin(uTime*1.7+p.z),cos(uTime*1.1+p.z+p.y))*.028*W;
 if((fl==3.||fl==6.)&&aUV.y<8.){ float g=sin(uTime*.9+p.x*.18+p.z*.13)*.5+.5; p.xz+=(vec2(sin(uTime*1.9+p.x*.8+p.z),cos(uTime*1.6+p.z*.9))*.07+vec2(.8,.45)*g*g*.13)*W; vec2 d=p.xz-uCam.xz; float l=length(d); if(l<1.&&abs(uCam.y-1.5-p.y)<1.3) p.xz+=d/max(l,.05)*(1.-l)*.4; if(fl==6.) p.y-=.45*smoothstep(${(GR * .65).toFixed(1)},${GR.toFixed(1)},l); }`}
 vW=p; vUV=aUV/16.; vN=FN[f]; vTU=FU[f]; vTV=FV[f]; vL=aL.xyz; vLay=aA.y; vF=fl; vC=vec4(1); gl_Position=uVP*vec4(p,1.); }`;
  const VS_INST = HEAD + `layout(location=0) in vec3 aPos; layout(location=1) in vec3 aA; layout(location=4) in vec4 m0; layout(location=5) in vec4 m1; layout(location=6) in vec4 m2; layout(location=7) in vec4 aC; layout(location=8) in vec4 aX;
uniform mat4 uVP; out ${X_(VARY, 'out')} ${FACES}
void main(){ vec4 l=vec4(aPos,1.); vec3 p=vec3(dot(m0,l),dot(m1,l),dot(m2,l)); mat3 M=transpose(mat3(m0.xyz,m1.xyz,m2.xyz)); int f=int(aA.x+.5);
 vW=p; vUV=aA.yz; vN=normalize(M*FN[f]); vTU=normalize(M*FU[f]); vTV=normalize(M*FV[f]); vL=vec3(aX.yz,1.); vLay=aX.x; vF=aX.w; vC=aC; gl_Position=uVP*vec4(p,1.); }`;
  // INST: vF is emission (>0) or wet gloss (<0). SOFT: blended particles
  const fsMain = (inst, soft) => HEAD + LIT + `in ${X_(VARY, 'in')} uniform sampler2DArray uTex,uNrm; uniform vec4 uMat[${NT}]; ${OUT2}
${soft && Q > 0 ? 'uniform sampler2D uDepth;' : ''}
void main(){ vec2 uv=vUV; vec3 gn=normalize(vN); int li=int(vLay+.5); vec4 mt=uMat[li]; float ps=1.;
#if Q>=3
 ${inst ? '' : `vec2 gx=dFdx(vUV),gy=dFdy(vUV); float cd=length(uCam-vW); bool pm=mt.x>0.&&vF<.5&&cd<${Q === 4 ? '26.' : '16.'}; vec3 Vv=normalize(uCam-vW); if(pm){ vec3 vt=vec3(dot(Vv,vTU),-dot(Vv,vTV),max(dot(Vv,gn),.22)); const float N=${Q === 4 ? '28.' : '14.'}; float dp=mt.x*(1.-smoothstep(${Q === 4 ? '16.,26.' : '9.,16.'},cd)); vec2 st=vt.xy/vt.z*dp/N; float z=0.,h=1.-textureGrad(uNrm,vec3(fract(uv),vLay),gx,gy).b,ph=h; for(float i=0.;i<N;i++){ if(z>=h) break; uv-=st; z+=1./N; ph=h; h=1.-textureGrad(uNrm,vec3(fract(uv),vLay),gx,gy).b; } float a=h-z,b=ph-z+1./N; uv+=st*clamp(a/(a-b+1e-5),0.,1.);
#if Q==4
  vec3 lt=vec3(dot(uLDir,vTU),-dot(uLDir,vTV),max(dot(uLDir,gn),.15)); float hz=1.-h; for(float i=1.;i<8.;i++){ float k=i/8.; float hh=textureGrad(uNrm,vec3(fract(uv+lt.xy/lt.z*dp*k*(1.-hz)),vLay),gx,gy).b; ps=min(ps,1.-clamp((hh-hz-k*(1.-hz))*5.,0.,.75)); }
#endif
  uv=fract(uv); }`}
 ${inst ? 'vec4 t=texture(uTex,vec3(uv,vLay));' : 'vec4 t=textureGrad(uTex,vec3(uv,vLay),gx,gy);'}
#else
 vec4 t=texture(uTex,vec3(uv,vLay));
#endif
 ${soft ? 'if(t.a<.01) discard;' : 'if(t.a<.42) discard;'} vec3 a=pow(t.rgb,vec3(2.2))*pow(vC.rgb,vec3(2.2));
 ${Q < 2 ? (inst ? 'a*=.82;' : 'a*=.6;') : ''} ${inst ? '' : 'if(vLay==0.||vLay==7.||vLay==17.) a*=mix(vec3(.72,.9,.7),vec3(1.2,1.06,.86),ns(vW.xz*.06)*.7+ns(vW.xz*.35)*.3); if(vF==6.) a*=.86+.3*(1.-uv.y);'}
 vec3 n=gn; float ro=.8,hgt=.5; bool plant=${inst ? 'false' : 'vF==3.||vF==6.'}; if(!plant){ vec4 m=${inst || Q < 3 ? 'texture(uNrm,vec3(uv,vLay))' : 'textureGrad(uNrm,vec3(uv,vLay),gx,gy)'}; vec2 q=m.xy*2.-1.; n=normalize(vTU*q.x+vTV*q.y+gn*sqrt(max(.05,1.-dot(q,q)))); ro=m.a; hgt=m.b; }
 float f0=mt.w,refl=0.,ex=smoothstep(.9,1.,vL.x);
 ${inst ? 'float wetg=max(-vF,0.); ro=mix(ro,.12,wetg); f0=mix(f0,.05,wetg); refl=0.;' : `
 float up=max(gn.y,0.); if(uWet>.01&&ex>0.){ float wt=uWet*ex*(.45+.55*up)*(vF==1.?.6:1.); a*=mix(1.,.5,wt*mt.z); ro=mix(ro,ro*mix(.8,.45,up),wt); refl=wt*(plant?0.:.16)*up;
  if(up>.9&&vF<.5){ float pd=smoothstep(.62,.74,ns(vW.xz*.33)*.7+ns(vW.xz*1.3)*.3+uWet*.2-hgt*.08)*wt; if(pd>0.){ vec2 rn=rainN(vW.xz)*.22; n=normalize(mix(n,gn+vec3(rn.x,0,rn.y),pd)); a*=mix(1.,.6,pd); ro=mix(ro,.05,pd); refl=mix(refl,.95,pd); } } }
 if(uSnow>.01){ float sn=smoothstep(.0,.35,uSnow*1.25-.25+(hgt-.5)*.3)*ex*(plant?.55:smoothstep(.05,.4,n.y)*step(.5,gn.y)); a=mix(a,vec3(.78,.84,.92)*(.9+.12*ns(vW.xz*9.)),sn); ro=mix(ro,.6,sn); refl*=1.-sn; n=normalize(mix(n,gn,sn*.8)); }`}
 vec3 c=shade(a,n,gn,ro,f0,mt.y,vL.x,vL.y,vL.z,refl,vW,gl_FragCoord.xy); ${inst ? 'if(vF>0.) c+=a*vF*2.5;' : 'c-=a*uSunCol*(1.-ps)*max(dot(n,uLDir),0.)*.5*step(.5,vL.x)*(Q==4?1.:0.); c=max(c,vec3(0)); if(vF==2.&&t.r>.95) c+=a*5.;'}
 float al=vC.a; ${soft ? `al*=t.a; ${Q > 0 ? 'float sz=lz(texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r)-lz(gl_FragCoord.z); al*=clamp(sz*2.2,0.,1.);' : ''}` : ''}
 o=vec4(FIN(fog(c,vW)),al); g=vec4(oct(n),refl*(1.-smoothstep(30.,60.,length(vW-uCam))),vL.x); }`;
  const FS_SHADOW = HEAD + `in ${X_(VARY, 'in')} uniform sampler2DArray uTex; void main(){ if(texture(uTex,vec3(vUV,vLay)).a<.42) discard; }`;
  const FS_WATER = HEAD + LIT + (Q > 0 ? SSR + 'uniform sampler2D uRipT; uniform vec2 uPx;' : '') + `in ${X_(VARY, 'in')} out vec4 o;
float wv(vec2 p){ float w=1.+uWind*.8; return (ns(p*.55+uTime*vec2(.5,.32))*.55+ns(p*1.5-uTime*vec2(.42,.3))*.27+ns(p*3.6+uTime*vec2(.6,-.5))*.12${Q >= 2 ? '+ns(p*8.5-uTime*vec2(.7,.9))*.05' : ''})*w; }
void main(){ vec3 gn=normalize(vN),n=gn,V=uCam-vW; float dist=length(V); V/=dist; bool top=abs(gn.y)>.5; float fade=1./(1.+dist*.05),foam=0.,bl=0.; vec2 fd=vec2(0); bool flow=vF==5.; if(flow){ float a=vL.z*6.2831853; fd=vec2(cos(a),sin(a)); }
 if(top){ vec2 p=vW.xz; float e=.07,k; if(flow){ vec2 q=vec2(dot(p,fd),dot(p,vec2(-fd.y,fd.x))); q.x-=uTime*1.8; k=wv(q*1.6); n=vec3((k-wv(q*1.6+vec2(e*1.6,0)))/e,0,(k-wv(q*1.6+vec2(0,e*1.6)))/e); n=vec3(n.x*fd.x-n.z*fd.y,1./.4,n.x*fd.y+n.z*fd.x)*.4; foam=smoothstep(.62,.95,ns(q*vec2(2.,5.))*.6+ns(q*vec2(5.,11.))*.4+.05)*(.3+.7*ns(p*17.))*.4; }
  else { k=wv(p); n=vec3((k-wv(p+vec2(e,0)))/e*.27*fade,1.,(k-wv(p+vec2(0,e)))/e*.27*fade); }
#if Q>0
  n.xz+=rainN(p)*.3*fade; if(uRip.w>.5){ vec2 u=(p-uRip.xy)/uRip.z; if(all(greaterThan(u,vec2(.01)))&&all(lessThan(u,vec2(.99)))){ float s=1./float(textureSize(uRipT,0).x); vec4 rc=textureLod(uRipT,u,0.); vec2 gr=vec2(textureLod(uRipT,u-vec2(s,0),0.).r-textureLod(uRipT,u+vec2(s,0),0.).r,textureLod(uRipT,u-vec2(0,s),0.).r-textureLod(uRipT,u+vec2(0,s),0.).r); n.xz+=gr*3.2; foam+=smoothstep(.07,.3,abs(rc.r))*.45*ns(p*9.); bl=clamp(rc.b,0.,1.); } }
#endif
  n=normalize(n); }
 else { vec2 q=vec2(dot(vW.xz,abs(gn.zx)),vW.y); float s=ns(vec2(q.x*7.,q.y*1.1+uTime*3.4))*.6+ns(vec2(q.x*15.,q.y*2.5+uTime*5.))*.4; float e=ns(vec2(q.x*7.+.2,q.y*1.1+uTime*3.4))*.6+ns(vec2(q.x*15.+.4,q.y*2.5+uTime*5.))*.4; n=normalize(gn+vTU*(s-e)*2.); foam=smoothstep(.48,1.,s)*(.35+.65*ns(q*vec2(26.,9.)+vec2(0,uTime*9.)))*.6; }
 bool back=dot(gn,V)<0.; if(back) n=-n; float nv=max(dot(n,V),0.),f=.02+.98*pow(1.-nv,5.),sk=pow(vL.x,1.5),sh=shadowAt(vW,vec3(0,1,0),gl_FragCoord.xy)*step(.3,vL.x); vec3 sun=uSunCol*sh,r=reflect(-V,n); if(!back) r.y=abs(r.y);
#if Q>0
 vec2 uv=gl_FragCoord.xy*uPx; float z0=lz(gl_FragCoord.z); vec2 of=(n.xz-gn.xz)*.035*clamp(lz(textureLod(uDepth,uv,0.).r)-z0,0.,1.5)/max(z0*.25,1.); float zr=lz(textureLod(uDepth,uv+of,0.).r); if(zr<z0){ of=vec2(0); zr=lz(textureLod(uDepth,uv,0.).r); } vec3 rf=textureLod(uScene,uv+of,0.).rgb; float th=max(zr-z0,0.)*dist/z0;
 vec3 deep=vec3(.008,.07,.095)*(uAmb*1.9*sk+sun*.32)+vec3(1.,.5,.2)*pow(vL.y,2.)*.05; vec3 ab=mix(vec3(.3,.095,.07),vec3(.12,1.9,2.),bl); vec3 T=exp(-th*ab*(1.+bl*2.)); deep=mix(deep,vec3(.16,.003,.004)*(uAmb*sk+sun*.4),bl);
 if(uUnder>.5&&back){ float w=smoothstep(.62,.7,nv); vec3 c=mix(deep*1.3,rf*.95+sun*pow(max(dot(-V,uLDir),0.),60.)*.5,w); o=vec4(fog(c,vW),1.); return; }
 vec3 c=rf*T+deep*(1.-T); float sss=pow(max(dot(-V,normalize(uLDir+n*.4)),0.),3.); c+=vec3(.01,.12,.1)*sun*sss*.25*(1.-T.r)*(top?1.:.5);
 if(top&&!flow){ float sho=1.-smoothstep(.0,.5,th*nv); foam+=sho*smoothstep(.35,.75,ns(vW.xz*4.+uTime*.3)*.6+ns(vW.xz*9.-uTime*.4)*.4+sin(uTime*1.1+vW.x*.4+vW.z*.3)*.12)*.75; foam+=smoothstep(.55,1.,uWind)*smoothstep(.62,.85,ns(vW.xz*.7+uTime*.4)*.6+ns(vW.xz*4.)*.4)*.4; }
 vec4 s=(top&&uUnder<.5)?ssr(vW,r,ign(gl_FragCoord.xy)):vec4(0); vec3 re=mix(skyCol(r)*sk,s.rgb,s.a); c=mix(c,re,f); c=mix(c,vec3(.75,.8,.84)*(uAmb*sk+sun*.45+vec3(1.,.55,.25)*vL.y*vL.y*.6)*mix(vec3(1),vec3(.8,.12,.1),bl),clamp(foam,0.,1.)*.85);
 float nl=max(dot(n,uLDir),0.); c+=sun*min(ggx(n,V,nl,.07+dist*.0007,.02),40.)*(1.-uOver*.8); o=vec4(fog(c,vW),1.);
#else
 vec3 base=vec3(.012,.085,.12)*(uAmb*2.2+sun*.45)*sk+vec3(1.,.5,.2)*pow(vL.y,2.)*.12; vec3 c=mix(base,skyCol(r)*sk,f*.9)+sun*pow(max(dot(r,uLDir),0.),240.)*3.*sk; c=mix(c,vec3(.75,.8,.84)*(uAmb*sk+sun*.4),foam*.7); o=vec4(FIN(fog(c,vW)),uUnder>.5?.55:clamp(.62+f*.4+smoothstep(20.,90.,dist)*.3,0.,1.));
#endif
}`;
  const VS_FS = `#version 300 es
out vec2 q; uniform float uZ; void main(){ q=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.); gl_Position=vec4(q,uZ,1.); }`;
  const FS_LUT = HEAD + `in vec2 q; out vec4 o;
vec2 rsi(vec3 p,vec3 d,float r){ float b=dot(d,p),c=dot(p,p)-r*r,e=b*b-c; if(e<0.) return vec2(1e9,-1e9); e=sqrt(e); return vec2(-b-e,-b+e); }
vec3 atmo(vec3 d,vec3 s){ const float RE=6371e3,RA=6471e3; const vec3 bR=vec3(5.5e-6,13e-6,22.4e-6); const float bM=3.2e-6; vec3 p0=vec3(0,RE+900.,0); float L=rsi(p0,d,RA).y,st=L/14.; float mu=dot(d,s),pR=.0596831*(1.+mu*mu),g=.74,pM=.1193662*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5)); vec3 R=vec3(0),M=vec3(0); float oR=0.,oM=0.;
 for(int i=0;i<14;i++){ vec3 p=p0+d*st*(float(i)+.5); float h=length(p)-RE,a=exp(-h/8e3)*st,b=exp(-h/1.2e3)*st; oR+=a; oM+=b; float gs=rsi(p,s,RE).x; if(gs>0.&&gs<1e8) continue; float jl=rsi(p,s,RA).y/6.,jR=0.,jM=0.; for(int j=0;j<6;j++){ float hj=length(p+s*jl*(float(j)+.5))-RE; jR+=exp(-hj/8e3)*jl; jM+=exp(-hj/1.2e3)*jl; } vec3 T=exp(-(bM*(oM+jM)+bR*(oR+jR)+vec3(.65e-6,1.88e-6,.085e-6)*(oR+jR)*.6)); R+=a*T; M+=b*T; } return R*bR*pR+M*bM*pM; }
void main(){ vec2 uv=q*.5+.5; float y=uv.y*uv.y,a=(uv.x-.5)*6.2831853,r=sqrt(max(0.,1.-y*y)); vec3 d=vec3(cos(a)*r,y,sin(a)*r); vec3 c=atmo(d,uSunDir)*21.+atmo(d,-uSunDir)*.16*vec3(.8,.95,1.2)+vec3(.0028,.0045,.0105)*(1.2-y*.5);
 float lm=dot(c,vec3(.3,.59,.11)); c=max(mix(vec3(lm),c,1.28),vec3(0)); vec3 ov=(uAmb*.95+uSunCol*.06)*(.72+.38*y); c=mix(c,ov,uOver); c+=uFlash*vec3(.5,.56,.8)*(.5+.5*uOver); o=vec4(c,1.); }`;
  const FS_CLOUD = HEAD + LIT + `in vec2 q; uniform vec3 uR,uU,uF; out vec4 o; const float C0=170.,C1=300.;
float dn(vec3 p,bool hi){ float h=(p.y-C0)/(C1-C0); if(h<0.||h>1.) return 0.; vec2 u=p.xz+uDrift; float v=textureLod(uN3,vec3(u*.0016,.37+h*.12),0.).r*.64+textureLod(uN3,vec3(u*.00043,.71),0.).r*.36,t=mix(.68,.2,uCov); v-=h*h*.16*(1.-uOver*.6); float d=smoothstep(t,t+.3,v)*smoothstep(0.,.1,h)*smoothstep(1.,.6,h); if(d<=0.) return 0.; if(hi){ float e=textureLod(uN3,vec3(u*.011+uTime*.0012,p.y*.013),0.).g*.65+textureLod(uN3,vec3(u*.031,p.y*.034),0.).g*.35; d=clamp(d-(1.-d)*e*.95,0.,1.); } return d; }
void main(){ vec3 d=normalize(uF+uR*q.x+uU*q.y); o=vec4(0); if(d.y<.012) return; float t0=(C0-uCam.y)/d.y,t1=min((C1-uCam.y)/d.y,t0+650.); if(t0>4200.) return; const int N=${Q === 4 ? 64 : 34}; float st=(t1-t0)/float(N),t=t0+st*ign(gl_FragCoord.xy),T=1.; vec3 S_=vec3(0); float mu=dot(d,uLDir),ph=.35+.9*(1.-.62*.62)/pow(1.+.62*.62-1.24*mu,1.5)*.45+.1;
 for(int i=0;i<N;i++){ vec3 p=uCam+d*t; float k=dn(p,true); if(k>.004){ float od=0.,l=11.; for(int j=0;j<${Q === 4 ? 6 : 4};j++){ od+=dn(p+uLDir*l,j<2)*l; l*=1.75; } float h=(p.y-C0)/(C1-C0),be=exp(-od*.075)+.28*exp(-od*.018); be*=1.-.55*exp(-k*st*.12); vec3 L=uSunCol*be*ph*1.35+uAmb*(.62+.55*h)*(1.-uOver*.25)+uFlash*vec3(.9,1.,1.5)*.9; float a=1.-exp(-k*st*.055); S_+=T*a*L; T*=1.-a; if(T<.02) break; } t+=st; }
 float fa=1.-smoothstep(1300.,3900.,t0); vec3 hz=skyCol(vec3(d.x,.03,d.z)); float al=1.-T; S_=mix(hz*al,S_,fa*.85+.15); o=vec4(S_,al)*smoothstep(4200.,3000.,t0); }`;
  const FS_SKY = HEAD + LIT + `in vec2 q; uniform vec3 uR,uU,uF; ${Q >= 3 ? 'uniform sampler2D uCloud;' : ''} ${OUT2}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){ g=vec4(0,0,0,1); vec3 d=normalize(uF+uR*q.x+uU*q.y); if(uUnder>.5){o=vec4(FIN(deepC()),1.);return;}
 vec3 c=skyCol(d); float night=(1.-smoothstep(-.2,.04,uSunDir.y))*(1.-uOver),ca=0.; vec3 cl=vec3(0);
#if Q>=3
 vec2 cu=q*.5+.5,ce=1./vec2(textureSize(uCloud,0)); vec4 cv=texture(uCloud,cu)*.2; for(int i=0;i<4;i++){ float a=float(i)*1.5708+.6; cv+=(texture(uCloud,cu+vec2(cos(a),sin(a))*ce*1.1)*.12+texture(uCloud,cu+vec2(cos(a+.785),sin(a+.785))*ce*2.1)*.08); } cl=cv.rgb; ca=cv.a;
#else
 if(d.y>.015){
#if Q>0
  vec2 p=uCam.xz+d.xz/d.y*(215.-uCam.y); float a=cmap(p),b=cmap(p+uLDir.xz*28.); float n=textureLod(uN3,vec3((p+uDrift)*.011,.2),0.).g; a=clamp(a-(1.-a)*n*.8,0.,1.)*(1.-smoothstep(1200.,3600.,length(p-uCam.xz))); cl=(uAmb*(1.05-.3*a)+uSunCol*(.5-.38*b)*(1.+.8*pow(max(dot(d,uLDir),0.),12.))+uFlash*vec3(.8,.9,1.4))*a; ca=a*.96;
#else
  vec2 p=d.xz/d.y*3.2+uTime*.02+uCam.xz*.006; float n=ns(p*.5)*.5+ns(p)*.28+ns(p*2.3)*.14+ns(p*5.)*.08; float t=mix(.62,.2,uCov),a=smoothstep(t,t+.24,n)*smoothstep(.015,.2,d.y)*.88; cl=(uAmb*1.25+uSunCol*.3+uFlash*.6)*(1.12-.4*smoothstep(.55,.9,n))*a; ca=a;
#endif
 }
#endif
 if(d.y>0.&&night>.01){ vec3 k=floor(d*190.); float s=h3(k); vec3 l=fract(d*190.)-.5; vec3 st=vec3(step(.9962,s)*smoothstep(.42,.05,length(l))*(.55+.45*sin(uTime*3.+s*900.)))*mix(vec3(1.,.8,.62),vec3(.7,.85,1.3),fract(s*77.));
#if Q>=2
  float bd=abs(dot(d,normalize(vec3(.5,.35,-.75)))); vec2 mp=vec2(atan(d.z,d.x)*3.,d.y*4.); st+=vec3(.55,.6,.95)*.05*smoothstep(.45,0.,bd)*(.25+ns(mp*3.)*ns(mp*7.)*2.2);
#endif
  c+=st*night*smoothstep(0.,.2,d.y)*1.2; }
 float s=dot(d,uSunDir),hz=smoothstep(-.02,.012,d.y); vec3 sc=uSunCol/max(max(uSunCol.r,uSunCol.g),.001); float day=smoothstep(-.12,.02,uSunDir.y)*(1.-uOver);
 c+=(smoothstep(.99968,.99982,s)*${Q > 0 ? '70.' : '9.'}*hz+pow(max(s,0.),900.)*1.2+pow(max(s,0.),60.)*.05)*day*max(sc,vec3(.2,.08,.02))*pow(1.-ca,3.);
 float m=dot(d,-uSunDir); if(m>.99){ vec3 a=normalize(cross(uSunDir,vec3(0,0,1))),b=cross(a,uSunDir); vec2 mp=vec2(dot(d,a),dot(d,b))/.036; float r=length(mp); float cr=ns(mp*2.2+4.)*.5+ns(mp*6.)*.3+ns(mp*15.)*.2; c+=night*vec3(.95,.97,1.)*(smoothstep(1.,.95,r)*(.35+1.1*smoothstep(.25,.65,cr))*sqrt(max(0.,1.-r*r*.7))*1.5+pow(max(m,0.),1500.)*.1); }
 c=c*(1.-ca)+cl; o=vec4(FIN(c),1.); }`;
  const VS_COAT = HEAD + `layout(location=0) in vec3 aPos; layout(location=1) in vec2 aA; layout(location=2) in vec3 aC; layout(location=3) in vec2 aL; uniform mat4 uVP; out vec3 vW,vC; out vec2 vL; out float vAm; flat out int vFc; ${FACES}
void main(){ int f=int(aA.x+.5); vW=aPos+FN[f]*.012; vC=aC; vL=aL; vAm=aA.y; vFc=f; gl_Position=uVP*vec4(vW,1.); }`;
  const FS_COAT = HEAD + LIT + `in vec3 vW,vC; in vec2 vL; in float vAm; flat in int vFc; ${OUT2} ${FACES}
float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float sat(vec2 p,float am){ float m=-1.; for(int k=0;k<${Q >= 2 ? 3 : 1};k++){ float sc=5.+float(k)*6.; vec2 q=p*sc,i=floor(q); float r=h2(i+float(k)*17.); if(r<.34+am*.35){ vec2 c=i+.25+.5*vec2(h2(i+3.3),h2(i+8.1)); vec2 d=(q-c)*vec2(1.,.72+.5*r); m=max(m,(.12+.3*fract(r*37.))*smoothstep(.02,.3,am)-length(d)); } } return m*.5; }
float ht(vec3 p,bool wall,bool bld){ vec3 q=wall?vec3(p.x*5.2,p.y*1.15+uTime*.05,p.z*5.2):p*2.6; float h=vAm-(n3(q)*.6+n3(q*2.7+5.)*.24+n3(q*7.1)*.09*float(Q>0)+.05); if(bld&&Q>0){ vec3 N=abs(FN[vFc]); vec2 u=N.y>.5?p.xz:N.x>.5?p.zy:p.xy; h=max(h,sat(u,vAm)); } return h; }
void main(){ vec3 n=FN[vFc],U=FU[vFc],V=FV[vFc]; bool wall=abs(n.y)<.5,bld=vC.r>vC.g*8.&&vC.r<.6; float h=ht(vW,wall,bld); if(h<=0.) discard; float e=.018,hx=ht(vW+U*e,wall,bld),hy=ht(vW+V*e,wall,bld); float k=.4*(1.-smoothstep(.0,.22,h))+.05; vec3 nn=normalize(n+(U*(h-hx)+V*(h-hy))/e*k); vec3 a=pow(vC,vec3(2.2)); float ro=.16,rf=.35,al=smoothstep(0.,.035,h)*.95;
 if(bld){ float fr=smoothstep(.1,.42,vAm),th=smoothstep(0.,.42,h); a=mix(vec3(.21,.0045,.005),vec3(.036,.0006,.001),th); a=mix(vec3(.05,.011,.007)*(.7+.6*n3(vW*18.)),a,fr); float rim=1.-smoothstep(.0,.03,h); a*=1.-rim*.45; ro=mix(.62,.09+.1*n3(vW*9.),fr); rf=fr*(.25+.5*th); al=mix(.86,.985,th)*smoothstep(0.,.018,h); nn=normalize(nn+(n3(vW*26.)-.5)*.06*U); }
 vec3 c=shade(a,nn,n,ro,.045,0.,vL.x,vL.y,1.,Q>1?rf:0.,vW,gl_FragCoord.xy); o=vec4(FIN(fog(c,vW)),al); g=vec4(oct(nn),rf,al); }`;
  const VS_RAIN = HEAD + `uniform mat4 uVP; uniform sampler2D uMap; uniform float uMode; uniform float uAmt; out vec2 vU; out float vA; out vec3 vW; flat out float vM;
void main(){ float id=float(gl_InstanceID); vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vec4 h=vec4(h2(vec2(id,1.7)),h2(vec2(id,9.1)),h2(vec2(id,4.4)),h2(vec2(id,6.6))); vU=c*2.-1.; vM=uMode; vec3 p; float B=uMode>1.5?36.:30.; vA=1.;
 if(uMode<1.5){ bool sn=uMode>.5; float sp=sn?1.5+h.w:19.+h.w*7.; float y=mod(h.y*24.-uTime*sp-uCam.y,24.)-8.; vec3 wd=sn?vec3(.7,0,.4)*uWind*1.5:vec3(5.5,0,3.)*uWind; p.y=uCam.y+y; vec2 b=h.xz*B; if(sn) b+=vec2(sin(uTime*.9+id),cos(uTime*.7+id*1.3))*.5+wd.xz*uTime; else b-=wd.xz*(y/sp); p.xz=uCam.xz+mod(b-uCam.xz,B)-B*.5; vec4 m=textureLod(uMap,p.xz/320.,0.); float top=max(m.r*255.,m.g>0.?m.g*255.-1.+m.b:0.); if(p.y<top||h.w>uAmt*1.02) p.y=-999.; vec3 v=normalize(sn?vec3(0,1,0):vec3(-wd.x/sp,1.,-wd.z/sp)),to=normalize(uCam-p),s=normalize(cross(v,to)); float d=length(uCam-p); if(sn){ vec3 u2=cross(to,s); p+=(s*vU.x+u2*vU.y)*(.022+.02*h.w); vA=.9; } else { p+=s*vU.x*(.006+d*.0006)+v*vU.y*(.34+.22*h.w); vA=.34; } vA*=smoothstep(.4,1.6,d)*(1.-smoothstep(B*.36,B*.5,length(p.xz-uCam.xz))); }
 else { float t=uTime*2.6+h.w*7.,k=floor(t),f=fract(t); vec2 b=vec2(h2(vec2(id,k*1.31)),h2(vec2(id+.5,k*2.17)))*B; p.xz=uCam.xz+mod(b-uCam.xz,B)-B*.5; vec4 m=textureLod(uMap,p.xz/320.,0.); bool wa=m.g>0.; p.y=max(m.r*255.,wa?m.g*255.-1.+m.b:0.)+.02; if(h.x>uAmt||abs(p.y-uCam.y)>14.) p.y=-999.; vec3 to=normalize(vec3(uCam.x-p.x,0,uCam.z-p.z)),s=vec3(-to.z,0,to.x); p+=s*vU.x*(.03+.07*f)+vec3(0,1,0)*(c.y*(.04+.09*sin(f*3.14))); vA=(1.-f)*.6; }
 vW=p; gl_Position=uVP*vec4(p,1.); }`;
  const FS_RAIN = HEAD + LIT + `in vec2 vU; in float vA; in vec3 vW; flat in float vM; out vec4 o; void main(){ float a=vA; if(vM<.5) a*=(1.-abs(vU.x))*(1.-vU.y*vU.y); else if(vM<1.5) a*=smoothstep(1.,.4,length(vU)); else { float r=abs(vU.x); a*=smoothstep(.5,.0,abs(r-.3-.5*(vU.y*.5+.5)))*(1.-vU.y*.5-.5+.2); } vec3 c=vM>.5&&vM<1.5?uAmb*1.1+uSunCol*.25:uAmb*.95+uSunCol*.12+uFlash*.5; c+=vec3(1.,.55,.25)*uHeld.w*.4/(1.+dot(uCam-vW,uCam-vW)*.3); o=vec4(FIN(c),a); }`;
  const FS_RIP = HEAD + `in vec2 q; out vec4 o; uniform sampler2D uPrev,uMap; uniform vec2 uShift; uniform vec4 uD[16]; uniform float uB[16]; uniform int uDn;
bool wet(vec2 u){ return textureLod(uMap,(uRip.xy+u*uRip.z)/320.,0.).g>0.; }
void main(){ vec2 uv=q*.5+.5; o=vec4(0); if(!wet(uv)) return; vec2 p=uv+uShift; if(any(lessThan(p,vec2(0)))||any(greaterThan(p,vec2(1)))) return; float s=1./float(textureSize(uPrev,0).x); vec4 c=textureLod(uPrev,p,0.); float sum=0.,bs=0.; vec2 k[4]=vec2[4](vec2(s,0),vec2(-s,0),vec2(0,s),vec2(0,-s)); for(int i=0;i<4;i++){ vec4 t=wet(uv+k[i])?textureLod(uPrev,p+k[i],0.):c; sum+=t.r; bs+=t.b; }
 float h=(2.*c.r-c.g+.42*(sum-4.*c.r)); h=mix(h,sum*.25,.012)*.9935; float b=mix(c.b,bs*.25,.35)*.9988; vec2 w=uRip.xy+uv*uRip.z; for(int i=0;i<uDn;i++){ vec2 d=w-uD[i].xy; float g=exp(-dot(d,d)/(uD[i].z*uD[i].z)); h-=uD[i].w*g; b+=uB[i]*g; } vec2 e=smoothstep(vec2(0),vec2(.05),uv)*smoothstep(vec2(1),vec2(.95),uv); o=vec4(clamp(h,-.6,.6)*mix(.9,1.,e.x*e.y),c.r,min(b,1.2),1.); }`;
  // half resolution: rgb = sun shafts, a = ambient occlusion
  const FS_HALF = HEAD + `in vec2 q; out vec4 o; uniform sampler2D uDepth; uniform sampler2DArray uShRaw; uniform vec3 uR,uU,uF; uniform vec2 uTan; uniform float uVolS;
vec3 vp(vec2 uv){ return vec3((uv*2.-1.)*uTan,1.)*lz(textureLod(uDepth,uv,0.).r); }
float occ(vec3 w){ vec4 p=uSh[0]*vec4(w,1.); float l=0.; if(max(abs(p.x),abs(p.y))>.97){ p=uSh[1]*vec4(w,1.); l=1.; if(max(abs(p.x),abs(p.y))>.98) return 1.; } vec3 c=p.xyz*.5+.5; return step(c.z-.0006,textureLod(uShRaw,vec3(c.xy,l),0.).r); }
void main(){ vec2 uv=q*.5+.5; ivec2 ip=ivec2(gl_FragCoord.xy)&3; int bi=ip.x+ip.y*4; int by[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); float j=(float(by[bi])+.5)/16.; vec3 P=vp(uv); float ao=1.;
 if(P.z<140.){ vec2 e=vec2(1)/vec2(textureSize(uDepth,0)); vec3 a=vp(uv+vec2(e.x,0))-P,b=P-vp(uv-vec2(e.x,0)),c=vp(uv+vec2(0,e.y))-P,d=P-vp(uv-vec2(0,e.y)); vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d)); if(n.z>0.) n=-n; const int N=${[0, 0, 10, 16, 28][Q]}; float R=1.1,s=0.; for(int i=0;i<N;i++){ float k=(float(i)+j)/float(N),t=float(i)*2.399963+j*6.2831853; vec2 o2=vec2(cos(t),sin(t))*k*R/P.z/uTan*.5; vec3 v=vp(uv+o2)-P; float vv=dot(v,v); s+=max(dot(v,n)-.02-P.z*.0012,0.)/(vv+.05)*smoothstep(R*R*1.6,0.,vv); } ao=clamp(1.-s*2.1/float(N),0.,1.); ao=mix(ao,1.,smoothstep(70.,140.,P.z)); }
 vec3 V=vec3(0);
#if Q>=2
 if(uVolS>0.&&uShOn>.5){ vec3 r=uF+uR*q.x+uU*q.y; float rl=length(r),L=min(P.z*rl,${Q === 4 ? '95.' : '75.'}); r/=rl; const int N=${[0, 0, 12, 20, 36][Q]}; float st=L/float(N),s=0.; for(int i=0;i<N;i++){ vec3 w=uCam+r*st*(float(i)+j); s+=occ(w)*exp(-max(w.y-30.,0.)*.03); } float mu=dot(r,uLDir),g=.58; float ph=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.075+.035; V=uSunCol*(uUnder>.5?vec3(.12,.6,.7):vec3(1.))*s*st*ph*uVolS; }
#endif
 o=vec4(V,ao); }`;
  const FS_BLUR = HEAD + `in vec2 q; out vec4 o; uniform sampler2D uHalf,uDepth; void main(){ vec2 uv=q*.5+.5,e=1./vec2(textureSize(uHalf,0)); float z=lz(textureLod(uDepth,uv,0.).r),W=0.; vec4 s=vec4(0); for(int x=0;x<4;x++)for(int y=0;y<4;y++){ vec2 u=uv+(vec2(x,y)-1.5)*e; float k=exp(-abs(lz(textureLod(uDepth,u,0.).r)-z)*9./(1.+z*.25))+1e-4; s+=textureLod(uHalf,u,0.)*k; W+=k; } o=s/W; }`;
  const FS_RES = HEAD + LIT + SSR + `in vec2 q; out vec4 o; uniform sampler2D uG,uHalf; uniform vec3 uR,uU,uF;
void main(){ ivec2 ip=ivec2(gl_FragCoord.xy); vec3 c=texelFetch(uScene,ip,0).rgb;
#if Q>=2
 float ao=textureLod(uHalf,q*.5+.5,0.).a; vec4 G=texelFetch(uG,ip,0); float d=texelFetch(uDepth,ip,0).r; if(d<.99995) c*=mix(ao,1.,clamp(dot(c,vec3(.3))-.4,0.,.6));
 if(G.z>.03&&d<.99995&&uUnder<.5){ vec3 r0=uF+uR*q.x+uU*q.y,w=uCam+r0*lz(d),V=-normalize(r0),n=unoct(G.xy); float nv=max(dot(n,V),0.),F=(.035+.965*pow(1.-nv,5.))*G.z; if(F>.004){ vec3 r=reflect(-V,n); vec4 s=ssr(w+n*.03,r,ign(gl_FragCoord.xy)); vec3 sk=skyCol(vec3(r.x,abs(r.y),r.z))*pow(G.a,2.); c+=mix(sk,s.rgb,s.a)*F; } }
#endif
 o=vec4(c,1.); }`;
  const FS_DOWN = HEAD + `in vec2 q; out vec4 o; uniform sampler2D uSrc; uniform float uFirst; vec3 T(vec2 u){ vec3 c=textureLod(uSrc,u,0.).rgb; if(uFirst>.5){ c=min(c,vec3(60.)); float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.4,l*uExp); } return c; } void main(){ vec2 u=q*.5+.5,e=1./vec2(textureSize(uSrc,0)); vec3 c=T(u)*4.; c+=T(u+e)+T(u-e)+T(u+vec2(e.x,-e.y))+T(u-vec2(e.x,-e.y)); o=vec4(c/8.,1.); }`;
  const FS_UP = HEAD + `in vec2 q; out vec4 o; uniform sampler2D uSrc; void main(){ vec2 u=q*.5+.5,e=1./vec2(textureSize(uSrc,0)); vec3 c=vec3(0); for(int x=-1;x<2;x++)for(int y=-1;y<2;y++) c+=textureLod(uSrc,u+vec2(x,y)*e,0.).rgb*float((2-abs(x))*(2-abs(y))); o=vec4(c/16.*.82,1.); }`;
  const FS_FINAL = HEAD + LIT + `in vec2 q; out vec4 o; uniform sampler2D uScene,uBloom,uHalf,uDepth; uniform vec4 uSunS; uniform float uLens,uGore,uAsp;
float drops(vec2 p,out vec2 of){ of=vec2(0); float m=0.; for(int k=0;k<2;k++){ float sc=5.+float(k)*6.; vec2 u=p*sc+float(k)*3.7,i=floor(u); float h=h2(i),t=uTime*(.12+.1*h)+h*9.; vec2 c=.5+.28*vec2(h2(i+floor(t))-.5,.6-fract(t)*1.2),d=(fract(u)-c)*vec2(1.,.75); float r=(.09+.12*h)*smoothstep(1.,.75,fract(t))*step(h2(i+floor(t)+5.),.55),s=smoothstep(r,r*.55,length(d)); of+=d*s*-1.; m=max(m,s); } return m; }
void main(){ vec2 uv=q*.5+.5; if(uUnder>.5) uv+=vec2(sin(uv.y*22.+uTime*1.9),cos(uv.x*18.+uTime*1.6))*.0022; float dm=0.;
#if Q>=3
 if(uLens>.01){ vec2 of; dm=drops(vec2(uv.x*uAsp,uv.y),of)*uLens; uv+=of*.16*uLens; }
#endif
 vec3 c=textureLod(uScene,uv,0.).rgb;
#if Q>=2
 c+=textureLod(uHalf,uv,0.).rgb;
#endif
 vec3 b=textureLod(uBloom,uv,0.).rgb; c+=b*.11;
#if Q>=3
 if(uSunS.z>0.){ float vis=0.; for(int i=0;i<8;i++){ float a=float(i)*.785; vis+=step(.99995,textureLod(uDepth,uSunS.xy+vec2(cos(a)/uAsp,sin(a))*.012,0.).r); } vis*=uSunS.z/8.; vec2 sp=uSunS.xy; vec3 fl=vec3(0); vec2 v=vec2(.5)-sp; for(int i=1;i<6;i++){ vec2 p=sp+v*(.45*float(i)+.1); vec2 d=(uv-p)*vec2(uAsp,1.); float R=.018+.018*float((i*7)%4),l=length(d); fl+=(smoothstep(R,R*.86,l)*.35+smoothstep(R,R*.96,l)*smoothstep(R*.9,R,l)*.8)*mix(vec3(1.,.5,.25),vec3(.3,.6,1.),float(i)/5.)*.05; } vec2 d=(uv-sp)*vec2(uAsp,1.); fl+=vec3(1.,.75,.5)*exp(-abs(d.y)*90.)*exp(-abs(d.x)*3.2)*.05+vec3(1.,.8,.55)*.012*exp(-length(d)*5.); c+=fl*vis*uSunCol; }
#endif
 if(uGore>.01){ vec2 p=vec2(uv.x*uAsp,uv.y)*vec2(1.,1.); float e=length(q*vec2(.85,.95)),n=ns(p*7.+31.)*.55+ns(p*17.)*.3+ns(p*41.)*.15; float m=smoothstep(.62,.68,n*.62+e*.3+uGore*.12-.04)*smoothstep(0.,.3,uGore); c=mix(c,vec3(.1,.0015,.002)*(.2+dot(uAmb,vec3(.33))),m*.88); }
 c=aces(c*(1.-dm*.08)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.09); c=mix(c,c*c*(3.-2.*c),.18); c*=1.-dot(q,q)*${Q >= 2 ? '.09' : '.05'}; c+=(h2(gl_FragCoord.xy+fract(uTime)*61.)-.5)/200.; o=vec4(c,dot(c,vec3(.3,.59,.11))); }`;
  const FS_FXAA = HEAD + `in vec2 q; out vec4 o; uniform sampler2D uSrc; uniform vec2 uPx; uniform float uSharp; vec4 T(vec2 u){ return textureLod(uSrc,u,0.); }
void main(){ vec2 u=q*.5+.5; vec4 m=T(u); float nw=T(u+vec2(-1,-1)*uPx).a,ne=T(u+vec2(1,-1)*uPx).a,sw=T(u+vec2(-1,1)*uPx).a,se=T(u+uPx).a,a=min(m.a,min(min(nw,ne),min(sw,se))),b=max(m.a,max(max(nw,ne),max(sw,se))); vec3 c=m.rgb; if(b-a>max(.035,b*.11)){ vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se)); float r=max((nw+ne+sw+se)*.03125,.0078),k=1./(min(abs(d.x),abs(d.y))+r); d=clamp(d*k,-8.,8.)*uPx; vec4 A=.5*(T(u+d*(1./3.-.5))+T(u+d*(2./3.-.5))),B=A*.5+.25*(T(u-d*.5)+T(u+d*.5)); c=(B.a<a||B.a>b)?A.rgb:B.rgb; } else if(uSharp>0.){ vec3 s=T(u+vec2(uPx.x,0)).rgb+T(u-vec2(uPx.x,0)).rgb+T(u+vec2(0,uPx.y)).rgb+T(u-vec2(0,uPx.y)).rgb; c=clamp(c+(c-s*.25)*uSharp,0.,1.); } o=vec4(c,1.); }`;
  const R = { world: [vsWorld(false), fsMain(false, false)], worldS: [vsWorld(false), FS_SHADOW], inst: [VS_INST, fsMain(true, false)], soft: [VS_INST, fsMain(true, true)], instS: [VS_INST, FS_SHADOW], water: [vsWorld(true), FS_WATER], sky: [VS_FS, FS_SKY], coat: [VS_COAT, FS_COAT], rain: [VS_RAIN, FS_RAIN] };
  if (Q > 0) Object.assign(R, { lut: [VS_FS, FS_LUT], rip: [VS_FS, FS_RIP], res: [VS_FS, FS_RES], down: [VS_FS, FS_DOWN], up: [VS_FS, FS_UP], final: [VS_FS, FS_FINAL], fxaa: [VS_FS, FS_FXAA] });
  if (Q > 1) Object.assign(R, { half: [VS_FS, FS_HALF], blur: [VS_FS, FS_BLUR] }); if (Q > 2) R.cloud = [VS_FS, FS_CLOUD];
  return R;
}
