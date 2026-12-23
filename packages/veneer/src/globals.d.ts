declare function h(type: unknown, props: Record<string, any> | null, ...children: any[]): any
declare function Fragment(props: { children?: any }): any
declare namespace h {
  namespace JSX {
    type Element = any
    interface IntrinsicElements { [name: string]: any }
    interface ElementChildrenAttribute { children: {} }
    interface IntrinsicAttributes { key?: any }
  }
}
