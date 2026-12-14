import mesh from '../models/nick-v2.glb'
import zackMesh from '../models/zack.glb'
import { prepare } from './teammate.js'

export const nickV2 = { mesh, name: 'Nick', prepare }
export const zack = { mesh: zackMesh, name: 'Zack', prepare }
