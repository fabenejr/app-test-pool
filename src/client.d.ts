export interface HookContext {
  workerId: string
}

export interface CaseContext extends HookContext {
  caseName: string
}

export interface AppProfile<App extends { url: string }> {
  start(context: HookContext): App | Promise<App>
  prepare?(app: App, context: CaseContext): unknown
  reset(app: App, context: CaseContext): unknown
  stop(app: App): unknown
}

export declare function defineAppProfile<App extends { url: string }>(profile: AppProfile<App>): AppProfile<App>

export declare function withApp<T>(
  caseName: string,
  run: (app: { url: string; workerId: string }) => T | Promise<T>,
): Promise<T>
