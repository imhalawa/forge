export const Counts = ({ additions, deletions }: { additions: number; deletions: number }) => (
  <span className="counts">
    {additions > 0 && <span className="added">+{additions}</span>}
    {deletions > 0 && <span className="removed">-{deletions}</span>}
  </span>
)
