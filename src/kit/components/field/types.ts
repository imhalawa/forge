/** A form row: the label, a `*` when required, the control as children, an optional hint under it. Above the control when the room is narrow. */
export type FieldProps = {
  id: string
  label: string
  required?: boolean
  hint?: string
  /** Cells the label takes beside the control. Default 14. */
  labelWidth?: number
  children?: any
}
