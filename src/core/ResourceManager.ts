import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import type { Product } from '../data/products'
import { normalize } from '../world/World'
import { separate } from '../controllers/ProductControls'
export class ResourceManager {
  private cache = new Map<string, Promise<T.Object3D>>()
  private draco = new DRACOLoader().setDecoderPath('/assets/models/draco/')
  private ktx = new KTX2Loader().setTranscoderPath('/assets/textures/basis/')
  private loader = new GLTFLoader()
  constructor(renderer: T.WebGLRenderer) {
    this.loader
      .setDRACOLoader(this.draco)
      .setKTX2Loader(this.ktx.detectSupport(renderer))
      .setMeshoptDecoder(MeshoptDecoder)
  }
  async load(p: Product, progress: (loaded: number, total: number) => void) {
    const url = p.modelUrl!
    if (!this.cache.has(url)) {
      this.cache.set(
        url,
        this.loader.loadAsync(url, (e) => progress(e.loaded, e.total)).then((g) => g.scene),
      )
    }
    const model = (await this.cache.get(url)!).clone()
    model.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const setup = (m: T.Material) => {
        const copy = m.clone()
        copy.userData.slot = p.materials[m.name]
        return copy
      }
      o.material = Array.isArray(o.material) ? o.material.map(setup) : setup(o.material)
    })
    const normalized = normalize(model, p)
    separate({ model: normalized, p }, 0)
    return normalized
  }
  dispose() {
    this.cache.clear()
    this.ktx.dispose()
    this.draco.dispose()
  }
}
