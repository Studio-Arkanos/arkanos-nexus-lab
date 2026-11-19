import { describe, expect, it, vi } from "vitest";
import { computeFitZoomFactor } from "./engine3dmol";
import {
  cleanupFrameBufferResources,
  patch3DmolLibrary,
  patchRendererPrototype,
  patchShaderSource,
  type RendererLike,
} from "./patch3dmol";

/**
 * Simule la passe de conversion WebGL1 -> GLSL ES 3.00 de `Renderer.getShader` dans 3Dmol.js
 * afin de vérifier que les shaders patchés respectent les contraintes de WebGL2.
 */
function toWebGL2Source(type: "vertex" | "fragment", src: string): string {
  let str = src;
  str = str.replace(/gl_FragDepthEXT/g, "gl_FragDepth");
  str = str.replace(/varying/g, type === "fragment" ? "in" : "out");
  str = str.replace(/attribute/g, "in");
  str = str.replace(/texture2D/g, "texture");
  str = str.replace(/\/\/DEFINEFRAGCOLOR/g, "out vec4 glFragColor;");
  str = str.replace(/gl_FragColor/g, "glFragColor");
  return "#version 300 es\n" + str;
}

describe("patch3dmol — correctifs GLSL et runtime 3Dmol.js", () => {
  it("lambert.frag & instanced.frag : évite d'écrire dans `in vec3 vColor` en WebGL2 sous #ifdef SHADED", () => {
    const lambertFrag = `#define SHADED 1
precision highp float;
varying vec3 vLightFront;
varying vec3 vColor;
//DEFINEFRAGCOLOR
void main() {
    gl_FragColor = vec4( vec3 ( 1.0 ), opacity );
    #ifndef WIREFRAME
    gl_FragColor.xyz *= vLightFront;
    #endif
#ifdef SHADED
    ivec2 dim = textureSize(shading,0);
    float shadowFactor = texture2D(shading,vec2(gl_FragCoord.x/float(dim.x),gl_FragCoord.y/float(dim.y))).r;
    vColor *= shadowFactor;
#endif
    gl_FragColor = gl_FragColor * vec4( vColor, opacity );
}`;
    const patched = patchShaderSource("fragment", lambertFrag);
    expect(patched).not.toContain("vColor *= shadowFactor");
    expect(patched).toContain("gl_FragColor.xyz *= shadowFactor;");

    const gl2 = toWebGL2Source("fragment", patched);
    expect(gl2).toContain("in vec3 vColor;");
    expect(gl2).toContain("glFragColor.xyz *= shadowFactor;");
    expect(gl2).not.toMatch(/\bvColor\s*\*=/);
  });

  it("ssao.frag : convertit UV/profondeur [0,1] ↔ NDC [-1,1] et protège les silhouettes", () => {
    const ssaoFrag = `uniform sampler2D depthmap;
varying highp vec2 vTexCoords;
uniform mat4 projinv;
uniform mat4 projectionMatrix;
void main(void) {
   float depth = texture2D(depthmap, vTexCoords).r;
   if(depth == 1.0) {
      discard;
   }

   vec4 screen_position = vec4(vTexCoords, depth,1.0);
   vec4 pos = projinv*screen_position;
   pos /= pos.w;
   vec3 position = pos.xyz;
   ivec2 dim = textureSize(depthmap,0);
   vec2 offset1 = vec2(0.0,1.0/float(dim.y));
   vec2 offset2 = vec2(1.0/float(dim.x),0.0);
   float depth1 = texture2D(depthmap, vTexCoords + offset1).r;
   float depth2 = texture2D(depthmap, vTexCoords + offset2).r;
   vec3 p1 = vec3(screen_position.xy+offset1, depth1 - depth);
   vec3 p2 = vec3(screen_position.xy+offset2, depth2 - depth);
   vec4 pos1 = projinv*vec4(p1,1);
   pos1 /= pos1.w;
   vec4 pos2 = projinv*vec4(p2,1);
   pos2 /= pos2.w;
   vec3 normal = normalize(cross(pos1.xyz-position, pos2.xyz-position));
   float occlusion = 0.0;
   for(int c = 0; c < cycles; c++) {
   vec3 random = normalize(pseudorandomVec3(position+float(c)));
   for(int i=0; i < samples; i++) {
      vec3 ray = radius * reflect(sample_sphere[i],random);
      vec3 hemi_ray = position + sign(dot(ray,normal)) * ray;
      vec4 hemi_screen = projectionMatrix*vec4(hemi_ray,1.0);
      hemi_screen /= hemi_screen.w;
      float occ_depth = texture2D(depthmap, clamp(hemi_screen.xy,0.0,1.0)).r;
      float difference = hemi_screen.z - occ_depth;
      occlusion += step(0.0, difference) * (1.0-smoothstep(0.0, area, difference));
   }
   }
   float ao = 1.0 - total_strength * occlusion * (1.0 / float(cycles*samples));
   gl_FragDepthEXT = clamp(ao+base,0.0,1.0);
}`;
    const patched = patchShaderSource("fragment", ssaoFrag);
    expect(patched).toContain("vec4(vTexCoords * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0)");
    expect(patched).not.toContain("depth1 - depth");
    expect(patched).toContain("hemi_screen.xy * 0.5 + 0.5");
    expect(patched).toContain("float occ_ndc = occ_raw * 2.0 - 1.0;");
    expect(patched).toContain("length(occ_pos.xyz - position)");
    const gl2 = toWebGL2Source("fragment", patched);
    expect(gl2).toContain("gl_FragDepth = clamp(ao+base,0.0,1.0);");
    expect(gl2).not.toContain("texture2D");
  });

  it("sphereimposteroutline.vert : utilise w = 0.0 pour le décalage d'outline", () => {
    const src = `void main() {
    vec4 adjust = projectionMatrix* vec4(norm,normal.z,1.0);
}`;
    const patched = patchShaderSource("vertex", src);
    expect(patched).toContain("vec4 adjust = projectionMatrix * vec4(norm, normal.z, 0.0);");
  });

  it("stickimposteroutline.vert : ajoute la branche orthographique manquante", () => {
    const src = `attribute float radius;
void main() {
    vec3 n = normalize(mvPosition.xyz);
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
    }
    vec3 cr = normalize(cross(mvPosition.xyz,norm))*rad;
    vec3 doublecr = normalize(cross(mvPosition.xyz,cr))*rad;
    mvPosition.xy +=  mult*(cr + doublecr).xy;
}`;
    const patched = patchShaderSource("vertex", src);
    expect(patched).toContain("bool isperspective = (projectionMatrix[3][3] == 0.0);");
    expect(patched).toContain("mvPosition.xyz = p1;");
    expect(patched).toContain("mvPosition.xyz = p2;");
    expect(patched).toContain("cross(vec3(0.0,0.0,-1.0),norm)");
    expect(patched).toContain("mvPosition.xyz += mult*(cr + doublecr).xyz;");
    // Idempotent si appelé deux fois
    expect(patchShaderSource("vertex", patched)).toBe(patched);
  });

  it("GLViewer.prototype.setSlabAndFog : aligne la projection orthographique sur fov/2 sans saut ni NaN", async () => {
    const mod = (await import("3dmol")) as typeof import("3dmol") & { default?: typeof import("3dmol") };
    const $3Dmol = mod.default ?? mod;
    patch3DmolLibrary($3Dmol);
    // Idempotent
    patch3DmolLibrary($3Dmol);

    const updateProjectionMatrix = vi.fn();
    const state = {
      camera: {
        position: { z: 150 },
        near: 1,
        far: 300,
        fov: 20,
        aspect: 1,
        ortho: true,
        right: 0,
        left: 0,
        top: 0,
        bottom: 0,
        updateProjectionMatrix,
      },
      rotationGroup: { position: { z: 100 } },
      scene: { fog: { near: 0, far: 0 } },
      config: { disableFog: true },
      slabNear: -50,
      slabFar: 150,
      fov: 20,
      ASPECT: 1.5,
      fogStart: 0.4,
      fogEnd: 1,
    };

    ($3Dmol.GLViewer.prototype as unknown as { setSlabAndFog: (this: typeof state) => void }).setSlabAndFog.call(state);
    const expectedHalfH = 50 * Math.tan((Math.PI / 180) * 10);
    expect(state.camera.top).toBeCloseTo(expectedHalfH, 8);
    expect(state.camera.bottom).toBeCloseTo(-expectedHalfH, 8);
    expect(state.camera.right).toBeCloseTo(expectedHalfH * 1.5, 8);
    expect(state.camera.left).toBeCloseTo(-expectedHalfH * 1.5, 8);
    expect(state.camera.aspect).toBeCloseTo(1.5, 8);
    expect(updateProjectionMatrix).toHaveBeenCalledTimes(1);

    // Garde-fou ASPECT = NaN (conteneur 0×0)
    state.ASPECT = Number.NaN;
    ($3Dmol.GLViewer.prototype as unknown as { setSlabAndFog: (this: typeof state) => void }).setSlabAndFog.call(state);
    expect(state.camera.aspect).toBe(1);
    expect(state.camera.right).toBeCloseTo(expectedHalfH, 8);
  });

  it("Renderer.prototype : libère le FBO au resize, protège 0×0, WebGL1 AO et blendFuncSeparate", () => {
    const deleteTexture = vi.fn();
    const deleteFramebuffer = vi.fn();
    const deleteBuffer = vi.fn();
    const blendFuncSeparate = vi.fn();
    const origInitFB = vi.fn();
    const origSetSize = vi.fn();
    const origSetShading = vi.fn();
    const origDefaultState = vi.fn();

    const canvas = document.createElement("canvas");
    const proto: RendererLike = {
      getShader: (_t, s) => s as unknown as WebGLShader,
      initFrameBuffer: origInitFB,
      setSize: origSetSize,
      setShading: origSetShading,
      setDefaultGLState: origDefaultState,
    };
    patchRendererPrototype(proto);
    patchRendererPrototype(proto); // idempotent

    const instance: RendererLike = Object.create(proto) as RendererLike;
    instance._gl = {
      SRC_ALPHA: 770,
      ONE_MINUS_SRC_ALPHA: 771,
      ONE: 1,
      COLOR_ATTACHMENT0: 0x8ce0,
      deleteTexture,
      deleteFramebuffer,
      deleteBuffer,
      blendFuncSeparate,
    } as unknown as WebGL2RenderingContext;
    instance._canvas = canvas;
    instance._targetTexture = {} as WebGLTexture;
    instance._depthTexture = {} as WebGLTexture;
    instance._shadingTexture = {} as WebGLTexture;
    instance._scratchTexture = {} as WebGLTexture;
    instance._fb = {} as WebGLFramebuffer;
    instance._screenQuadVBO = {} as WebGLBuffer;
    instance.isLost = () => false;
    instance.isWebGL1 = () => true;

    // 0×0 bloqué
    instance.setSize?.(0, 200);
    expect(origSetSize).not.toHaveBeenCalled();

    // Taille valide -> style CSS 100%
    instance.setSize?.(400, 300);
    expect(origSetSize).toHaveBeenCalledWith(400, 300);
    expect(canvas.style.width).toBe("100%");
    expect(canvas.style.height).toBe("100%");

    // WebGL1 bloque setShading
    instance.setShading?.({}, {}, "opaque");
    expect(origSetShading).not.toHaveBeenCalled();

    // initFrameBuffer libère les anciens buffers
    instance.initFrameBuffer?.();
    expect(deleteTexture).toHaveBeenCalledTimes(4);
    expect(deleteFramebuffer).toHaveBeenCalledTimes(1);
    expect(deleteBuffer).toHaveBeenCalledTimes(1);
    expect(origInitFB).toHaveBeenCalledTimes(1);

    // blendFuncSeparate appelé
    instance.setDefaultGLState?.();
    expect(blendFuncSeparate).toHaveBeenCalledWith(770, 771, 1, 771);

    // cleanupFrameBufferResources tolère null
    cleanupFrameBufferResources(instance);
    expect(instance._fb).toBeNull();
  });

  it("computeFitZoomFactor : cadre petites et grandes molécules en paysage et portrait sans rognage", () => {
    // H2O en boules-bâtons (zoomTo 3Dmol met baseHalfHeight à 1 Å) -> recule légèrement (zoomFactor < 1)
    const waterStick = computeFitZoomFactor({ extentRadius: 0.56, maxAtomRadius: 0.42, aspect: 4 / 3, baseHalfHeight: 1 });
    expect(waterStick).toBeGreaterThan(0.5);
    expect(waterStick).toBeLessThan(0.8);

    // H2O en espace rempli (sphère O = 1.52 Å) -> facteur plus faible que bâtons
    const waterSphere = computeFitZoomFactor({ extentRadius: 0.56, maxAtomRadius: 1.52, aspect: 4 / 3, baseHalfHeight: 1 });
    expect(waterSphere).toBeLessThan(waterStick);

    // Cholestérol en mode portrait (aspect = 0.65) -> facteur réduit pour tenir en largeur
    const cholLandscape = computeFitZoomFactor({ extentRadius: 8.2, maxAtomRadius: 0.46, aspect: 1.33, baseHalfHeight: 8.2 });
    const cholPortrait = computeFitZoomFactor({ extentRadius: 8.2, maxAtomRadius: 0.46, aspect: 0.65, baseHalfHeight: 8.2 });
    expect(cholPortrait).toBeLessThan(cholLandscape);
    expect(cholPortrait).toBeCloseTo(cholLandscape * 0.65, 2);
  });
});
