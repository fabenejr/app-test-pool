export declare const config: {
  'app-profile': { type: 'string'; description: string }
  'app-workers': { type: 'number'; default: number; description: string }
  'app-metrics': { type: 'boolean'; description: string }
  'app-timeout': { type: 'number'; default: number; description: string }
}

export interface RunWarm {
  withApp<T>(run: (app: { url: string; workerId: string }) => T | Promise<T>): Promise<T>
}

export declare const plugin: (t: any, opts?: {}) => RunWarm
