export function SpotifyStatus({ playing }: { playing: boolean }) {
  if (!playing) return <>Recently played</>;
  return <span className="spotify-active">
    <span className="spotify-bars" aria-hidden="true"><i /><i /><i /><i /></span>
    Actively playing
  </span>;
}
