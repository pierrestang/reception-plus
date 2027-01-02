// Adresse et clé publique (anon / publishable) du projet Supabase de Réception+.
// La clé publique peut être dans le site : sans le code d'équipe, la base ne renvoie rien (voir supabase/schema.sql).
// Vide = pas de base partagée : tout reste dans le navigateur de ce poste.
export const CLOUD = {
  url: 'https://gakkopznlpilxvqezxbq.supabase.co',
  key: 'sb_publishable_5lStK7bw4w1eJ9WEb2Mlvg_kRjPhHaC',
  // TEMPORAIRE (demandé le 2026-12-01) : code d'équipe écrit dans le site, plus rien à taper.
  // Pour remettre un vrai code : vider ce champ, vider la table acces dans Supabase, puis choisir un code sur le site.
  codeAuto: 'auto-7v4Mhs15Jr2wzqry',
};
