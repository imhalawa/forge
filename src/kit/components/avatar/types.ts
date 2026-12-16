export type AvatarReview = 'approved' | 'changes' | 'pending'

export type AvatarProps = {
  id: string
  /** The person's login: its first letter is drawn, and it names the avatar. */
  login: string
  /** A review badge: `approved` a check, `changes` a cross, `pending` or absent none. */
  review?: AvatarReview
}
