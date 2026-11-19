/**
 * Correctifs d'exécution pour 3Dmol.js (v2.5.5).
 *
 * Les shaders et méthodes visés sont patchés de façon idempotente au chargement de la bibliothèque :
 * 1. Shaders WebGL2 (`lambert.frag`, `instanced.frag`) : en mode ombré (`#ifdef SHADED` / AO),
 *    ne pas réassigner `in vec3 vColor` (interdit en GLSL ES 3.00) ; multiplier `gl_FragColor.xyz`.
 * 2. Shader `ssao.frag` : conversion explicite `[0, 1]` UV/profondeur ↔ `[-1, 1]` NDC, normales
 *    protégées aux silhouettes et filtre de distance en Ångströms pour éviter les artefacts de cadrant.
 * 3. Contour des sphères (`sphereimposteroutline.vert`) : vecteur directionnel avec `w = 0.0`.
 * 4. Contour des cylindres (`stickimposteroutline.vert`) : prise en charge complète de la
 *    projection orthographique (alignée sur `stickimposter.vert`).
 * 5. `GLViewer.prototype.setSlabAndFog` : frustum orthographique basé sur `fov / 2` en hauteur
 *    et `top * ASPECT` en largeur (supprime le saut de zoom ×1,55 lors du basculement) et garde-fou `ASPECT`.
 * 6. `Renderer.prototype` : nettoyage des buffers FBO lors des redimensionnements, garde-fou `0×0`,
 *    garde-fou WebGL1 pour `setShading` (AO), `drawBuffers` WebGL2 et `blendFuncSeparate` pour les étiquettes.
 */
import type * as ThreeDMolNS from "3dmol";

type ThreeDMol = typeof ThreeDMolNS;

type GLViewerProtoLike = {
  _nexusPatched?: boolean;
  setupRenderer?: (this: GLViewerInstanceLike) => void;
  setSlabAndFog?: (this: GLViewerSlabLike) => void;
};

type GLViewerInstanceLike = {
  renderer?: RendererLike;
};

type GLViewerSlabLike = {
  camera?: {
    position: { z: number };
    near: number;
    far: number;
    fov: number;
    aspect: number;
    ortho?: boolean;
    right: number;
    left: number;
    top: number;
    bottom: number;
    updateProjectionMatrix: () => void;
  };
  rotationGroup?: { position: { z: number } };
  scene?: { fog: { near: number; far: number } };
  config?: { disableFog?: boolean };
  slabNear: number;
  slabFar: number;
  fov: number;
  ASPECT: number;
  fogStart: number;
  fogEnd: number;
};

export type RendererLike = {
  _nexusProtoPatched?: boolean;
  _gl?: WebGLRenderingContext | WebGL2RenderingContext | null;
  _canvas?: HTMLCanvasElement | null;
  _AOshader?: WebGLProgram | null;
  _shadingTexture?: WebGLTexture | null;
  _scratchTexture?: WebGLTexture | null;
  _targetTexture?: WebGLTexture | null;
  _depthTexture?: WebGLTexture | null;
  _fb?: WebGLFramebuffer | null;
  _screenQuadVBO?: WebGLBuffer | null;
  _programs?: Array<{ program: WebGLProgram | null }>;
  isWebGL1?: () => boolean;
  isLost?: () => boolean;
  getAspect?: (w: number, h: number) => number;
  getShader?: (type: "vertex" | "fragment", str: string) => WebGLShader | null;
  initFrameBuffer?: () => void;
  setSize?: (width: number, height: number) => void;
  setShading?: (scene: unknown, camera: unknown, materialType: string) => void;
  setDefaultGLState?: () => void;
};

