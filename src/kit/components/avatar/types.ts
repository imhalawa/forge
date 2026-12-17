export type AvatarReview = 'approved' | 'changes' | 'pending'

export type AvatarProps = {
  id: string
  /** The person's login: its first letter is drawn, and it names the avatar. */
  login: string
  /** A review badge: `approved` a check, `changes` a cross, `pending` or absent none. */
  review?: AvatarReview
  /** An image drawn in the circle on surfaces that draw; the letter stays under it and shows if the image does not load. Use a `data:` URL where the host does not load external images inside an SVG. */
  picture?: string
}
