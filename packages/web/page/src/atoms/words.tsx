const CODE = /`([^`]+)`/

export const Words = ({ text }: { text: string }) => (
  <>{text.split(CODE).map((part, index) => (index % 2 ? <code key={index}>{part}</code> : part))}</>
)