const PATCHED_SSAO_BODY = `   float depth = texture2D(depthmap, vTexCoords).r;
   if(depth == 1.0) {
      discard;
   }

   vec4 screen_position = vec4(vTexCoords * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
   vec4 pos = projinv*screen_position;
   pos /= pos.w;
   vec3 position = pos.xyz;

   ivec2 dim = textureSize(depthmap,0);
   vec2 offset1 = vec2(0.0,1.0/float(dim.y));
   vec2 offset2 = vec2(1.0/float(dim.x),0.0);
   float depth1 = texture2D(depthmap, vTexCoords + offset1).r;
   float depth2 = texture2D(depthmap, vTexCoords + offset2).r;
   float d1 = (depth1 >= 0.9999) ? depth : depth1;
   float d2 = (depth2 >= 0.9999) ? depth : depth2;

   vec3 p1 = vec3(screen_position.xy + offset1 * 2.0, d1 * 2.0 - 1.0);
   vec3 p2 = vec3(screen_position.xy + offset2 * 2.0, d2 * 2.0 - 1.0);

   vec4 pos1 = projinv*vec4(p1,1.0);
   pos1 /= pos1.w;
   vec4 pos2 = projinv*vec4(p2,1.0);
   pos2 /= pos2.w;

   vec3 cr = cross(pos1.xyz-position, pos2.xyz-position);
   vec3 normal = (dot(cr, cr) > 1e-12) ? normalize(cr) : vec3(0.0, 0.0, 1.0);

   float occlusion = 0.0;
   for(int c = 0; c < cycles; c++) {
   vec3 random = normalize(pseudorandomVec3(position+float(c)) * 2.0 - 1.0 + vec3(1e-4));
   for(int i=0; i < samples; i++) {
      vec3 ray = radius * reflect(sample_sphere[i],random);
      vec3 hemi_ray = position + sign(dot(ray,normal)) * ray;
      vec4 hemi_screen = projectionMatrix*vec4(hemi_ray,1.0);
      hemi_screen /= hemi_screen.w;
      vec2 hemi_uv = hemi_screen.xy * 0.5 + 0.5;
      if(hemi_uv.x >= 0.0 && hemi_uv.x <= 1.0 && hemi_uv.y >= 0.0 && hemi_uv.y <= 1.0) {
         float occ_raw = texture2D(depthmap, hemi_uv).r;
         if(occ_raw < 0.9999) {
            float occ_ndc = occ_raw * 2.0 - 1.0;
            float difference = hemi_screen.z - occ_ndc;
            if(difference > 0.0005) {
               vec4 occ_pos = projinv * vec4(hemi_screen.xy, occ_ndc, 1.0);
               occ_pos /= occ_pos.w;
               float range_check = 1.0 - smoothstep(radius * 0.5, radius * 2.2, length(occ_pos.xyz - position));
               occlusion += range_check;
            }
         }
      }
   }
   }
   float ao = 1.0 - total_strength * occlusion * (1.0 / float(cycles*samples));
   gl_FragDepthEXT = clamp(ao+base,0.0,1.0);`;

/**
 * Corrige à la volée les sources GLSL 3Dmol.js défectueuses avant compilation WebGL.
 */
