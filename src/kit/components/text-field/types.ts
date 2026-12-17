export type TextFieldProps = {
  id: string
  value: string
  onChange: (text: string) => unknown
  /** Called on Enter with the current text. `onChange` also fires then, as it does on every input. */
  onSubmit?: (text: string) => unknown
  placeholder?: string
  /** Cells wide. Absent, it fills the row. */
  width?: number
  /** A word after the input: `min`, `ms`, `%`. */
  unit?: string
}
