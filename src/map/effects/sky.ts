import * as T from "three";
export function sky() {
  const shader = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      sun: { value: new T.Vector3() },
      light: { value: 0 },
      cloud: { value: 0 },
      haze: { value: new T.Color() },
      time: { value: 0 },
    },
    vertexShader: `varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
 varying vec3 dir;uniform vec3 sun,haze;uniform float light,cloud,time;
 float hash(vec2 p){return fract(sin(dot(p,vec2(123.4,345.65)))*4375.32);}
 float noise(vec2 p){
 vec2 a=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);}
 void main(){
 vec3 d=normalize(dir);float h=max(d.y,0.);
 float dusk=exp(-abs(sun.y)*6.);
 vec3 sky=mix(haze,mix(vec3(.006,.014,.052),vec3(.07,.28,.58),light),1.-exp(-h*4.5));
 float glow=max(dot(sun,d),0.);
 sky+=vec3(1.,.34,.1)*dusk*pow(glow,6.)+vec3(1.,.74,.35)*(pow(glow,350.)+3.*smoothstep(.99985,.99995,glow));
 vec2 p=d.xz/(h+.028)*.5+time;
 float n=0.,a=.55;
 for(int i=0;i<6;i++){n+=noise(p)*a;p=p*2.18+13.4;a*=.5;}
 float cover=smoothstep(.72-cloud*.55,.95-cloud*.55,n)*smoothstep(0.,.07,h);
 sky=mix(sky,mix(haze,vec3(.055,.078,.15)+light*.36,clamp(n-.26,0.,1.)),cover);
 gl_FragColor=vec4(sky,1.);
 #include <colorspace_fragment>
 }`,
  });
  return new T.Mesh(new T.SphereGeometry(22000, 36, 18), shader);
}
