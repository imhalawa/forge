export default ({ shell, address }) => {
  shell.title(`Facts about ${address ?? 'notes'}`)
  return <p>A sample side section.</p>
}
