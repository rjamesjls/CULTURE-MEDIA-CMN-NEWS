/** Micro, barré quand il est coupé. */
export default function MicroIcone({ ouvert, taille = 22 }) {
  return (
    <svg aria-hidden="true" width={taille} height={taille} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
      <rect x="9" y="2.5" width="6" height="11.5" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3.5" />
      {!ouvert && <path d="M3.5 3l17 18" strokeWidth="2.8" />}
    </svg>
  );
}
