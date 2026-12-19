// «Tutun yozgan ism» — WebGL2 shaderlari. Ranglar oldindan alfaga ko'paytirilgan (premultiplied).

/** To'rtburchak: dunyo birligidagi quti, qatlam chuqurligi (cam.z), siljish va burilish bilan */
export const QUAD_VS = `#version 300 es
layout(location=0)in vec2 q;uniform vec4 box,view,cam;uniform vec3 rot;uniform float tilt;out vec2 uv;out vec2 w;
void main(){uv=q;w=box.xy+q*box.zw;vec2 p=w;if(rot.z!=0.){vec2 d=p-rot.xy;float c=cos(rot.z),s=sin(rot.z);p=rot.xy+vec2(c*d.x-s*d.y,s*d.x+c*d.y);}
p+=(cam.z-1.)*(p-cam.xy);p.x+=cam.w;p.y+=tilt;vec2 n=(p-view.xy)/view.zw;gl_Position=vec4(n.x*2.-1.,1.-n.y*2.,0,1);}`;

const HEAD = '#version 300 es\nprecision highp float;in vec2 uv;in vec2 w;out vec4 o;uniform float t;';

export const IMG_FS = `${HEAD}uniform sampler2D a;uniform float al;void main(){o=texture(a,uv)*al;}`;

/** Osmon davomi: rasmning eng tepa qismi ag'darib takrorlanadi va yuqoriga qorayadi */
export const SKY_FS = `${HEAD}uniform sampler2D a;uniform vec4 src;void main(){vec3 c=texture(a,vec2(uv.x,mix(src.x,src.y,uv.y))).rgb;o=vec4(c*mix(src.z,src.w,uv.y),1.);}`;

/** Uy chiroqlari: har deraza o'z vaqtida, oxirida gulchiroq va qordagi nur */
export const LIT_FS = `${HEAD}uniform sampler2D a;uniform float on[6];uniform vec2 pos[5];
void main(){float m=on[5];for(int i=0;i<5;i++)m=max(m,on[i]*smoothstep(62.,26.,distance(w,pos[i])));o=texture(a,uv)*m;}`;

/** Ism: a — harf niqobi, b — (oqish vaqti, porlash). Yangi tutun to'zg'iydi, keyin harfga quyuqlashadi; gone — tarqab ketish */
export const NAME_FS = `${HEAD}uniform sampler2D a,b,nz;uniform float h,gone;uniform vec2 sz;
void main(){vec2 p=uv*sz;float tm=texture(b,uv).r,age=h-tm;
vec4 n=texture(nz,p/430.+vec2(-t*.035,t*.022)),n2=texture(nz,p/170.+vec2(t*.05,t*.07)+.37);
float y=exp(-max(age,0.)*8.5);
vec2 d=(n.xy-.5)*(y*98.+7.+gone*190.)+(n2.zw-.5)*(y*46.+5.+gone*70.);d.y+=y*14.+gone*70.;
float tm2=texture(b,uv+d/sz).r;age=h-max(tm,tm2);
float on=smoothstep(-.005,.075,age);
float m=texture(a,uv+d*.55/sz).r,m2=texture(a,uv+d/sz).r;
vec4 g4=texture(b,uv+d*1.2/sz);float g=g4.g;
float soft=smoothstep(.06,.95,g)*(.45+.75*n2.y);
float form=smoothstep(.03,.24,age)*(1.-smoothstep(.0,.45,gone));
float body=mix(soft*.8+m2*.12,mix(m2*.8,m,smoothstep(.12,.34,age)),form)*on*(.82+.30*n2.x);
float curl=smoothstep(.34,.74,n.z*.6+n2.y*.4);
float halo=g*(.30+.55*curl)*(.62+y*1.5)*on;
float A=clamp(body+halo*(1.-body*.8),0.,.985);
A*=(1.-smoothstep(.35,1.,gone))*smoothstep(gone*1.5-.45,gone*1.5-.05,.15+n2.y*.5+n.w*.5);
vec3 c=mix(vec3(.96,.76,.78),vec3(1.,.965,.905),clamp(body*1.15+g*.35,0.,1.));
o=vec4(c*A,A);}`;

/** Sarlavha so'zi: chapdan o'ngga yumshoq paydo bo'ladi */
export const WORD_FS = `${HEAD}uniform sampler2D a;uniform float k,al;uniform vec4 src;
void main(){float r=smoothstep(uv.x*.72,uv.x*.72+.28,k);o=texture(a,src.xy+uv*src.zw)*r*al;}`;

/** Qog'oz doni va vinyetka */
export const PAPER_FS = `${HEAD}uniform sampler2D nz;uniform vec2 px;
void main(){vec2 u=uv-.5;float v=clamp((dot(u*u,vec2(1.7,1.5))-.18)*.42,0.,.24);
float n=texture(nz,gl_FragCoord.xy/px.x*3.1).r-.5;float f=fract(sin(dot(floor(gl_FragCoord.xy/px.y),vec2(12.98,78.23)))*43758.5)-.5;
float g=n*.10+f*.075;float A=clamp(v+abs(g)*.62,0.,1.);o=vec4(vec3(g>0.?abs(g)*.62:0.)*vec3(1.,.95,.9),A);}`;

