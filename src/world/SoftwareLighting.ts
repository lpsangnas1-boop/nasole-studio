import * as T from 'three'
// CPU WebGL implementations pay heavily for multisampled image-based lighting.
// Approximate the studio's soft boxes per vertex, retaining the geometry, textile
// textures, sRGB conversion, vertex occlusion, highlights and colorway uniforms.
export function simplifyLighting(root: T.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    const mat = o.material
    if (!(mat instanceof T.MeshStandardMaterial)) return
    mat.bumpMap = null
    if (mat.map) mat.map.anisotropy = 1
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = `
        uniform vec3 diffuse, emissive;
        uniform float roughness, metalness;
        varying vec3 shaded;
        varying vec2 tex;
        varying float depth;
        void main(){
          vec4 pos = modelViewMatrix * vec4(position,1.);
          vec3 n = normalize(normalMatrix*normal);
          vec3 v = normalize(-pos.xyz);
          n *= sign(dot(n,v));
          vec3 light = normalize(mat3(viewMatrix)*vec3(-.5,1.,.48));
          vec3 rim = normalize(mat3(viewMatrix)*vec3(.33,.95,-1.));
          float k = max(dot(n,light),0.);
          float r = max(dot(n,rim),0.);
          float h = max(dot(n,normalize(v+light)),0.);
          float spec = pow(h,22.)*.13 + pow(max(dot(n,normalize(v+rim)),0.),18.)*.21;
          float l = .27+.60*k+.46*r+.21*max(dot(n,normalize(vec3(.8,.2,.3))),0.);
          vec3 base = diffuse;
          #ifdef USE_COLOR
            base *= color;
          #endif
          shaded = base*l + emissive + (1.-roughness)*spec*mix(vec3(1.),base,metalness);
          shaded += .093*pow(1.-max(dot(n,v),0.),3.);
          depth = -pos.z;
          tex=uv;
          gl_Position = projectionMatrix * pos;
        }`
      shader.fragmentShader = `
        varying vec3 shaded;
        varying vec2 tex;
        varying float depth;
        uniform float fogNear, fogFar, opacity;
        #ifdef USE_MAP
          uniform sampler2D map;
        #endif
        void main(){
          vec3 result=shaded;
          #ifdef USE_MAP
            result*=texture2D(map,tex).rgb;
          #endif
          result=mix(sqrt(max(vec3(.0),result)),vec3(.07),smoothstep(fogNear,fogFar,depth));
          gl_FragColor=vec4(result,opacity);
        }`
    }
  })
}
