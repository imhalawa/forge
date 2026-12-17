export type TextFieldProps = {
  id: string
  value: string
  onChange: (text: string) => unknown
  onSubmit?: (text: string) => unknown
  placeholder?: string
  width?: number
  unit?: string
}
