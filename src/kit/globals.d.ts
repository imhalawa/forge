/** The host calls `h` for every JSX tag; the elements are the kit's, not the DOM's, so props are open. */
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
