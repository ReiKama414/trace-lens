import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Transform } from './engine'
import type { ProcessParams } from './imageProcessing'

export interface CameraFilters {
  gray: boolean
  invert: boolean
  brightness: number
  contrast: number
}

export interface SavedState {
  transform: Transform
  opacity: number
  locked: boolean
  adjust: ProcessParams
  camFilters: CameraFilters
}

export interface ProjectRecord {
  id: string
  name: string
  createdAt: number
  updatedAt: number
  thumb: Blob | null
  state: SavedState
}

interface TraceDB extends DBSchema {
  projects: { key: string; value: ProjectRecord; indexes: { updatedAt: number } }
  images: { key: string; value: { id: string; blob: Blob } }
  kv: { key: string; value: unknown }
}

let dbPromise: Promise<IDBPDatabase<TraceDB>> | null = null

function db() {
  dbPromise ??= openDB<TraceDB>('trace-lens', 1, {
    upgrade(d) {
      d.createObjectStore('projects', { keyPath: 'id' }).createIndex('updatedAt', 'updatedAt')
      d.createObjectStore('images', { keyPath: 'id' })
      d.createObjectStore('kv')
    },
  })
  return dbPromise
}

export async function listProjects(): Promise<ProjectRecord[]> {
  const all = await (await db()).getAll('projects')
  return all.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getProject(id: string) {
  return (await db()).get('projects', id)
}

export async function getImage(id: string): Promise<Blob | undefined> {
  return (await (await db()).get('images', id))?.blob
}

export async function createProject(rec: ProjectRecord, image: Blob) {
  const d = await db()
  const tx = d.transaction(['projects', 'images'], 'readwrite')
  tx.objectStore('projects').put(rec)
  tx.objectStore('images').put({ id: rec.id, blob: image })
  await tx.done
}

export async function putProject(rec: ProjectRecord) {
  await (await db()).put('projects', rec)
}

export async function deleteProject(id: string) {
  const d = await db()
  const tx = d.transaction(['projects', 'images'], 'readwrite')
  tx.objectStore('projects').delete(id)
  tx.objectStore('images').delete(id)
  await tx.done
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  return (await (await db()).get('kv', key)) as T | undefined
}

export async function kvSet(key: string, value: unknown) {
  await (await db()).put('kv', value, key)
}

export function newId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