/** Tutun lentasi. p: x, y, yo'l bo'ylab masofa, ko'ndalang; s: kenglik, boshigacha masofa, chetga yaqinlik */
export const RIBBON_VS = `#version 300 es
layout(location=0)in vec4 p;layout(location=1)in vec3 s;uniform vec4 view;uniform float tilt;out vec4 q;out vec3 k;
void main(){q=p;k=s;vec2 n=(p.xy+vec2(0.,tilt)-view.xy)/view.zw;gl_Position=vec4(n.x*2.-1.,1.-n.y*2.,0,1);}`;
export const RIBBON_FS = `#version 300 es
precision highp float;in vec4 q;in vec3 k;out vec4 o;uniform sampler2D nz;uniform float t,al;uniform vec2 tail;
void main(){float l=q.z,v=q.w*2.7,w=k.x;vec2 c=vec2(l,q.w*w*2.7);
vec2 f=vec2(l*.42,c.y);
vec4 n=texture(nz,f/430.+vec2(-t*.11,t*.012)),n2=texture(nz,f/170.+vec2(-t*.22,-t*.03)+.2),n3=texture(nz,c/110.+vec2(-t*.42,t*.06));
float young=exp(-max(k.y,0.)/150.);
float vv=v+(n.x-.5)*2.1+(n2.y-.5)*(.75+young*1.2)+(n3.z-.5)*(.22+young*1.3);
float d=exp(-vv*vv*.80);
float str=.62+.62*smoothstep(.28,.74,n2.x*.6+n.y*.4);
float edge=1.-smoothstep(.45,1.,abs(k.z));
float head=smoothstep(-6.,95.,k.y+(n2.z-.5)*130.);
float base=smoothstep(0.,26.,l+6.)*(1.-smoothstep(tail.x,tail.y,l));
float A=clamp(d*str*edge*head*base*.92,0.,.93)*al;
float lt=clamp(.5-vv*.34+(n3.x-.5)*.9,0.,1.);
vec3 col=mix(vec3(.90,.66,.72),vec3(1.,.955,.895),lt*.75+d*.28);o=vec4(min(col,1.)*A,A);}`;

/** Qor: bitta chizishda, joyi vaqtdan hisoblanadi */
export const SNOW_VS = `#version 300 es
layout(location=0)in vec4 r;uniform vec4 view;uniform float t,z,px,tilt;out float a,bl;
void main(){float d=r.z*r.z*r.z;float sp=mix(34.,150.,d)+20.*r.w;float H=view.w+80.;vec2 p;
p.x=mod(r.x*(view.z+160.)+sin(t*(.35+r.w*.6)+r.y*30.)*mix(10.,34.,d)-t*mix(6.,20.,d),view.z+160.)-80.;p.y=mod(r.y*H+t*sp+tilt*mix(.7,1.3,d),H)-40.;
vec2 c=view.zw*vec2(.5,.62);p=c+(p-c)*(1.+(z-1.)*mix(.15,1.5,d));
gl_Position=vec4(p.x/view.z*2.-1.,1.-p.y/view.w*2.,0,1);float s=r.z<.86?mix(3.,8.,r.z):mix(12.,30.,(r.z-.86)/.14);gl_PointSize=max(1.5,s*px);bl=r.z<.86?.35:1.;a=r.z<.86?mix(.55,.95,r.w):.30;}`;
export const SNOW_FS = `#version 300 es
precision mediump float;in float a,bl;out vec4 o;
void main(){float d=length(gl_PointCoord-.5)*2.;float A=a*(1.-smoothstep(1.-bl*.95,1.,d));o=vec4(vec3(1.,.965,.935)*A,A);}`;

/** Miltillovchi yulduzlar (osmonga ko'tarilganda) */
export const STAR_VS = `#version 300 es
layout(location=0)in vec4 r;uniform vec4 view;uniform float t,px,tilt,al;out float a;
void main(){vec2 p=vec2(r.x*1080.,-1500.+r.y*1750.+tilt);vec2 n=(p-view.xy)/view.zw;gl_Position=vec4(n.x*2.-1.,1.-n.y*2.,0,1);
float tw=.5+.5*sin(t*(.7+r.w*2.1)+r.z*40.);a=al*mix(.15,1.,tw*tw)*mix(.5,1.,r.w);gl_PointSize=mix(9.,26.,r.z*r.z*r.z)*px;}`;
export const STAR_FS = `#version 300 es
precision mediump float;in float a;out vec4 o;
void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float d=length(p);float c=exp(-d*d*26.)+.35*exp(-d*d*5.)*(1.-d)+.30*max(0.,1.-d)*exp(-min(p.x,p.y)*26.);float A=clamp(c*a,0.,1.)*step(d,1.);o=vec4(vec3(1.,.93,.80)*A,A*.6);}`;
