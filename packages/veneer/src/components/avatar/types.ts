export type AvatarReview = 'approved' | 'changes' | 'pending'

export type AvatarProps = {
  id: string
  login: string
  review?: AvatarReview
  /** Use a `data:` URL where the host does not load external images inside an SVG. */
  picture?: string
}