export function patchShaderSource(type: "vertex" | "fragment", src: string): string {
  let out = src;

  if (type === "fragment") {
    // 1. lambert.frag & instanced.frag : `vColor` est un `in` en GLSL ES 3.00 (WebGL2)
    if (out.includes("vColor *= shadowFactor;")) {
      out = out.replace("vColor *= shadowFactor;", "gl_FragColor.xyz *= shadowFactor;");
    }

    // 2. ssao.frag : coordonnées NDC vs UV et filtre de portée en espace modèle
    if (out.includes("uniform sampler2D depthmap;") && out.includes("vec4 screen_position = vec4(vTexCoords, depth,1.0);")) {
      out = out.replace(
        /float depth = texture2D\(depthmap, vTexCoords\)\.r;[\s\S]*?gl_FragDepthEXT = clamp\(ao\+base,0\.0,1\.0\);/,
        PATCHED_SSAO_BODY,
      );
    }
    return out;
  }

  // vertex shaders
  // 3. sphereimposteroutline.vert : vecteur d'offset directionnel (w = 0.0)
  if (out.includes("vec4 adjust = projectionMatrix* vec4(norm,normal.z,1.0);")) {
    out = out.replace(
      "vec4 adjust = projectionMatrix* vec4(norm,normal.z,1.0);",
      "vec4 adjust = projectionMatrix * vec4(norm, normal.z, 0.0);",
    );
  }

  // 4. stickimposteroutline.vert : support orthographique aligné sur stickimposter.vert
  if (
    out.includes("attribute float radius;") &&
    out.includes("if(color.z >= 0.0) { //p1") &&
    !out.includes("bool isperspective = (projectionMatrix[3][3] == 0.0);")
  ) {
    out = out.replace(
      `    vec3 n = normalize(mvPosition.xyz);
//intersect with the plane defined by the camera looking at the billboard point
    if(color.z >= 0.0) { //p1
       vec3 pnorm = normalize(p1);
       float t = dot(mvPosition.xyz-p1,n)/dot(pnorm,n);
       mvPosition.xyz = p1+t*pnorm;
    } else {
       vec3 pnorm = normalize(p2);
       float t = dot(mvPosition.xyz-p2,n)/dot(pnorm,n);
       mvPosition.xyz = p2+t*pnorm;
       mult *= -1.0;
    }`,
      `    vec3 n = normalize(mvPosition.xyz);
    bool isperspective = (projectionMatrix[3][3] == 0.0);
//intersect with the plane defined by the camera looking at the billboard point
    if(color.z >= 0.0) { //p1
       if(isperspective) {
         vec3 pnorm = normalize(p1);
         float t = dot(mvPosition.xyz-p1,n)/dot(pnorm,n);
         mvPosition.xyz = p1+t*pnorm;
       } else {
         mvPosition.xyz = p1;
       }
    } else {
       if(isperspective) {
         vec3 pnorm = normalize(p2);
         float t = dot(mvPosition.xyz-p2,n)/dot(pnorm,n);
         mvPosition.xyz = p2+t*pnorm;
       } else {
         mvPosition.xyz = p2;
       }
       mult *= -1.0;
    }`,
    );
    out = out.replace(
      `    vec3 cr = normalize(cross(mvPosition.xyz,norm))*rad;
    vec3 doublecr = normalize(cross(mvPosition.xyz,cr))*rad;
    mvPosition.xy +=  mult*(cr + doublecr).xy;`,
      `    if(isperspective) {
      vec3 cr = normalize(cross(mvPosition.xyz,norm))*rad;
      vec3 doublecr = normalize(cross(mvPosition.xyz,cr))*rad;
      mvPosition.xyz += mult*(cr + doublecr).xyz;
    } else {
      vec3 cr = normalize(cross(vec3(0.0,0.0,-1.0),norm))*rad;
      vec3 doublecr = normalize(cross(vec3(0.0,0.0,-1.0),cr))*rad;
      mvPosition.xyz += mult*(cr + doublecr).xyz;
    }`,
    );
  }

  return out;
}

/**
 * Libère les textures, framebuffers et buffers du FBO sur un `Renderer` WebGL.
 */
export function cleanupFrameBufferResources(renderer: RendererLike): void {
  const gl = renderer._gl;
  if (!gl) return;
  try {
    if (renderer._targetTexture) {
      gl.deleteTexture(renderer._targetTexture);
      renderer._targetTexture = null;
    }
    if (renderer._depthTexture) {
      gl.deleteTexture(renderer._depthTexture);
      renderer._depthTexture = null;
    }
    if (renderer._shadingTexture) {
      gl.deleteTexture(renderer._shadingTexture);
      renderer._shadingTexture = null;
    }
    if (renderer._scratchTexture) {
      gl.deleteTexture(renderer._scratchTexture);
      renderer._scratchTexture = null;
    }
    if (renderer._fb) {
      gl.deleteFramebuffer(renderer._fb);
      renderer._fb = null;
    }
    if (renderer._screenQuadVBO) {
      gl.deleteBuffer(renderer._screenQuadVBO);
      renderer._screenQuadVBO = null;
    }
  } catch {
    /* le contexte GL peut déjà être perdu */
  }
}

/**
 * Libère l'ensemble des programmes WebGL et ressources FBO avant `loseContext()`.
 */
export function cleanupRendererResources(renderer: RendererLike | undefined): void {
  if (!renderer) return;
  cleanupFrameBufferResources(renderer);
  const gl = renderer._gl;
  if (!gl || !Array.isArray(renderer._programs)) return;
  for (const info of renderer._programs) {
    if (info?.program) {
      try {
        gl.deleteProgram(info.program);
      } catch {
        /* ignore */
      }
    }
  }
  renderer._programs = [];
}

/**
 * Patche le prototype de `Renderer` une seule fois (avant la compilation de tout shader FBO ou géométrie).
 */
