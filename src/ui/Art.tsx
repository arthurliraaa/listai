// Ilustrações próprias dos alimentos. O conteúdo é fixo no código: nada digitado por alguém entra aqui.
import type { ArtName } from '../domain/catalog';

const ART: Record<ArtName, string> = {
  tomate:
    '<ellipse cx="32" cy="38" rx="21" ry="19" fill="#C8503C"/><ellipse cx="23" cy="32" rx="6" ry="4" fill="#E07B63"/><path d="M32 12v8M32 22c-4-5-10-6-14-3 6 0 9 3 10 7 1-3 2-5 4-5s3 2 4 5c1-4 4-7 10-7-4-3-10-2-14 3z" fill="#4F7A45" stroke="#4F7A45" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>',
  banana:
    '<path d="M13 20c3 18 20 29 39 22 3-1 5 3 2 5C35 63 7 50 8 22c0-3 4-4 5-2z" fill="#E6BE45"/><path d="M14 27c5 14 19 23 33 20" fill="none" stroke="#F4DA7E" stroke-width="3" stroke-linecap="round"/><path d="M8 22l-1-9 5-1 1 9z" fill="#6E5A22"/>',
  leite:
    '<path d="M24 19h16l5 10v25a4 4 0 01-4 4H23a4 4 0 01-4-4V29z" fill="#F7F6EF" stroke="#C3C8B6" stroke-width="1.5"/><rect x="25" y="8" width="14" height="11" rx="3" fill="#7C9A74"/><path d="M19 35h26v14H19z" fill="#B9CFAE"/>',
  pao: '<path d="M9 29c0-10 10-15 23-15s23 5 23 15c0 4-2 6-5 7v11a5 5 0 01-5 5H19a5 5 0 01-5-5V36c-3-1-5-3-5-7z" fill="#C98F4E"/><path d="M21 23l5 9M31 21l5 10M41 23l5 8" stroke="#F0CE98" stroke-width="3" stroke-linecap="round"/>',
  iogurte:
    '<path d="M18 23h28l-3 30a5 5 0 01-5 4H26a5 5 0 01-5-4z" fill="#F8F5EA" stroke="#C6C8B5" stroke-width="1.5"/><rect x="15" y="16" width="34" height="8" rx="4" fill="#8FA888"/><circle cx="32" cy="41" r="8" fill="#B85C6C"/><path d="M32 33c2-4 6-5 9-3-2 3-6 5-9 3z" fill="#4F7A45"/>',
  molho:
    '<rect x="22" y="7" width="20" height="10" rx="3" fill="#44603F"/><path d="M20 17h24c3 2 4 5 4 9v26a6 6 0 01-6 6H22a6 6 0 01-6-6V26c0-4 1-7 4-9z" fill="#B7412F"/><rect x="22" y="30" width="20" height="18" rx="9" fill="#F6EBD3"/><circle cx="32" cy="39" r="5" fill="#C8503C"/>',
  oleo: '<rect x="27" y="5" width="10" height="9" rx="2" fill="#8B6A1F"/><path d="M27 14h10v6c6 3 8 7 8 12v21a5 5 0 01-5 5H24a5 5 0 01-5-5V32c0-5 2-9 8-12z" fill="#E4B53F"/><rect x="23" y="34" width="18" height="15" rx="7" fill="#F7ECC8"/>',
  saco: '<path d="M18 18c4 3 8-2 14 0s9 3 14 0l3 34a5 5 0 01-5 6H20a5 5 0 01-5-6z" fill="#CBB189"/><path d="M20 9c4 3 8-2 12 0s8 3 12 0l2 9c-4 3-8 2-14 0s-10 3-14 0z" fill="#B39569"/><ellipse cx="32" cy="39" rx="10" ry="10" fill="#F1E6CF"/><path d="M32 46V33M32 38l-4-3M32 38l4-3M32 43l-4-3M32 43l4-3" stroke="#8B6A3A" stroke-width="1.8" stroke-linecap="round"/>',
  arroz:
    '<path d="M8 34h48c0 14-10 23-24 23S8 48 8 34z" fill="#8FA888"/><path d="M11 34c2-10 10-16 21-16s19 6 21 16z" fill="#FBF8EC" stroke="#CFC9AE" stroke-width="1.5"/><path d="M22 28l4-2M31 24l4 1M40 29l4 2M28 31l5-1M37 33l4-1M17 32l4-1" stroke="#BDB596" stroke-width="2.5" stroke-linecap="round"/>',
  feijao:
    '<g fill="#7A3F2C"><ellipse cx="22" cy="24" rx="12" ry="8" transform="rotate(-30 22 24)"/><ellipse cx="43" cy="31" rx="12" ry="8" transform="rotate(35 43 31)"/><ellipse cx="27" cy="45" rx="13" ry="9" transform="rotate(10 27 45)"/></g><g fill="none" stroke="#E8C7A8" stroke-width="2" stroke-linecap="round"><path d="M18 24l7-4M40 27l7 6M23 44l9 2"/></g>',
  farinha:
    '<path d="M17 14h30l3 39a5 5 0 01-5 5H19a5 5 0 01-5-5z" fill="#F4EEDC" stroke="#C9BE9C" stroke-width="1.5"/><path d="M17 14l4-7h22l4 7z" fill="#E2D6B4"/><path d="M32 50V30" stroke="#B8912F" stroke-width="2.5" stroke-linecap="round"/><g fill="#D2A83C"><ellipse cx="27" cy="33" rx="3" ry="5.5" transform="rotate(-35 27 33)"/><ellipse cx="37" cy="33" rx="3" ry="5.5" transform="rotate(35 37 33)"/><ellipse cx="27" cy="42" rx="3" ry="5.5" transform="rotate(-35 27 42)"/><ellipse cx="37" cy="42" rx="3" ry="5.5" transform="rotate(35 37 42)"/><ellipse cx="32" cy="27" rx="3" ry="5.5"/></g>',
  cafe: '<path d="M11 28h34v16a14 14 0 01-14 14h-6a14 14 0 01-14-14z" fill="#B7412F"/><path d="M45 33h4a8 8 0 010 16h-5" fill="none" stroke="#B7412F" stroke-width="5"/><ellipse cx="28" cy="28" rx="17" ry="5" fill="#4A2C1D"/><path d="M21 19c-4-5 4-7 0-12M33 19c-4-5 4-7 0-12" fill="none" stroke="#8C9284" stroke-width="3" stroke-linecap="round"/>',
  acucar:
    '<g stroke="#B9BFAE" stroke-width="1.5" stroke-linejoin="round"><path d="M8 36l12-6 12 6v16l-12 6-12-6z" fill="#FBFAF4"/><path d="M32 36l12-6 12 6v16l-12 6-12-6z" fill="#FBFAF4"/><path d="M20 14l12-6 12 6v16l-12 6-12-6z" fill="#FBFAF4"/><path d="M8 36l12 6 12-6M20 42v16M32 36l12 6 12-6M44 42v16M20 14l12 6 12-6M32 20v16" fill="none"/></g>',
  macarrao:
    '<g stroke="#D9A83C" stroke-width="3" stroke-linecap="round"><path d="M19 7l6 50M26 6l3 51M33 6v51M40 7l-4 50M46 9l-8 48"/></g><rect x="17" y="30" width="31" height="10" rx="4" fill="#B7412F"/>',
  detergente:
    '<rect x="28" y="5" width="8" height="11" rx="2" fill="#35605A"/><path d="M26 15h12c6 5 9 10 9 17v21a5 5 0 01-5 5H22a5 5 0 01-5-5V32c0-7 3-12 9-17z" fill="#7FAFA3"/><circle cx="29" cy="39" r="6" fill="#DCEDE7"/><circle cx="38" cy="47" r="3.5" fill="#DCEDE7"/>',
  cebola:
    '<path d="M32 14c3 8 20 11 20 27 0 11-9 17-20 17S12 52 12 41c0-16 17-19 20-27z" fill="#B9798A"/><path d="M32 20c-8 10-11 22-4 36M32 20c8 10 11 22 4 36" fill="none" stroke="#D9A9B5" stroke-width="2"/><path d="M32 15l-3-9M32 15l5-8" stroke="#6E8A4E" stroke-width="2.5" stroke-linecap="round"/>',
  cenoura:
    '<path d="M40 20c8 5 5 12-3 20L14 58c-3 2-6-1-4-4l16-26c5-9 8-12 14-8z" fill="#D9762F"/><path d="M21 40l7 3M29 30l6 4" stroke="#F0A367" stroke-width="2.5" stroke-linecap="round"/><path d="M40 22c0-8 3-13 9-15 1 6-1 11-7 15zM42 24c5-6 11-7 15-4-4 5-9 7-15 4z" fill="#4F7A45"/>',
  ovo: '<ellipse cx="24" cy="35" rx="13" ry="17" fill="#E9D4B4"/><ellipse cx="42" cy="41" rx="12" ry="16" fill="#D3AF82"/><ellipse cx="20" cy="28" rx="3" ry="5" fill="#F7ECDA"/>',
  folha:
    '<path d="M12 52C10 26 28 10 54 10c2 28-16 44-42 42z" fill="#6F9A58"/><path d="M12 54C22 40 32 30 44 22M24 41l-2-12M33 32l12 2" fill="none" stroke="#C9DDB4" stroke-width="2.5" stroke-linecap="round"/>',
  pote: '<rect x="17" y="12" width="30" height="9" rx="4" fill="#8FA888"/><path d="M16 22h32v30a6 6 0 01-6 6H22a6 6 0 01-6-6z" fill="#D9CDB0"/><rect x="22" y="31" width="20" height="17" rx="8" fill="#F4EEDC"/>',
};

export function Art({ name, size = 48 }: { name: ArtName; size?: number }) {
  return (
    <svg
      className="shrink-0"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: ART[name] }}
    />
  );
}

/** Ilustração sobre uma forma orgânica. */
export function Blob({ name, size = 46 }: { name: ArtName; size?: number }) {
  return (
    <span
      className="bg-blob blob-shape inline-flex shrink-0 items-center justify-center"
      style={{ width: size * 1.4, height: size * 1.3 }}
    >
      <Art name={name} size={size} />
    </span>
  );
}
