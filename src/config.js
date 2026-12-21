// Réglages de la laverie — à adapter à la résidence.
// ⚠️ Si tu changes les horaires ou le nombre de machines, mets aussi à jour
// les constantes en haut de supabase/schema.sql (fonctions cfg_*).
export const CONFIG = {
  appName: 'Lavo',
  residence: 'Résidence universitaire',
  machines: 2,          // nombre de paires lave-linge + sèche-linge
  firstHour: 8,         // premier créneau : 08:00
  lastHour: 21,         // dernier créneau : 21:00 (lavage seul, la buanderie ferme à 22h)
  windowDays: 2,        // on ne peut réserver qu'aujourd'hui et demain
  tzOffsetMin: 60,      // Algérie = UTC+1 toute l'année
  emailDomain: 'residence-lavo.app', // e-mail technique interne (jamais utilisé pour écrire)
}

export const HOURS = Array.from(
  { length: CONFIG.lastHour - CONFIG.firstHour + 1 },
  (_, i) => CONFIG.firstHour + i,
)
export const MACHINES = Array.from({ length: CONFIG.machines }, (_, i) => i + 1)

// Le créneau de 21h n'a pas de sèche-linge (la buanderie ferme à 22h)
export const hasDryer = (hour) => hour < CONFIG.lastHour