export function patchRendererPrototype(proto: RendererLike | null | undefined): void {
  if (!proto || proto._nexusProtoPatched) return;
  proto._nexusProtoPatched = true;

  if (typeof proto.getShader === "function") {
    const origGetShader = proto.getShader;
    proto.getShader = function (this: RendererLike, type, str) {
      return origGetShader.call(this, type, patchShaderSource(type, str));
    };
  }

  if (typeof proto.initFrameBuffer === "function") {
    const origInitFB = proto.initFrameBuffer;
    proto.initFrameBuffer = function (this: RendererLike) {
      cleanupFrameBufferResources(this);
      return origInitFB.call(this);
    };
  }

  if (typeof proto.setSize === "function") {
    const origSetSize = proto.setSize;
    proto.setSize = function (this: RendererLike, width: number, height: number) {
      if (!(width > 0 && height > 0) || this.isLost?.()) return;
      origSetSize.call(this, width, height);
      if (this._canvas) {
        this._canvas.style.width = "100%";
        this._canvas.style.height = "100%";
      }
    };
  }

  if (typeof proto.setShading === "function") {
    const origSetShading = proto.setShading;
    proto.setShading = function (this: RendererLike, scene: unknown, camera: unknown, materialType: string) {
      if (this.isWebGL1?.() || !this._AOshader || !this._shadingTexture) return;
      const gl2 = this._gl as WebGL2RenderingContext | null | undefined;
      if (gl2 && typeof gl2.drawBuffers === "function") {
        // Garde-fou WebGL2 : la passe AO écrit uniquement dans DEPTH_ATTACHMENT
        origSetShading.call(this, scene, camera, materialType);
        gl2.drawBuffers([gl2.COLOR_ATTACHMENT0]);
      } else {
        origSetShading.call(this, scene, camera, materialType);
      }
    };
  }

  if (typeof proto.setDefaultGLState === "function") {
    const origDefaultState = proto.setDefaultGLState;
    proto.setDefaultGLState = function (this: RendererLike) {
      origDefaultState.call(this);
      const gl = this._gl;
      if (gl && typeof gl.blendFuncSeparate === "function") {
        gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      }
    };
  }
}

/**
 * Patche `GLViewer.prototype` de manière idempotente dès le chargement de `3dmol`.
 */
export function patch3DmolLibrary($3Dmol: ThreeDMol): void {
  const viewerProto = ($3Dmol.GLViewer?.prototype ?? null) as unknown as GLViewerProtoLike | null;
  if (!viewerProto || viewerProto._nexusPatched) return;
  viewerProto._nexusPatched = true;

  if (typeof viewerProto.setupRenderer === "function") {
    const origSetup = viewerProto.setupRenderer;
    viewerProto.setupRenderer = function (this: GLViewerInstanceLike) {
      origSetup.call(this);
      if (this.renderer) {
        patchRendererPrototype(Object.getPrototypeOf(this.renderer) as RendererLike);
      }
    };
  }

  // Corrige la projection orthographique (demi-hauteur = center * tan(fov/2), largeur = top * aspect)
  // et évite `ASPECT = NaN` si le conteneur était temporairement à 0×0.
  viewerProto.setSlabAndFog = function (this: GLViewerSlabLike) {
    if (!this.camera || !this.rotationGroup) return;
    let center = this.camera.position.z - this.rotationGroup.position.z;
    if (center < 1) center = 1;
    this.camera.near = center + this.slabNear;
    if (!this.camera.ortho && this.camera.near < 1) this.camera.near = 1;
    this.camera.far = center + this.slabFar;
    if (this.camera.near + 1 > this.camera.far) this.camera.far = this.camera.near + 1;
    this.camera.fov = this.fov;
    const aspect = Number.isFinite(this.ASPECT) && this.ASPECT > 0 ? this.ASPECT : 1;
    this.camera.aspect = aspect;
    const halfHeight = center * Math.tan((Math.PI / 180) * this.fov * 0.5);
    this.camera.top = halfHeight;
    this.camera.bottom = -halfHeight;
    this.camera.right = halfHeight * aspect;
    this.camera.left = -this.camera.right;
    this.camera.updateProjectionMatrix();
    if (this.scene?.fog) {
      this.scene.fog.near = this.camera.near + this.fogStart * (this.camera.far - this.camera.near);
      this.scene.fog.far = this.camera.near + this.fogEnd * (this.camera.far - this.camera.near);
      if (this.config?.disableFog) {
        this.scene.fog.near = this.scene.fog.far;
      }
    }
  };
}
